import type { Client, Event, Integration, Package, SdkInfo as SdkInfoType } from '@sentry/core';
import { debug } from '@sentry/core';

import { SDK_NAME, SDK_PACKAGE_NAME, SDK_VERSION } from '../version';
import { NATIVE } from '../wrapper';

type DefaultSdkInfo = Pick<Required<SdkInfoType>, 'name' | 'packages' | 'version'>;

export const defaultSdkInfo: DefaultSdkInfo = {
    name: SDK_NAME,
    packages: [
        {
            name: SDK_PACKAGE_NAME,
            version: SDK_VERSION
        }
    ],
    version: SDK_VERSION
};

/** Default SdkInfo instrumentation */
export class SdkInfo implements Integration {
    public static id: string = 'SdkInfo';
    public name: string = SdkInfo.id;

    private _nativeSdkInfo: Package | null = null;

    public setupOnce(): void {
        // noop — event processing is done in processEvent
    }

    public async processEvent(event: Event, _hint: unknown, _client: Client): Promise<Event> {
        if (this._nativeSdkInfo === null) {
            try {
                this._nativeSdkInfo = await NATIVE.fetchNativeSdkInfo();
            } catch (e) {
                debug.warn('[SdkInfo] Native SDK Info retrieval failed...something could be wrong with your Sentry installation:');
                debug.warn(e);
            }
        }

        event.platform = event.platform || 'javascript';
        event.sdk = {
            ...(event.sdk ?? {}),
            ...defaultSdkInfo,
            packages: [...((event.sdk && event.sdk.packages) || []), ...((this._nativeSdkInfo && [this._nativeSdkInfo]) || []), ...defaultSdkInfo.packages]
        };
        return event;
    }
}
