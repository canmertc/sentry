import type { Integration, StackFrame } from '@sentry/core';
import type { NativescriptClientOptions, NativescriptOptions } from '../options';
/**
 * The frame iteratee function used to rewrite stack frames.
 * Exported separately so client.ts can reference it without going through the integration object.
 */
export declare let frameIteratee: (frame: StackFrame) => StackFrame;
/**
 * Returns the default NativeScript integrations based on the current environment.
 *
 * Native integrations are only returned when native is enabled.
 */
export declare function getDefaultIntegrations(options: NativescriptClientOptions & NativescriptOptions): Integration[];
