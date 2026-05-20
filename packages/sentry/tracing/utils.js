/**
 * @deprecated Tracing utilities were not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export const defaultTransactionSource = 'component';
export function getTimeOriginMilliseconds() {
    return typeof performance !== 'undefined' ? performance.timeOrigin : Date.now();
}
export function isNearToNow(_timestamp) {
    return true;
}
export function adjustTransactionDuration(_maxDuration, _transaction, _endTimestamp) {
    // noop
}
//# sourceMappingURL=utils.js.map