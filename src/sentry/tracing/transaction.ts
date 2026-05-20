/**
 * @deprecated Transaction utilities were not migrated in this release.
 * The Sentry v8+ API uses Span instead of Transaction.
 * Tracing rewrite is planned for a follow-up PR.
 */
export function cancelInBackground(_tx: unknown): void {
    // noop
}

export function onlySampleIfChildSpans(_tx: unknown): void {
    // noop
}
