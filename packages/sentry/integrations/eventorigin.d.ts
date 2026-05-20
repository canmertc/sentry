import type { Event, Integration } from '@sentry/core';
/** Default EventOrigin instrumentation */
export declare class EventOrigin implements Integration {
    static id: string;
    name: string;
    setupOnce(): void;
    processEvent(event: Event): Event;
}
