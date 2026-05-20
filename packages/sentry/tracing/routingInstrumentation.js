/**
 * Base routing instrumentation class. Extend this to build a routing instrumentation
 * for a specific NativeScript navigation library.
 *
 * @example
 * ```ts
 * class MyRoutingInstrumentation extends RoutingInstrumentation {
 *     public static instrumentationName = 'my-router';
 *     public readonly name = MyRoutingInstrumentation.instrumentationName;
 *
 *     public registerRoutingInstrumentation(listener, beforeNavigate, onConfirmRoute) {
 *         super.registerRoutingInstrumentation(listener, beforeNavigate, onConfirmRoute);
 *         // hook into your navigation library here and call this.onRouteWillChange(context)
 *     }
 * }
 * ```
 */
export class RoutingInstrumentation {
    constructor() {
        this.name = RoutingInstrumentation.instrumentationName;
    }
    registerRoutingInstrumentation(listener, beforeNavigate, onConfirmRoute) {
        this._tracingListener = listener;
        this._beforeNavigate = beforeNavigate;
        this._onConfirmRoute = onConfirmRoute;
    }
    /**
     * Call this when a route change is about to happen.
     * `NativescriptTracing` will start an idle span for the navigation.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onRouteWillChange(context) {
        const span = this._tracingListener?.(context);
        if (span) {
            this._onConfirmRoute?.(context);
        }
        return span;
    }
}
RoutingInstrumentation.instrumentationName = 'base-routing-instrumentation';
/**
 * Routing instrumentation variant that does NOT call `onConfirmRoute` automatically.
 * Use this when you want full control over when the route is confirmed.
 */
export class InternalRoutingInstrumentation extends RoutingInstrumentation {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onRouteWillChange(context) {
        return this._tracingListener?.(context);
    }
}
//# sourceMappingURL=routingInstrumentation.js.map