/**
 * @deprecated The tracing layer was not migrated in this release.
 * A full rewrite targeting Sentry v10's new Span model (startIdleSpan, startSpan)
 * will be done in a follow-up PR.
 */
export function _addTracingExtensions() {
    // noop — addTracingExtensions was removed in Sentry v8+.
    // Tracing is now built into @sentry/core.
}
//# sourceMappingURL=addTracingExtensions.js.map