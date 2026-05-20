import type { BeforeNavigate } from './types';
export type TransactionCreator = (context: any) => unknown | undefined;
export type OnConfirmRoute = (context: any) => void;
/**
 * Interface that routing instrumentation implementations must satisfy.
 *
 * Implement this and pass an instance as `routingInstrumentation` in `NativescriptTracing`
 * options to get automatic navigation performance tracing.
 */
export interface RoutingInstrumentationInstance {
    readonly name: string;
    registerRoutingInstrumentation(listener: TransactionCreator, beforeNavigate: BeforeNavigate, onConfirmRoute: OnConfirmRoute): void;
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
export declare class RoutingInstrumentation implements RoutingInstrumentationInstance {
    static instrumentationName: string;
    readonly name: string;
    protected _beforeNavigate?: BeforeNavigate;
    protected _onConfirmRoute?: OnConfirmRoute;
    protected _tracingListener?: TransactionCreator;
    registerRoutingInstrumentation(listener: TransactionCreator, beforeNavigate: BeforeNavigate, onConfirmRoute: OnConfirmRoute): void;
    /**
     * Call this when a route change is about to happen.
     * `NativescriptTracing` will start an idle span for the navigation.
     */
    onRouteWillChange(context: any): unknown | undefined;
}
/**
 * Routing instrumentation variant that does NOT call `onConfirmRoute` automatically.
 * Use this when you want full control over when the route is confirmed.
 */
export declare class InternalRoutingInstrumentation extends RoutingInstrumentation {
    onRouteWillChange(context: any): unknown | undefined;
}
