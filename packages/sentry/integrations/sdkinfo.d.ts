import type { Client, Event, Integration, SdkInfo as SdkInfoType } from '@sentry/core';
type DefaultSdkInfo = Pick<Required<SdkInfoType>, 'name' | 'packages' | 'version'>;
export declare const defaultSdkInfo: DefaultSdkInfo;
/** Default SdkInfo instrumentation */
export declare class SdkInfo implements Integration {
    static id: string;
    name: string;
    private _nativeSdkInfo;
    setupOnce(): void;
    processEvent(event: Event, _hint: unknown, _client: Client): Promise<Event>;
}
export {};
