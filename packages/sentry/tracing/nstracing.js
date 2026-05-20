import { debug, generateTraceId, getActiveSpan, getClient, getCurrentScope, getRootSpan, getSpanDescendants, SEMANTIC_ATTRIBUTE_SENTRY_OP, SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN, setMeasurement, SPAN_STATUS_ERROR, spanToJSON, startIdleSpan as coreStartIdleSpan, startInactiveSpan, TRACING_DEFAULTS, } from '@sentry/core';
import { StallTrackingInstrumentation } from './stalltracking';
import { NATIVE } from '../wrapper';
const defaultNativescriptTracingOptions = {
    idleTimeoutMs: TRACING_DEFAULTS.idleTimeout,
    finalTimeoutMs: TRACING_DEFAULTS.finalTimeout,
    ignoreEmptyBackNavigationTransactions: true,
    beforeNavigate: (context) => context,
    enableAppStartTracking: true,
    enableNativeFramesTracking: true,
    enableStallTracking: true,
    stallThresholdMs: 50,
    enableUserInteractionTracing: false,
};
// ─── Public helper: startIdleNavigationSpan ───────────────────────────────────
/**
 * Starts an idle navigation span on the current scope.
 *
 * Use this when you have disabled `routingInstrumentation` in `NativescriptTracing`
 * but still want to record navigation performance manually from your own router.
 *
 * ```ts
 * import { startIdleNavigationSpan } from '@nativescript-community/sentry';
 *
 * frame.on('navigated', (args) => {
 *     startIdleNavigationSpan({ name: args.entry.moduleName });
 * });
 * ```
 */
export function startIdleNavigationSpan(startSpanOption, { finalTimeout = defaultNativescriptTracingOptions.finalTimeoutMs, idleTimeout = defaultNativescriptTracingOptions.idleTimeoutMs, } = {}) {
    const client = getClient();
    if (!client) {
        debug.warn("[NativescriptTracing] Can't create navigation span, Sentry client not initialised.");
        return undefined;
    }
    // Cancel any in-flight interaction span on the scope
    const activeSpan = getActiveSpan();
    if (activeSpan) {
        const root = getRootSpan(activeSpan);
        const rootJSON = spanToJSON(root);
        if (rootJSON.op === 'ui.action' || rootJSON.op === 'ui.action.click') {
            debug.log(`[NativescriptTracing] Canceling ${rootJSON.op} span because of new navigation.`);
            root.setStatus({ code: SPAN_STATUS_ERROR, message: 'cancelled' });
            root.end();
        }
    }
    // Fresh propagation context so each navigation is its own trace
    getCurrentScope().setPropagationContext({ traceId: generateTraceId(), sampleRand: Math.random() });
    const options = {
        op: 'navigation',
        forceTransaction: true,
        ...startSpanOption,
    };
    options.attributes = {
        [SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: 'auto.navigation.nativescript',
        [SEMANTIC_ATTRIBUTE_SENTRY_OP]: options.op ?? 'navigation',
        ...options.attributes,
    };
    const idleSpan = coreStartIdleSpan(options, { idleTimeout, finalTimeout });
    debug.log(`[NativescriptTracing] Started navigation span "${options.name}"`);
    _hookAdjustDuration(client, idleSpan, finalTimeout);
    return idleSpan;
}
// ─── Integration ─────────────────────────────────────────────────────────────
export class NativescriptTracing {
    constructor(options = {}) {
        this.name = NativescriptTracing.id;
        this.options = {
            ...defaultNativescriptTracingOptions,
            ...options,
        };
    }
    setupOnce() {
        const { routingInstrumentation, enableAppStartTracking, enableNativeFramesTracking, enableStallTracking, stallThresholdMs } = this.options;
        if (enableStallTracking) {
            this._stallTracking = new StallTrackingInstrumentation({ minimumStallThreshold: stallThresholdMs });
        }
        if (enableNativeFramesTracking) {
            NATIVE.enableNativeFramesTracking();
        }
        else {
            NATIVE.disableNativeFramesTracking();
        }
        if (enableAppStartTracking) {
            this._instrumentAppStart().catch((reason) => {
                debug.error('[NativescriptTracing] Error while instrumenting app start:', reason);
            });
        }
        if (routingInstrumentation) {
            routingInstrumentation.registerRoutingInstrumentation(this._onRouteWillChange.bind(this), this.options.beforeNavigate, this._onConfirmRoute.bind(this));
        }
        else {
            debug.log('[NativescriptTracing] No routingInstrumentation provided — automatic navigation tracing disabled. ' +
                'Use startIdleNavigationSpan() to record navigation spans manually.');
        }
    }
    // ── Private ──────────────────────────────────────────────────────────────
    /** Called by routing instrumentation when a route change is about to happen. */
    _onRouteWillChange(context) {
        let spanOptions = {
            name: context.name,
            op: context.op ?? 'navigation',
            attributes: {
                'route.name': context.name,
                'route.has_been_seen': context.data?.route?.hasBeenSeen ?? false,
            },
        };
        // Allow user to modify or drop the span
        const modified = this.options.beforeNavigate(spanOptions);
        if (!modified) {
            return undefined;
        }
        spanOptions = modified;
        const idleSpan = startIdleNavigationSpan(spanOptions, {
            finalTimeout: this.options.finalTimeoutMs,
            idleTimeout: this.options.idleTimeoutMs,
        });
        if (!idleSpan) {
            return undefined;
        }
        if (this._stallTracking) {
            const client = getClient();
            if (client) {
                this._stallTracking.trackSpan(client, idleSpan);
            }
        }
        if (this.options.ignoreEmptyBackNavigationTransactions && context.data?.route?.hasBeenSeen) {
            _hookIgnoreEmptyBackNavigation(getClient(), idleSpan);
        }
        // Attach app-start data to the first navigation span
        if (this._awaitingAppStartData) {
            const appStart = this._awaitingAppStartData;
            this._awaitingAppStartData = undefined;
            _attachAppStartToSpan(idleSpan, appStart, this._getAppStartFinishTimestamp());
        }
        return idleSpan;
    }
    /** Called by routing instrumentation once the route is confirmed (component mounted). */
    _onConfirmRoute(context) {
        this._currentRouteName = context.data?.route?.name ?? context.name;
        getCurrentScope().addBreadcrumb({
            category: 'navigation',
            type: 'navigation',
            message: `Navigation to ${context.name}`,
            data: {
                from: context.data?.previousRoute?.name,
                to: this._currentRouteName,
            },
        });
        getCurrentScope().setTag('routing.route.name', this._currentRouteName);
    }
    /**
     * Start an idle span for a user interaction (e.g. a button tap).
     *
     * The span is named `<currentRoute>.<elementId>` and is sent to Sentry as
     * a transaction. It auto-finishes after the last child span ends (subject
     * to `idleTimeoutMs` / `finalTimeoutMs`). If another interaction span is
     * already in flight it is cancelled first.
     *
     * ```ts
     * // In your tap handler:
     * const tracing = getClient()?.getIntegrationByName<NativescriptTracing>('NativescriptTracing');
     * tracing?.startUserInteractionSpan({ elementId: 'checkout-button', op: 'ui.action.click' });
     * ```
     *
     * @param userInteractionId.elementId  A unique identifier for the element
     *   on the current screen (e.g. the button's automation ID).
     * @param userInteractionId.op  The Sentry operation string, typically
     *   `'ui.action'`, `'ui.action.click'`, or `'ui.action.swipe'`.
     */
    startUserInteractionSpan(userInteractionId) {
        if (!this.options.enableUserInteractionTracing) {
            return undefined;
        }
        const { elementId, op } = userInteractionId;
        if (!elementId) {
            debug.warn('[NativescriptTracing] startUserInteractionSpan: elementId is required.');
            return undefined;
        }
        if (!this._currentRouteName) {
            debug.warn('[NativescriptTracing] startUserInteractionSpan: no current route known yet — is routingInstrumentation set?');
            return undefined;
        }
        const client = getClient();
        if (!client) {
            return undefined;
        }
        // Cancel any previous in-flight interaction span.
        if (this._inflightInteractionSpan) {
            const children = getSpanDescendants(this._inflightInteractionSpan);
            if (children.length <= 1) {
                // No child spans — drop it so it doesn't pollute Sentry.
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                this._inflightInteractionSpan['_sampled'] = false;
            }
            this._inflightInteractionSpan.end();
            this._inflightInteractionSpan = undefined;
        }
        const name = `${this._currentRouteName}.${elementId}`;
        const idleSpan = coreStartIdleSpan({
            name,
            op,
            forceTransaction: true,
            attributes: {
                [SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: 'manual.ui.nativescript',
                [SEMANTIC_ATTRIBUTE_SENTRY_OP]: op,
            },
        }, {
            idleTimeout: this.options.idleTimeoutMs,
            finalTimeout: this.options.finalTimeoutMs,
        });
        this._inflightInteractionSpan = idleSpan;
        // Clear the reference when the span ends.
        const unsubscribe = client.on('spanEnd', (endedSpan) => {
            if (endedSpan !== idleSpan) {
                return;
            }
            unsubscribe();
            if (this._inflightInteractionSpan === idleSpan) {
                this._inflightInteractionSpan = undefined;
            }
        });
        if (this._stallTracking) {
            this._stallTracking.trackSpan(client, idleSpan);
        }
        _hookAdjustDuration(client, idleSpan, this.options.finalTimeoutMs);
        debug.log(`[NativescriptTracing] Started user interaction span "${name}" (${op})`);
        return idleSpan;
    }
    _getAppStartFinishTimestamp() {
        // performance.timeOrigin + now gives wall-clock seconds for when JS became ready
        return (typeof performance !== 'undefined' ? performance.timeOrigin + performance.now() : Date.now()) / 1000;
    }
    async _instrumentAppStart() {
        if (!NATIVE.isNativeTransportAvailable()) {
            return;
        }
        const appStart = await NATIVE.fetchNativeAppStart();
        if (!appStart || appStart.didFetchAppStart) {
            return;
        }
        if (this.options.routingInstrumentation) {
            // Store it; will be attached to the first navigation span in _onRouteWillChange
            this._awaitingAppStartData = appStart;
        }
        else {
            // No routing instrumentation — create a standalone app-start span
            const finishTimestamp = this._getAppStartFinishTimestamp();
            const appStartSeconds = appStart.appStartTime / 1000;
            const span = startIdleNavigationSpan({
                name: 'App Start',
                op: 'ui.load',
                startTime: appStartSeconds,
            }, { finalTimeout: this.options.finalTimeoutMs, idleTimeout: this.options.idleTimeoutMs });
            if (span) {
                _attachAppStartToSpan(span, appStart, finishTimestamp);
            }
        }
    }
}
NativescriptTracing.id = 'NativescriptTracing';
// ─── Internal helpers ─────────────────────────────────────────────────────────
function _hookAdjustDuration(client, span, maxDurationMs) {
    const unsubscribe = client.on('spanEnd', (endedSpan) => {
        if (endedSpan !== span) {
            return;
        }
        unsubscribe();
        const { timestamp, start_timestamp } = spanToJSON(span);
        if (!timestamp || !start_timestamp) {
            return;
        }
        const durationSeconds = timestamp - start_timestamp;
        if (durationSeconds > maxDurationMs / 1000 || durationSeconds < 0) {
            span.setStatus({ code: SPAN_STATUS_ERROR, message: 'deadline_exceeded' });
        }
    });
}
function _hookIgnoreEmptyBackNavigation(client, span) {
    if (!client) {
        return;
    }
    const unsubscribe = client.on('spanEnd', (endedSpan) => {
        if (endedSpan !== span) {
            return;
        }
        unsubscribe();
        const children = getSpanDescendants(span);
        // span itself counts as one descendant
        const hasChildSpans = children.length > 1;
        if (!hasChildSpans) {
            debug.log('[NativescriptTracing] Not sampling back-navigation span — route seen before and no child spans.');
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            span['_sampled'] = false;
        }
    });
}
function _attachAppStartToSpan(span, appStart, finishTimestamp) {
    const appStartSeconds = appStart.appStartTime / 1000;
    const op = appStart.isColdStart ? 'app_start_cold' : 'app_start_warm';
    const description = appStart.isColdStart ? 'Cold App Start' : 'Warm App Start';
    const childSpan = startInactiveSpan({
        name: description,
        op,
        startTime: appStartSeconds,
        parentSpan: span,
    });
    if (childSpan) {
        childSpan.end(finishTimestamp);
    }
    const durationMs = finishTimestamp * 1000 - appStart.appStartTime;
    setMeasurement(op, durationMs, 'millisecond', span);
}
//# sourceMappingURL=nstracing.js.map