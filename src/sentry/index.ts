export type { Breadcrumb, SdkInfo, Event, Exception, StackFrame, Stacktrace, Thread, User } from '@sentry/core';

export {
    addEventProcessor,
    addBreadcrumb,
    captureException,
    captureEvent,
    captureMessage,
    getClient,
    getCurrentScope,
    getGlobalScope,
    getIsolationScope,
    setContext,
    setExtra,
    setExtras,
    setTag,
    setTags,
    setUser,
    startSpan,
    startInactiveSpan,
    startSpanManual,
    getActiveSpan,
    getRootSpan,
    withActiveSpan,
    suppressTracing,
    spanToJSON,
    spanIsSampled,
    setMeasurement,
    addIntegration,
    lastEventId,
} from '@sentry/core';

import { _addTracingExtensions } from './tracing/addTracingExtensions';
_addTracingExtensions();

import * as Integrations from './integrations';
import { SDK_NAME, SDK_VERSION } from './version';
import { Trace } from '@nativescript/core';
export { NativescriptOptions } from './options';
export { NativescriptClient } from './client';

export { init, setDist, setRelease, nativeCrash, flush, close, captureUserFeedback, withScope, crashedLastRun, logger } from './sdk';

export {
    NativescriptTracing,
    RoutingInstrumentation,
    InternalRoutingInstrumentation,
    startIdleNavigationSpan,
} from './tracing';
export type { NativescriptTracingOptions, RoutingInstrumentationInstance } from './tracing';

export { Integrations, SDK_NAME, SDK_VERSION };

export const SentryTraceCategory = 'Sentry';

export enum CLogTypes {
    log = Trace.messageType.log,
    info = Trace.messageType.info,
    warning = Trace.messageType.warn,
    error = Trace.messageType.error
}

export const CLog = (type: CLogTypes, ...args) => {
    Trace.write(args.map((a) => (a && typeof a === 'object' ? JSON.stringify(a) : a)).join(' '), SentryTraceCategory, type);
};
