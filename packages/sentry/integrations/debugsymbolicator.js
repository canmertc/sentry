import { debug, stackParserFromStackParserOptions } from '@sentry/core';
const UNKNOWN_FUNCTION = undefined;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createFrame(frame) {
    frame.in_app = (frame.filename && !frame.filename.includes('node_modules')) || (!!frame.colno && !!frame.lineno);
    frame.platform = frame.filename && /\.(mjs|js)$/.test(frame.filename) ? 'javascript' : 'android';
    return frame;
}
const nativescriptRegex = /^\s*at (?:(.*\).*?|.*?) ?\()?((?:file|native|webpack|<anonymous>|[-a-z]+:|.*bundle|\/)?.*?)(?::(\d+))?(?::(\d+))?\)?\s*$/i;
const nativescriptFunc = (line) => {
    const parts = nativescriptRegex.exec(line);
    if (parts) {
        return createFrame({
            filename: parts[2],
            platform: 'javascript',
            function: parts[1] || UNKNOWN_FUNCTION,
            lineno: parts[3] ? +parts[3] : undefined,
            colno: parts[4] ? +parts[4] : undefined
        });
    }
    return null;
};
const nativescriptLineParser = [30, nativescriptFunc];
const androidRegex = /^\s*(?:(.*\).*?|.*?) ?\()?((?:Native Method|[-a-z]+:)?.*?)(?::(\d+))?(?::(\d+))?\)?\s*$/i;
const androidFunc = (line) => {
    const parts = androidRegex.exec(line);
    if (parts) {
        let func = UNKNOWN_FUNCTION, mod;
        if (parts[1]) {
            const splitted = parts[1].split('.');
            func = splitted[splitted.length - 1];
            mod = splitted.slice(0, -1).join('.');
        }
        if (!parts[2].endsWith('.java')) {
            return null;
        }
        return createFrame({
            filename: parts[2],
            function: func,
            module: mod,
            native: func && func.indexOf('Native Method') !== -1,
            lineno: parts[3] ? +parts[3] : undefined,
            colno: parts[4] ? +parts[4] : undefined
        });
    }
    return null;
};
const androidLineParser = [50, androidFunc];
const stackParser = stackParserFromStackParserOptions([nativescriptLineParser, androidLineParser]);
export function parseErrorStack(e) {
    const stack = e?.['stackTrace'] || e?.stack;
    if (!stack) {
        return [];
    }
    return stackParser(stack);
}
/** Tries to symbolicate the JS stack trace on the device. */
export class DebugSymbolicator {
    constructor() {
        this.name = DebugSymbolicator.id;
    }
    setupOnce() {
        // noop — event processing is done in processEvent
    }
    async processEvent(event, hint) {
        if (hint === undefined || hint.originalException === undefined) {
            return event;
        }
        const error = hint.originalException;
        const stack = parseErrorStack(error);
        event.extra = {
            ...event.extra,
            componentStack: error.componentStack,
            jsEngine: error.jsEngine
        };
        await this._symbolicate(event, stack);
        event.platform = 'node';
        return event;
    }
    async _symbolicate(event, stack) {
        try {
            this._replaceFramesInEvent(event, stack);
        }
        catch (error) {
            if (error instanceof Error) {
                debug.warn(`Unable to symbolicate stack trace: ${error.message}`);
            }
        }
    }
    _replaceFramesInEvent(event, frames) {
        if (event.exception?.values?.[0].stacktrace) {
            event.exception.values[0].stacktrace.frames = frames.reverse();
        }
    }
}
DebugSymbolicator.id = 'DebugSymbolicator';
//# sourceMappingURL=debugsymbolicator.js.map