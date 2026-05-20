import { NATIVE } from '../wrapper';
/** Adds screenshots to error events */
export class Screenshot {
    constructor() {
        this.name = Screenshot.id;
    }
    /**
     * If enabled attaches a screenshot to the event hint.
     */
    static attachScreenshotToEventHint(hint, { attachScreenshot }) {
        if (!attachScreenshot) {
            return hint;
        }
        const screenshots = NATIVE.captureScreenshot();
        if (screenshots !== null && screenshots.length > 0) {
            hint.attachments = [...screenshots, ...(hint?.attachments || [])];
        }
        return hint;
    }
    setupOnce() {
        // noop
    }
}
Screenshot.id = 'Screenshot';
//# sourceMappingURL=screenshot.js.map