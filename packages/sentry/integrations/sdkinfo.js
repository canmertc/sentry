import { debug } from '@sentry/core';
import { SDK_NAME, SDK_PACKAGE_NAME, SDK_VERSION } from '../version';
import { NATIVE } from '../wrapper';
export const defaultSdkInfo = {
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
export class SdkInfo {
    constructor() {
        this.name = SdkInfo.id;
        this._nativeSdkInfo = null;
    }
    setupOnce() {
        // noop — event processing is done in processEvent
    }
    async processEvent(event, _hint, _client) {
        if (this._nativeSdkInfo === null) {
            try {
                this._nativeSdkInfo = await NATIVE.fetchNativeSdkInfo();
            }
            catch (e) {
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
SdkInfo.id = 'SdkInfo';
//# sourceMappingURL=sdkinfo.js.map