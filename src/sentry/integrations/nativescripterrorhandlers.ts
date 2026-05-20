import type { EventHint, Integration, SeverityLevel } from '@sentry/core';
import { addExceptionMechanism, captureEvent, debug, getClient, eventFromUnknownInput } from '@sentry/core';

import { NativescriptClient } from '../client';
import { Application } from '@nativescript/core';
import { Screenshot } from './screenshot';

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
export class NativescriptErrorHandlers implements Integration {
    public static id: string = 'NativescriptErrorHandlers';
    public name: string = NativescriptErrorHandlers.id;

    private readonly _options: NativescriptErrorHandlersOptions;

    public constructor(options?: NativescriptErrorHandlersOptions) {
        this._options = {
            onerror: false,
            onunhandledrejection: false,
            patchGlobalPromise: true,
            ...options
        };
    }

    public setupOnce(): void {
        this._handleUnhandledRejections();
        this._handleOnError();
    }

    private _handleUnhandledRejections(): void {
        if (this._options.onunhandledrejection) {
            Application.on(Application.uncaughtErrorEvent, this._globalHandlerEvent, this);
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private _globalHandlerEvent(event: any): void {
        this._globalHandler(event.error);
    }

    handlingFatal = false;

    private _globalHandler(error: any, isFatal?: boolean): void {
        try {
            const shouldHandleFatal = isFatal && !__DEV__;
            if (shouldHandleFatal) {
                if (this.handlingFatal) {
                    debug.log('Encountered multiple fatals in a row. The latest:', error);
                    return;
                }
                this.handlingFatal = true;
            }

            const client = getClient<NativescriptClient>();

            if (!client) {
                debug.error('Sentry client is missing, the error event might be lost.', error);
                return;
            }

            if (error['stackTrace']) {
                error['stacktrace'] = error['stackTrace'];
            }
            let hint: EventHint = {
                originalException: error
            };
            hint = Screenshot.attachScreenshotToEventHint(hint, client.getOptions());
            const event = eventFromUnknownInput(client, client.getOptions().stackParser, error, hint);
            addExceptionMechanism(event);
            event.level = 'error';
            if (hint && hint.event_id) {
                event.event_id = hint.event_id;
            }

            if (isFatal) {
                event.level = 'fatal' as SeverityLevel;
                addExceptionMechanism(event, {
                    handled: false,
                    type: 'onerror'
                });
            }

            captureEvent(event);
        } catch (error) {
            console.error(error);
        }
    }

    private _handleOnError(): void {
        if (this._options.onerror) {
            Application.on(Application.discardedErrorEvent, this._globalHandlerEvent, this);
        }
    }
}
