/**
 * @deprecated Tracing utilities were not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export const defaultTransactionSource = 'component';

export function getTimeOriginMilliseconds(): number {
    return typeof performance !== 'undefined' ? performance.timeOrigin : Date.now();
}

export function isNearToNow(_timestamp: number): boolean {
    return true;
}

export function adjustTransactionDuration(_maxDuration: number, _transaction: unknown, _endTimestamp?: number): void {
    // noop
}
