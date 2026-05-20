import { addExceptionMechanism, captureEvent, debug, getClient, eventFromUnknownInput } from '@sentry/core';
import { Application } from '@nativescript/core';
import { Screenshot } from './screenshot';
/** NativescriptErrorHandlers Integration */
export class NativescriptErrorHandlers {
    constructor(options) {
        this.name = NativescriptErrorHandlers.id;
        this.handlingFatal = false;
        this._options = {
            onerror: false,
            onunhandledrejection: false,
            patchGlobalPromise: true,
            ...options
        };
    }
    setupOnce() {
        this._handleUnhandledRejections();
        this._handleOnError();
    }
    _handleUnhandledRejections() {
        if (this._options.onunhandledrejection) {
            Application.on(Application.uncaughtErrorEvent, this._globalHandlerEvent, this);
        }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    _globalHandlerEvent(event) {
        this._globalHandler(event.error);
    }
    _globalHandler(error, isFatal) {
        try {
            const shouldHandleFatal = isFatal && !__DEV__;
            if (shouldHandleFatal) {
                if (this.handlingFatal) {
                    debug.log('Encountered multiple fatals in a row. The latest:', error);
                    return;
                }
                this.handlingFatal = true;
            }
            const client = getClient();
            if (!client) {
                debug.error('Sentry client is missing, the error event might be lost.', error);
                return;
            }
            if (error['stackTrace']) {
                error['stacktrace'] = error['stackTrace'];
            }
            let hint = {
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
                event.level = 'fatal';
                addExceptionMechanism(event, {
                    handled: false,
                    type: 'onerror'
                });
            }
            captureEvent(event);
        }
        catch (error) {
            console.error(error);
        }
    }
    _handleOnError() {
        if (this._options.onerror) {
            Application.on(Application.discardedErrorEvent, this._globalHandlerEvent, this);
        }
    }
}
NativescriptErrorHandlers.id = 'NativescriptErrorHandlers';
//# sourceMappingURL=nativescripterrorhandlers.js.map