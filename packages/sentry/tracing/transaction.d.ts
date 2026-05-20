/**
 * @deprecated Transaction utilities were not migrated in this release.
 * The Sentry v8+ API uses Span instead of Transaction.
 * Tracing rewrite is planned for a follow-up PR.
 */
export declare function cancelInBackground(_tx: unknown): void;
export declare function onlySampleIfChildSpans(_tx: unknown): void;
