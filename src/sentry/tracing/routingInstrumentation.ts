import type { BeforeNavigate } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TransactionCreator = (context: any) => unknown | undefined;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OnConfirmRoute = (context: any) => void;

/**
 * Interface that routing instrumentation implementations must satisfy.
 *
 * Implement this and pass an instance as `routingInstrumentation` in `NativescriptTracing`
 * options to get automatic navigation performance tracing.
 */
export interface RoutingInstrumentationInstance {
    readonly name: string;
    registerRoutingInstrumentation(
        listener: TransactionCreator,
        beforeNavigate: BeforeNavigate,
        onConfirmRoute: OnConfirmRoute
    ): void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onRouteWillChange(context: any): unknown | undefined;
}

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
export class RoutingInstrumentation implements RoutingInstrumentationInstance {
    public static instrumentationName: string = 'base-routing-instrumentation';
    public readonly name: string = RoutingInstrumentation.instrumentationName;

    protected _beforeNavigate?: BeforeNavigate;
    protected _onConfirmRoute?: OnConfirmRoute;
    protected _tracingListener?: TransactionCreator;

    public registerRoutingInstrumentation(
        listener: TransactionCreator,
        beforeNavigate: BeforeNavigate,
        onConfirmRoute: OnConfirmRoute
    ): void {
        this._tracingListener = listener;
        this._beforeNavigate = beforeNavigate;
        this._onConfirmRoute = onConfirmRoute;
    }

    /**
     * Call this when a route change is about to happen.
     * `NativescriptTracing` will start an idle span for the navigation.
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public onRouteWillChange(context: any): unknown | undefined {
        const span = this._tracingListener?.(context);
        if (span) {
            this._onConfirmRoute?.(context);
        }
        return span;
    }
}

/**
 * Routing instrumentation variant that does NOT call `onConfirmRoute` automatically.
 * Use this when you want full control over when the route is confirmed.
 */
export class InternalRoutingInstrumentation extends RoutingInstrumentation {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    public onRouteWillChange(context: any): unknown | undefined {
        return this._tracingListener?.(context);
    }
}
