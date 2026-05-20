import type { EventHint, Integration } from '@sentry/core';

import { NATIVE } from '../wrapper';

/** Adds screenshots to error events */
export class Screenshot implements Integration {
    public static id: string = 'Screenshot';
    public name: string = Screenshot.id;

    /**
     * If enabled attaches a screenshot to the event hint.
     */
    public static attachScreenshotToEventHint(hint: EventHint, { attachScreenshot }: { attachScreenshot?: boolean }): EventHint {
        if (!attachScreenshot) {
            return hint;
        }

        const screenshots = NATIVE.captureScreenshot();
        if (screenshots !== null && screenshots.length > 0) {
            hint.attachments = [...screenshots, ...(hint?.attachments || [])];
        }
        return hint;
    }

    public setupOnce(): void {
        // noop
    }
}
