import type { EventHint, Integration } from '@sentry/core';
/** Adds screenshots to error events */
export declare class Screenshot implements Integration {
    static id: string;
    name: string;
    /**
     * If enabled attaches a screenshot to the event hint.
     */
    static attachScreenshotToEventHint(hint: EventHint, { attachScreenshot }: {
        attachScreenshot?: boolean;
    }): EventHint;
    setupOnce(): void;
}
