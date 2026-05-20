import { utf8ToBytes } from '../vendor';
export const makeUtf8TextEncoder = () => {
    return {
        encode: (text) => new Uint8Array(utf8ToBytes(text)),
        encoding: 'utf-8',
    };
};
//# sourceMappingURL=TextEncoder.js.map