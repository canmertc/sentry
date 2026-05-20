/**
 * @deprecated Transaction utilities were not migrated in this release.
 * The Sentry v8+ API uses Span instead of Transaction.
 * Tracing rewrite is planned for a follow-up PR.
 */
export function cancelInBackground(_tx) {
    // noop
}
export function onlySampleIfChildSpans(_tx) {
    // noop
}
//# sourceMappingURL=transaction.js.map