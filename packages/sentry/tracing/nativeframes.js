/**
 * @deprecated NativeFramesInstrumentation was not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export class NativeFramesInstrumentation {
    constructor(_addGlobalEventProcessor, _getTracingImplementation) {
        // noop
    }
    onTransactionStart(_transaction) { }
    onTransactionFinish(_transaction) { }
}
//# sourceMappingURL=nativeframes.js.map