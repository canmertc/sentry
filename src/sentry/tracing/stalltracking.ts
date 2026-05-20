import type { Client, Span } from '@sentry/core';
import {
    getRootSpan,
    setMeasurement,
    spanToJSON,
    timestampInSeconds,
} from '@sentry/core';

export interface StallTrackingOptions {
    /**
     * How long in ms an event loop iteration can be delayed before being considered a stall.
     * @default 50
     */
    minimumStallThreshold: number;
}

interface StallStats {
    stallCount: number;
    totalStallTime: number;
    longestStallTime: number;
}

/** How often the event loop is polled (ms). */
const LOOP_TIMEOUT_INTERVAL_MS = 50;

/** Max number of concurrent spans tracked — prevents leaks if spans are never finished. */
const MAX_TRACKED_SPANS = 10;

/**
 * Tracks JavaScript event loop stalls and attaches them as measurements to
 * navigation spans.
 *
 * The algorithm is identical to the one that was in v7: a `setTimeout` loop
 * fires every `LOOP_TIMEOUT_INTERVAL_MS`. If the actual elapsed time exceeds
 * `LOOP_TIMEOUT_INTERVAL_MS + minimumStallThreshold`, the excess is counted as
 * a stall.
 *
 * Measurements attached per span:
 *   - `stall_count`        — number of stalls
 *   - `stall_total_time`   — total stall duration in ms
 *   - `stall_longest_time` — longest single stall in ms
 */
export class StallTrackingInstrumentation {
    public isTracking: boolean = false;

    private readonly _minimumStallThreshold: number;

    private _stallCount: number = 0;
    private _totalStallTime: number = 0;
    private _lastIntervalMs: number = 0;
    private _timeout: ReturnType<typeof setTimeout> | null = null;

    /**
     * Stats snapshot taken when each span started, keyed by the navigation
     * root span. We also store the "last child end" snapshot for trimEnd spans.
     */
    private _statsBySpan: Map<
        Span,
        {
            longestStallTime: number;
            atStart: StallStats;
            atLastChildEnd: StallStats | null;
        }
    > = new Map();

    public constructor(options: StallTrackingOptions = { minimumStallThreshold: 50 }) {
        this._minimumStallThreshold = options.minimumStallThreshold;
    }

    /**
     * Attach stall tracking to a navigation span.
     *
     * Call this right after `startIdleNavigationSpan()` returns. Pass the same
     * `client` that was obtained via `getClient()`.
     *
     * Stall measurements are attached to `span` automatically when it ends.
     */
    public trackSpan(client: Client, span: Span): void {
        if (this._statsBySpan.has(span)) {
            return;
        }

        this._startTracking();
        this._statsBySpan.set(span, {
            longestStallTime: 0,
            atStart: this._currentStats(),
            atLastChildEnd: null,
        });
        this._evictLeakedSpans();

        // Track child span endings so we can snapshot stats at the trim point.
        const unsubscribeStart = client.on('spanStart', (childSpan: Span) => {
            if (getRootSpan(childSpan) !== span) {
                return;
            }
            // Subscribe to this child's end once
            const unsubscribeEnd = client.on('spanEnd', (endedSpan: Span) => {
                if (endedSpan !== childSpan) {
                    return;
                }
                unsubscribeEnd();
                const entry = this._statsBySpan.get(span);
                if (entry) {
                    this._statsBySpan.set(span, {
                        ...entry,
                        atLastChildEnd: this._currentStats(),
                    });
                }
            });
        });

        // Attach measurements when the navigation span itself ends.
        const unsubscribeSpanEnd = client.on('spanEnd', (endedSpan: Span) => {
            if (endedSpan !== span) {
                return;
            }
            unsubscribeSpanEnd();
            unsubscribeStart();
            this._finalizeSpan(span);
        });
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private _finalizeSpan(span: Span): void {
        const entry = this._statsBySpan.get(span);
        this._statsBySpan.delete(span);
        this._stopTrackingIfIdle();

        if (!entry) {
            return;
        }

        // If the idle span was trimmed to the last child end we use the snapshot
        // taken at that moment, otherwise use the current stats.
        const spanJSON = spanToJSON(span);
        const isTrimmed = spanJSON.data?.['sentry.trimmed'] === true || entry.atLastChildEnd !== null;
        const statsOnFinish: StallStats = isTrimmed && entry.atLastChildEnd
            ? entry.atLastChildEnd
            : this._currentStats();

        const stallCount = statsOnFinish.stallCount - entry.atStart.stallCount;
        const totalStallTime = statsOnFinish.totalStallTime - entry.atStart.totalStallTime;
        const longestStallTime = entry.longestStallTime;

        setMeasurement('stall_count', stallCount, 'none', span);
        setMeasurement('stall_total_time', totalStallTime, 'millisecond', span);
        setMeasurement('stall_longest_time', longestStallTime, 'millisecond', span);
    }

    private _currentStats(): StallStats {
        return {
            stallCount: this._stallCount,
            totalStallTime: this._totalStallTime,
            longestStallTime: 0,   // per-span longest is tracked in the map entry
        };
    }

    private _startTracking(): void {
        if (this.isTracking) {
            return;
        }
        this.isTracking = true;
        this._lastIntervalMs = Math.floor(timestampInSeconds() * 1000);
        this._scheduleIteration();
    }

    private _stopTracking(): void {
        this.isTracking = false;
        if (this._timeout !== null) {
            clearTimeout(this._timeout);
            this._timeout = null;
        }
        this._stallCount = 0;
        this._totalStallTime = 0;
        this._lastIntervalMs = 0;
    }

    private _stopTrackingIfIdle(): void {
        if (this._statsBySpan.size === 0) {
            this._stopTracking();
        }
    }

    private _scheduleIteration(): void {
        this._timeout = setTimeout(() => this._iteration(), LOOP_TIMEOUT_INTERVAL_MS);
    }

    private _iteration(): void {
        const nowMs = Math.floor(timestampInSeconds() * 1000);
        const elapsed = nowMs - this._lastIntervalMs;

        if (elapsed >= LOOP_TIMEOUT_INTERVAL_MS + this._minimumStallThreshold) {
            const stallTime = elapsed - LOOP_TIMEOUT_INTERVAL_MS;
            this._stallCount += 1;
            this._totalStallTime += stallTime;

            for (const [span, entry] of this._statsBySpan.entries()) {
                this._statsBySpan.set(span, {
                    ...entry,
                    longestStallTime: Math.max(entry.longestStallTime, stallTime),
                });
            }
        }

        this._lastIntervalMs = nowMs;

        if (this.isTracking) {
            this._scheduleIteration();
        }
    }

    private _evictLeakedSpans(): void {
        if (this._statsBySpan.size <= MAX_TRACKED_SPANS) {
            return;
        }
        const toEvict = this._statsBySpan.size - MAX_TRACKED_SPANS;
        let i = 0;
        for (const key of this._statsBySpan.keys()) {
            if (i >= toEvict) break;
            this._statsBySpan.delete(key);
            i++;
        }
    }
}
