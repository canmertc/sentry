import { debug, getClient, getGlobalScope, getIntegrationsToSetup, getIsolationScope, initAndBind, logger, setExtra, stackParserFromStackParserOptions, withScope as coreWithScope } from '@sentry/core';

import type { Integration, Scope } from '@sentry/core';

import { NativescriptClientOptions, NativescriptOptions } from './options';
import { NativescriptClient } from './client';
import { getDefaultIntegrations } from './integrations/default';
import { NativescriptErrorHandlersOptions } from './integrations/nativescripterrorhandlers';
import { parseErrorStack } from './integrations/debugsymbolicator';
import { enableSyncToNative } from './scopeSync';
import { DEFAULT_BUFFER_SIZE, makeNativescriptTransport } from './transports/native';
import { getDefaultEnvironment } from './utils/environment';
import { safeFactory, safeTracesSampler } from './utils/safe';
import { NATIVE } from './wrapper.ios';

import type { UserFeedback } from '@sentry/core';

const defaultStackParser = (stack, skipFirst = 0) => {
    let frames = parseErrorStack({ stack } as any);
    if (skipFirst) {
        frames = frames.slice(skipFirst);
    }
    return frames;
};

const DEFAULT_OPTIONS: NativescriptOptions & NativescriptErrorHandlersOptions = {
    enableNative: true,
    enableNativeCrashHandling: true,
    enableNativeNagger: true,
    autoInitializeNativeSdk: true,
    enableAutoPerformanceTracking: true,
    enableOutOfMemoryTracking: true,
    patchGlobalPromise: true,
    transportOptions: {},
    sendClientReports: true,
    maxQueueSize: DEFAULT_BUFFER_SIZE,
    attachStacktrace: true
};

/**
 * Inits the SDK
 */
export function init(passedOptions: NativescriptOptions): void {
    const maxQueueSize = passedOptions.maxQueueSize ?? passedOptions.transportOptions?.bufferSize ?? DEFAULT_OPTIONS.maxQueueSize;
    const options: NativescriptClientOptions & NativescriptOptions = {
        ...DEFAULT_OPTIONS,
        ...passedOptions,
        transport: passedOptions.transport || makeNativescriptTransport,
        transportOptions: {
            ...DEFAULT_OPTIONS.transportOptions,
            ...(passedOptions.transportOptions ?? {}),
            bufferSize: maxQueueSize
        },
        maxQueueSize,
        integrations: [],
        stackParser: stackParserFromStackParserOptions(passedOptions.stackParser || defaultStackParser),
        beforeBreadcrumb: safeFactory(passedOptions.beforeBreadcrumb, { loggerMessage: 'The beforeBreadcrumb threw an error' }),
        initialScope: safeFactory(passedOptions.initialScope, { loggerMessage: 'The initialScope threw an error' })
    };
    if ('tracesSampler' in options) {
        options.tracesSampler = safeTracesSampler(options.tracesSampler);
    }

    if (!('environment' in options)) {
        options.environment = getDefaultEnvironment();
    }

    const DEFAULT_INTEGRATIONS = getDefaultIntegrations(options);
    const defaultIntegrations: false | Integration[] = passedOptions.defaultIntegrations === undefined ? DEFAULT_INTEGRATIONS : passedOptions.defaultIntegrations;

    options.integrations = getIntegrationsToSetup({
        integrations: safeFactory(passedOptions.integrations, { loggerMessage: 'The integrations threw an error' }),
        defaultIntegrations
    });

    initAndBind(NativescriptClient, options);

    // Patch global and isolation scopes to sync mutations (setUser, setTag, etc.) to native.
    if (options.enableNative !== false) {
        enableSyncToNative(getGlobalScope());
        enableSyncToNative(getIsolationScope());
    }

    // Enable structured logs if requested
    if (options.enableLogs) {
        try {
            // @sentry/core v10: enable the logger feature flag on the client
            const client = getClient<NativescriptClient>();
            if (client && typeof (client as any)._options === 'object') {
                (client as any)._options._experiments = {
                    ...(client as any)._options._experiments,
                };
            }
        } catch (_) {
            // ignore
        }
    }
}

/**
 * Sets the release on the event.
 */
export function setRelease(release: string): void {
    setExtra('__sentry_release', release);
}

/**
 * Sets the dist on the event.
 */
export function setDist(dist: string): void {
    setExtra('__sentry_dist', dist);
}

/**
 * If native client is available it will trigger a native crash.
 * Use this only for testing purposes.
 */
export function nativeCrash(): void {
    NATIVE.nativeCrash();
}

/**
 * Flushes all pending events in the queue to disk.
 */
export async function flush(timeout: number = 0): Promise<boolean> {
    try {
        const client = getClient<NativescriptClient>();
        if (client) {
            return await client.flush(timeout);
        }
    } catch (_) {}

    console.error('Failed to flush the event queue.');
    return false;
}

/**
 * Closes the SDK, stops sending events.
 */
export async function close(): Promise<void> {
    try {
        const client = getClient<NativescriptClient>();
        if (client) {
            await client.close();
        }
    } catch (e) {
        console.error('Failed to close the SDK');
    }
}

/**
 * Captures user feedback and sends it to Sentry.
 */
export function captureUserFeedback(feedback: UserFeedback): void {
    getClient<NativescriptClient>()?.captureUserFeedback(feedback);
}

/**
 * Creates a new scope with and executes the given operation within.
 */
export function withScope<T>(callback: (scope: Scope) => T): T | undefined {
    const safeCallback = (scope: Scope): T | undefined => {
        try {
            return callback(scope);
        } catch (e) {
            debug.error('Error while running withScope callback', e);
            return undefined;
        }
    };
    return coreWithScope(safeCallback);
}

/**
 * Returns if the app crashed in the last run.
 */
export async function crashedLastRun(): Promise<boolean | null> {
    return NATIVE.crashedLastRun();
}

/**
 * Structured logger for Sentry Logs (Sentry SDK v10+).
 *
 * Use this to emit log entries that appear in the Sentry UI under "Logs"
 * (separate from error events and breadcrumbs).
 *
 * @example
 * import * as Sentry from '@nativescript-community/sentry';
 * Sentry.logger.info('User signed in', { userId: '123' });
 */
export { logger };
