/**
 * @deprecated NativeFramesInstrumentation was not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export class NativeFramesInstrumentation {
    public constructor(_addGlobalEventProcessor: unknown, _getTracingImplementation: unknown) {
        // noop
    }
    public onTransactionStart(_transaction: unknown): void {}
    public onTransactionFinish(_transaction: unknown): void {}
}
