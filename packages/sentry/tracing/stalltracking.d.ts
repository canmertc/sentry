import type { Client, Span } from '@sentry/core';
export interface StallTrackingOptions {
    /**
     * How long in ms an event loop iteration can be delayed before being considered a stall.
     * @default 50
     */
    minimumStallThreshold: number;
}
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
export declare class StallTrackingInstrumentation {
    isTracking: boolean;
    private readonly _minimumStallThreshold;
    private _stallCount;
    private _totalStallTime;
    private _lastIntervalMs;
    private _timeout;
    /**
     * Stats snapshot taken when each span started, keyed by the navigation
     * root span. We also store the "last child end" snapshot for trimEnd spans.
     */
    private _statsBySpan;
    constructor(options?: StallTrackingOptions);
    /**
     * Attach stall tracking to a navigation span.
     *
     * Call this right after `startIdleNavigationSpan()` returns. Pass the same
     * `client` that was obtained via `getClient()`.
     *
     * Stall measurements are attached to `span` automatically when it ends.
     */
    trackSpan(client: Client, span: Span): void;
    private _finalizeSpan;
    private _currentStats;
    private _startTracking;
    private _stopTracking;
    private _stopTrackingIfIdle;
    private _scheduleIteration;
    private _iteration;
    private _evictLeakedSpans;
}
