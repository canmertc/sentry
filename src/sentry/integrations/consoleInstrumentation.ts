import type { Integration } from '@sentry/core';
import { logger } from '@sentry/core';

const INTEGRATION_NAME = 'ConsoleInstrumentation';

type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'debug';

const CONSOLE_LEVELS: ConsoleLevel[] = ['log', 'info', 'warn', 'error', 'debug'];

/**
 * Intercepts console.log/info/warn/error/debug calls and forwards them
 * as Sentry structured logs using the logger API from @sentry/core v10.
 *
 * Only active when `enableLogs: true` is set in Sentry.init() options.
 */
export class ConsoleInstrumentation implements Integration {
    public static id: string = INTEGRATION_NAME;
    public name: string = ConsoleInstrumentation.id;

    private _originalMethods: Partial<Record<ConsoleLevel, (...args: any[]) => void>> = {};

    public setupOnce(): void {
        CONSOLE_LEVELS.forEach((level) => {
            const original = console[level];
            if (typeof original !== 'function') return;

            this._originalMethods[level] = original;

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (console as any)[level] = (...args: any[]): void => {
                // Forward to Sentry structured logger
                this._captureConsoleLog(level, args);
                // Also call original so output still appears
                original.apply(console, args);
            };
        });
    }

    private _captureConsoleLog(level: ConsoleLevel, args: any[]): void {
        const message = args
            .map((arg) => {
                if (arg === null) return 'null';
                if (arg === undefined) return 'undefined';
                if (typeof arg === 'object') {
                    try {
                        return JSON.stringify(arg);
                    } catch {
                        return String(arg);
                    }
                }
                return String(arg);
            })
            .join(' ');

        try {
            switch (level) {
                case 'error':
                    logger.error(message);
                    break;
                case 'warn':
                    logger.warn(message);
                    break;
                case 'info':
                    logger.info(message);
                    break;
                case 'debug':
                    logger.debug(message);
                    break;
                case 'log':
                default:
                    logger.trace(message);
                    break;
            }
        } catch {
            // If Sentry logger fails, do not disrupt the app
        }
    }
}
