import type { Integration, StackFrame } from '@sentry/core';
import { consoleLoggingIntegration, rewriteFramesIntegration } from '@sentry/core';
import { httpClientIntegration } from '@sentry/browser';

import type { NativescriptClientOptions, NativescriptOptions } from '../options';
import { DeviceContext } from './devicecontext';
import { EventOrigin } from './eventorigin';
import { NativescriptErrorHandlers } from './nativescripterrorhandlers';
import { Release } from './release';
import { Screenshot } from './screenshot';
import { SdkInfo } from './sdkinfo';
import { LogEnricher } from './logEnricher';

/**
 * The frame iteratee function used to rewrite stack frames.
 * Exported separately so client.ts can reference it without going through the integration object.
 */
export let frameIteratee: (frame: StackFrame) => StackFrame;

/**
 * Returns the default NativeScript integrations based on the current environment.
 *
 * Native integrations are only returned when native is enabled.
 */
export function getDefaultIntegrations(options: NativescriptClientOptions & NativescriptOptions): Integration[] {
    const integrations: Integration[] = [];

    const iteratee = (frame: StackFrame) => {
        if (frame.platform === 'javascript' && frame.filename) {
            let filename = frame.filename
                .replace(/^file\:\/\//, '')
                .replace(/^address at /, '')
                .replace(/^.*\/[^\.]+(\.app|CodePush|.*(?=\/))/, '');

            if (frame.filename.indexOf('[native code]') === -1) {
                const appPrefix = options.appPrefix ?? '~/';
                if (appPrefix.endsWith('//') && !appPrefix.endsWith('///')) {
                    filename = filename.indexOf('/') === 0 ? `${appPrefix}${filename}` : `${appPrefix}/${filename}`;
                } else {
                    filename = filename.indexOf('/') === 0 ? `${appPrefix}${filename.slice(1)}` : `${appPrefix}${filename}`;
                }
            }

            frame.filename = filename;
            if (options.colnoOffset) {
                frame.colno += options.colnoOffset;
            }
            // We always want to have a tripple slash
        }
        return frame;
    };

    frameIteratee = iteratee;

    integrations.push(new NativescriptErrorHandlers(options));
    integrations.push(new Release());
    integrations.push(new EventOrigin());
    integrations.push(new SdkInfo());

    integrations.push(rewriteFramesIntegration({ iteratee }) as Integration);

    if (options.enableNative) {
        integrations.push(new DeviceContext());
        if (options.attachScreenshot) {
            integrations.push(new Screenshot());
        }
    }

    if (options.enableCaptureFailedRequests) {
        integrations.push(httpClientIntegration() as Integration);
    }

    if (options.enableLogs) {
        if (options.logsOrigin !== 'native') {
            integrations.push(consoleLoggingIntegration() as Integration);
        }
        integrations.push(new LogEnricher());
    }

    return integrations;
}
