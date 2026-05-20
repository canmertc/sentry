import type { Event, Integration } from '@sentry/core';

/** Default EventOrigin instrumentation */
export class EventOrigin implements Integration {
    public static id: string = 'EventOrigin';
    public name: string = EventOrigin.id;

    public setupOnce(): void {
        // noop — event processing is done in processEvent
    }

    public processEvent(event: Event): Event {
        event.tags = event.tags ?? {};
        event.tags['event.origin'] = __ANDROID__ ? 'android' : __IOS__ ? 'ios' : 'javascript';
        event.tags['event.environment'] = 'nativescript';
        return event;
    }
}
