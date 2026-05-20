import { eventFromException, eventFromMessage, makeFetchTransport } from '@sentry/browser';
import { Client, SentryError, _INTERNAL_flushLogsBuffer, dateTimestampInSeconds, debug } from '@sentry/core';

import type { ClientReportEnvelope, ClientReportItem, Envelope, Event, EventHint, Exception, Outcome, SeverityLevel, Thread, Transport, UserFeedback } from '@sentry/core';

import { alert } from '@nativescript/core';
import { createIntegration } from './integrations/factory';
import { defaultSdkInfo } from './integrations/sdkinfo';
import { NativescriptClientOptions } from './options';
import { NativeTransport } from './transports/native';
import { createUserFeedbackEnvelope, items } from './utils/envelope';
import { mergeOutcomes } from './utils/outcome';
import { NATIVE } from './wrapper';
import { Screenshot } from './integrations/screenshot';
import { NativescriptTracing } from './tracing';
import { frameIteratee } from './integrations/default';
import { parseErrorStack } from './integrations/debugsymbolicator';

function wrapNativeException(ex, errorType = typeof ex) {
    if (__ANDROID__ && !(ex instanceof Error) && errorType === 'object') {
        const err = new Error(ex.toString());
        err['nativeException'] = ex;
        //@ts-ignore
        err['stackTrace'] = com.tns.NativeScriptException.getStackTraceAsString(ex);
        return err;
    }
    return ex;
}

/**
 * The Sentry NativeScript SDK Client.
 *
 * @see NativescriptOptions for documentation on configuration options.
 */
const DEFAULT_LOG_FLUSH_INTERVAL = 5000;

export class NativescriptClient extends Client<NativescriptClientOptions> {
    private _outcomesBuffer: Outcome[];
    private _logFlushIdleTimeout: ReturnType<typeof setTimeout> | undefined;

    public constructor(options: NativescriptClientOptions) {
        if (!options.transport) {
            options.transport = (opts): Transport => {
                if (NATIVE.isNativeTransportAvailable()) {
                    return new NativeTransport();
                }
                return makeFetchTransport(opts);
            };
        }
        options._metadata = options._metadata || {};
        options._metadata.sdk = options._metadata.sdk || defaultSdkInfo;

        // Disable JS-side log capture when logsOrigin is 'native' — must happen before super()
        // so the base Client does not initialize the log buffer for JS.
        const originalEnableLogs = options.enableLogs;
        if (options.enableLogs && options.logsOrigin === 'native') {
            debug.log('Disabling Sentry logs on JavaScript side due to logsOrigin: native');
            options.enableLogs = false;
        }

        super(options);

        this._outcomesBuffer = [];

        if (options.enableLogs) {
            // Flush the log buffer whenever the client is explicitly flushed
            this.on('flush', () => {
                _INTERNAL_flushLogsBuffer(this);
            });
            // Also flush after an idle period following the last captured log
            this.on('afterCaptureLog', () => {
                if (this._logFlushIdleTimeout) {
                    clearTimeout(this._logFlushIdleTimeout);
                }
                this._logFlushIdleTimeout = setTimeout(() => {
                    _INTERNAL_flushLogsBuffer(this);
                }, DEFAULT_LOG_FLUSH_INTERVAL);
            });
        }

        // Restore so native-side code can still read the original setting
        options.enableLogs = originalEnableLogs;

        this._initNativeSdk();
    }

    public async eventFromException(exception: unknown, hint?: EventHint): Promise<Event> {
        exception = wrapNativeException(exception);
        if (__ANDROID__ && exception['nativeException']) {
            exception['stacktrace'] = exception.toString() + '\n at ' + exception['stack'];
        } else if (exception['stackTrace']) {
            if (__IOS__) {
                exception['stacktrace'] = exception['stack'];
            } else {
                exception['stacktrace'] = exception['stackTrace'];
            }
        }
        const hintWithScreenshot = Screenshot.attachScreenshotToEventHint(hint, this._options);
        const event = await eventFromException(this._options.stackParser, exception, hintWithScreenshot, this._options.attachStacktrace);
        if (exception['nativeException']) {
            try {
                const stack = parseErrorStack({ stack: 'at ' + exception['stackTrace'] } as any).filter((f) => f.platform !== 'javascript');
                stack.forEach((frame) => frameIteratee(frame));
                event.exception.values.unshift({
                    type: 'NativeException',
                    value: exception.toString(),
                    stacktrace: {
                        frames: stack
                    }
                });
            } catch (error) {
                console.error(error, error.stack);
            }
        }
        return event;
    }

    public eventFromMessage(message: string, level?: SeverityLevel, hint?: EventHint): PromiseLike<Event> {
        return eventFromMessage(this._options.stackParser, message, level, hint, this._options.attachStacktrace).then((event: Event) => {
            if (!event.exception?.values || event.exception.values.length <= 0) {
                return event;
            }
            const values = event.exception.values.map((exception: Exception): Thread => {
                if (exception.stacktrace) {
                    exception.stacktrace.frames.forEach((frame) => frameIteratee(frame));
                }
                return {
                    stacktrace: exception.stacktrace
                };
            });
            (event as { threads?: { values: Thread[] } }).threads = { values };
            delete event.exception;
            return event;
        });
    }

    public nativeCrash(): void {
        NATIVE.nativeCrash();
    }

    public async close() {
        const result = await super.close();
        await NATIVE.closeNativeSdk();
        return result;
    }

    public async flush(timeout?: number): Promise<boolean> {
        const result = await super.flush(timeout);
        NATIVE.flush(timeout);
        return result;
    }

    public captureUserFeedback(feedback: UserFeedback): void {
        const envelope = createUserFeedbackEnvelope(feedback, {
            metadata: this._options._metadata,
            dsn: this.getDsn(),
            tunnel: this._options.tunnel
        });
        this._sendEnvelope(envelope);
    }

    protected _setupIntegrations(): void {
        super._setupIntegrations();
        const tracing = this.getIntegrationByName<NativescriptTracing>('NativescriptTracing');
        const routingName = tracing?.options.routingInstrumentation?.['name'];
        if (routingName) {
            this.addIntegration(createIntegration(routingName));
        }
    }

    protected _sendEnvelope(envelope: Envelope): void {
        const outcomes = this._clearOutcomes();
        this._outcomesBuffer = mergeOutcomes(this._outcomesBuffer, outcomes);

        if (this._options.sendClientReports) {
            this._attachClientReportTo(this._outcomesBuffer, envelope as ClientReportEnvelope);
        }

        let shouldClearOutcomesBuffer = true;
        if (this._isEnabled() && this._transport && this._dsn) {
            this.emit('beforeEnvelope', envelope);
            this._transport.send(envelope).then(null, (reason) => {
                if (reason instanceof SentryError) {
                    shouldClearOutcomesBuffer = false;
                    debug.error('SentryError while sending event, keeping outcomes buffer:', reason);
                } else {
                    debug.error('Error while sending event:', reason);
                }
            });
        } else {
            debug.error('Transport disabled');
        }

        if (shouldClearOutcomesBuffer) {
            this._outcomesBuffer = [];
        }
    }

    private async _initNativeSdk(): Promise<void> {
        let didCallNativeInit = false;

        try {
            didCallNativeInit = await NATIVE.initNativeSdk(this._options);
        } catch (_) {
            this._showCannotConnectDialog();
            this._options.onReady?.({ didCallNativeInit: false });
            return;
        }
        this._options.onReady?.({ didCallNativeInit });
    }

    private _showCannotConnectDialog(): void {
        if (__DEV__ && this._options.enableNativeNagger) {
            alert({
                title: 'Sentry',
                message:
                    'Warning, could not connect to Sentry native SDK.\nIf you do not want to use the native component please pass `enableNative: false` in the options.\nVisit: https://docs.sentry.io/platforms/react-native/#linking for more details.'
            });
        }
    }

    private _attachClientReportTo(outcomes: Outcome[], envelope: ClientReportEnvelope): void {
        if (outcomes.length > 0) {
            const clientReportItem: ClientReportItem = [
                { type: 'client_report' },
                {
                    timestamp: dateTimestampInSeconds(),
                    discarded_events: outcomes
                }
            ];
            envelope[items].push(clientReportItem);
        }
    }
}
