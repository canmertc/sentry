import type { Integration } from '@sentry/core';
/** NativescriptErrorHandlers Options */
export interface NativescriptErrorHandlersOptions {
    onerror?: boolean;
    onunhandledrejection?: boolean;
    /**
     * When enabled, Sentry will overwrite the global Promise instance to ensure that unhandled rejections are correctly tracked.
     *
     * @default true
     */
    patchGlobalPromise?: boolean;
}
/** NativescriptErrorHandlers Integration */
export declare class NativescriptErrorHandlers implements Integration {
    static id: string;
    name: string;
    private readonly _options;
    constructor(options?: NativescriptErrorHandlersOptions);
    setupOnce(): void;
    private _handleUnhandledRejections;
    private _globalHandlerEvent;
    handlingFatal: boolean;
    private _globalHandler;
    private _handleOnError;
}
