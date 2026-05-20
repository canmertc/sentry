import type { Client, Event, EventHint, Integration } from '@sentry/core';
/** Load device context from native. */
export declare class DeviceContext implements Integration {
    static id: string;
    name: string;
    setupOnce(): void;
    processEvent(event: Event, _hint: EventHint, _client: Client): Promise<Event>;
}
