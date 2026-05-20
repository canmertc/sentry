import type { Client, Event, Integration } from '@sentry/core';
/** Release integration responsible to load release from file. */
export declare class Release implements Integration {
    static id: string;
    name: string;
    setupOnce(): void;
    processEvent(event: Event, _hint: unknown, client: Client): Promise<Event>;
}
