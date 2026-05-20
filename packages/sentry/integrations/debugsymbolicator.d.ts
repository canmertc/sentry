import type { Event, EventHint, Integration, StackFrame } from '@sentry/core';
/**
 * React Native Error
 */
type NativescriptError = Error & {
    stackTrace?: string;
    framesToPop?: number;
    jsEngine?: string;
    preventSymbolication?: boolean;
    componentStack?: string;
};
export interface NativescriptStackFrame extends StackFrame {
    native?: boolean;
}
export declare function parseErrorStack(e: NativescriptError): StackFrame[];
/** Tries to symbolicate the JS stack trace on the device. */
export declare class DebugSymbolicator implements Integration {
    name: string;
    static id: string;
    setupOnce(): void;
    processEvent(event: Event, hint?: EventHint): Promise<Event>;
    private _symbolicate;
    private _replaceFramesInEvent;
}
export {};
