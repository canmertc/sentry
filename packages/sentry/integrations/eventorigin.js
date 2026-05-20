/** Default EventOrigin instrumentation */
export class EventOrigin {
    constructor() {
        this.name = EventOrigin.id;
    }
    setupOnce() {
        // noop — event processing is done in processEvent
    }
    processEvent(event) {
        event.tags = event.tags ?? {};
        event.tags['event.origin'] = __ANDROID__ ? 'android' : __IOS__ ? 'ios' : 'javascript';
        event.tags['event.environment'] = 'nativescript';
        return event;
    }
}
EventOrigin.id = 'EventOrigin';
//# sourceMappingURL=eventorigin.js.map