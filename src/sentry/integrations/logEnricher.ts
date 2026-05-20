import type { Client, Integration } from '@sentry/core';
import { debug, getCurrentScope, getGlobalScope, getIsolationScope } from '@sentry/core';

import { NATIVE } from '../wrapper';

const INTEGRATION_NAME = 'LogEnricher';

let _nativeLogAttributes: Record<string, unknown> | undefined = undefined;

async function cacheNativeLogAttributes(): Promise<void> {
    try {
        const native = await NATIVE.fetchNativeDeviceContexts();
        _nativeLogAttributes = {
            ...(native?.contexts?.device && {
                'device.brand': (native.contexts.device as any).brand,
                'device.model': (native.contexts.device as any).model,
                'device.family': (native.contexts.device as any).family
            }),
            ...(native?.contexts?.os && {
                'os.name': (native.contexts.os as any).name,
                'os.version': (native.contexts.os as any).version
            })
        };
    } catch (e) {
        return Promise.reject(`[LogEnricher] Failed to prepare attributes from Native Layer: ${e}`);
    }
}

function collectScopeAttributes(): Record<string, string | number | boolean> {
    const attributes: Record<string, string | number | boolean> = {};
    for (const scope of [getGlobalScope(), getIsolationScope(), getCurrentScope()]) {
        if (scope && typeof (scope as any).getScopeData === 'function') {
            const scopeAttrs = (scope as any).getScopeData?.().attributes || {};
            Object.keys(scopeAttrs).forEach((key) => {
                const value = scopeAttrs[key];
                if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
                    attributes[key] = value;
                }
            });
        }
    }
    return attributes;
}

/** Enriches Sentry log items with device context (OS, device, release). */
export class LogEnricher implements Integration {
    public static id: string = INTEGRATION_NAME;
    public name: string = LogEnricher.id;

    public setup(client: Client): void {
        cacheNativeLogAttributes().then(
            () => {
                client.on('beforeCaptureLog' as any, (log: any) => {
                    if (_nativeLogAttributes === undefined) return;

                    const logAttributes = log.attributes ?? {};

                    // Apply scope attributes first (lower precedence)
                    const scopeAttributes = collectScopeAttributes();
                    Object.keys(scopeAttributes).forEach((key) => {
                        if (logAttributes[key] == null) {
                            logAttributes[key] = scopeAttributes[key];
                        }
                    });

                    // Apply native device attributes
                    Object.keys(_nativeLogAttributes).forEach((key) => {
                        if (logAttributes[key] == null && _nativeLogAttributes[key] != null) {
                            logAttributes[key] = _nativeLogAttributes[key];
                        }
                    });

                    log.attributes = logAttributes;
                });
            },
            (reason) => {
                debug.log(reason);
            }
        );
    }

    public setupOnce(): void {
        // noop
    }
}
