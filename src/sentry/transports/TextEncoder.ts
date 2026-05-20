import { utf8ToBytes } from '../vendor';

export const makeUtf8TextEncoder = (): { encode: (text: string) => Uint8Array; encoding: string } => {
    return {
        encode: (text: string) => new Uint8Array(utf8ToBytes(text)),
        encoding: 'utf-8',
    };
};
