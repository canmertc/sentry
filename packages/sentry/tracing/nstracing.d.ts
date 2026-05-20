import type { Integration, Span, StartSpanOptions } from '@sentry/core';
import type { RoutingInstrumentationInstance } from './routingInstrumentation';
import type { BeforeNavigate } from './types';
export interface NativescriptTracingOptions {
    /**
     * The routing instrumentation to be used with the tracing integration.
     * When provided, `NativescriptTracing` will automatically start an idle span
     * on every route change reported via `routingInstrumentation.onRouteWillChange()`.
     *
     * Omit (or set to undefined) to disable automatic navigation tracing while
     * still having the Sentry tracing infrastructure initialised. You can then
     * start spans manually using the exported `startIdleNavigationSpan` helper or
     * the standard `startSpan` / `startIdleSpan` functions from `@sentry/core`.
     */
    routingInstrumentation?: RoutingInstrumentationInstance;
    /**
     * How long (ms) the idle span waits after the last child span finishes
     * before auto-finishing itself.
     *
     * @default 1000
     */
    idleTimeoutMs: number;
    /**
     * Hard deadline (ms) after which the span is finished regardless of child activity.
     *
     * @default 600_000
     */
    finalTimeoutMs: number;
    /**
     * When `true`, back-navigation spans that have no child spans and target a
     * route that has been visited before are dropped instead of being sent to Sentry.
     * This removes noise from simple back taps.
     *
     * @default true
     */
    ignoreEmptyBackNavigationTransactions: boolean;
    /**
     * Called before a navigation span is started. Receives the `StartSpanOptions`
     * that will be passed to `startIdleSpan` and must return a (potentially
     * modified) options object.  Return `null` to drop the span entirely.
     *
     * @default identity
     */
    beforeNavigate: BeforeNavigate;
    /**
     * Instruments the app-start time as the first navigation span.
     * Requires `enableNative: true`.
     *
     * @default true
     */
    enableAppStartTracking: boolean;
    /**
     * Tracks slow and frozen frames via the native layer and attaches them as
     * span data.
     *
     * @default true
     */
    enableNativeFramesTracking: boolean;
    /**
     * Tracks JavaScript event loop stalls and attaches them as measurements
     * (`stall_count`, `stall_total_time`, `stall_longest_time`) to each
     * navigation span.
     *
     * @default true
     */
    enableStallTracking: boolean;
    /**
     * How long (ms) an event loop iteration must be delayed before it is
     * counted as a stall. Only used when `enableStallTracking` is `true`.
     *
     * @default 50
     */
    stallThresholdMs: number;
    /**
     * When `true`, enables user interaction tracing. Call
     * `NativescriptTracing.startUserInteractionSpan({ elementId, op })` to
     * start an idle span for a button tap or other UI interaction. The span is
     * named `<currentRoute>.<elementId>` and appears as a transaction in Sentry.
     *
     * Requires `routingInstrumentation` to be set so that the current route
     * name is known.
     *
     * @default false
     */
    enableUserInteractionTracing: boolean;
}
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
export declare function startIdleNavigationSpan(startSpanOption: Partial<StartSpanOptions> & {
    name: string;
}, { finalTimeout, idleTimeout, }?: {
    finalTimeout?: number;
    idleTimeout?: number;
}): Span | undefined;
export declare class NativescriptTracing implements Integration {
    static id: string;
    name: string;
    options: NativescriptTracingOptions;
    private _awaitingAppStartData?;
    private _stallTracking?;
    private _currentRouteName?;
    private _inflightInteractionSpan?;
    constructor(options?: Partial<NativescriptTracingOptions>);
    setupOnce(): void;
    /** Called by routing instrumentation when a route change is about to happen. */
    private _onRouteWillChange;
    /** Called by routing instrumentation once the route is confirmed (component mounted). */
    private _onConfirmRoute;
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
    startUserInteractionSpan(userInteractionId: {
        elementId: string | undefined;
        op: string;
    }): Span | undefined;
    private _getAppStartFinishTimestamp;
    private _instrumentAppStart;
}
