/**
 * @deprecated NativeFramesInstrumentation was not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export declare class NativeFramesInstrumentation {
    constructor(_addGlobalEventProcessor: unknown, _getTracingImplementation: unknown);
    onTransactionStart(_transaction: unknown): void;
    onTransactionFinish(_transaction: unknown): void;
}
