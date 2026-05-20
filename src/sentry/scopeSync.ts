import type { Breadcrumb, Scope } from '@sentry/core';

import { fill } from '@sentry/core';

import { DEFAULT_BREADCRUMB_LEVEL } from './breadcrumb';
import { convertToNormalizedObject } from './utils/normalize';
import { NATIVE } from './wrapper';

/**
 * WeakMap to track which scopes have already been synced to native,
 * preventing double-syncing.
 */
const syncedToNativeMap = new WeakMap<Scope, true>();

/**
 * Hooks into the scope's set methods and syncs new data to the native SDKs.
 * Call this with getGlobalScope() and getIsolationScope() after init.
 */
export function enableSyncToNative(scope: Scope): void {
    if (syncedToNativeMap.has(scope)) {
        return;
    }
    syncedToNativeMap.set(scope, true);

    fill(scope, 'setUser', (original: Scope['setUser']) => (user): Scope => {
        NATIVE.setUser(user);
        return original.call(scope, user);
    });

    fill(scope, 'setTag', (original: Scope['setTag']) => (key: string, value: string): Scope => {
        NATIVE.setTag(key, value);
        return original.call(scope, key, value);
    });

    fill(scope, 'setTags', (original: Scope['setTags']) => (tags: { [key: string]: string }): Scope => {
        Object.keys(tags).forEach((key) => {
            NATIVE.setTag(key, tags[key]);
        });
        return original.call(scope, tags);
    });

    fill(scope, 'setExtras', (original: Scope['setExtras']) => (extras: { [key: string]: any }): Scope => {
        Object.keys(extras).forEach((key) => {
            NATIVE.setExtra(key, extras[key]);
        });
        return original.call(scope, extras);
    });

    fill(scope, 'setExtra', (original: Scope['setExtra']) => (key: string, value: any): Scope => {
        NATIVE.setExtra(key, value);
        return original.call(scope, key, value);
    });

    fill(scope, 'addBreadcrumb', (original: Scope['addBreadcrumb']) => (breadcrumb: Breadcrumb, maxBreadcrumbs?: number): Scope => {
        const mergedBreadcrumb: Breadcrumb = {
            ...breadcrumb,
            level: breadcrumb.level || DEFAULT_BREADCRUMB_LEVEL,
            data: breadcrumb.data ? convertToNormalizedObject(breadcrumb.data) : undefined
        };
        // Only sync to native — we do not store breadcrumbs in the JS scope
        // to avoid duplication with the native layer's own breadcrumb handling.
        NATIVE.addBreadcrumb(mergedBreadcrumb);
        return scope;
    });

    fill(scope, 'clearBreadcrumbs', (original: Scope['clearBreadcrumbs']) => (): Scope => {
        NATIVE.clearBreadcrumbs();
        return original.call(scope);
    });

    fill(scope, 'setContext', (original: Scope['setContext']) => (key: string, context: { [key: string]: any } | null): Scope => {
        NATIVE.setContext(key, context);
        return original.call(scope, key, context);
    });
}
