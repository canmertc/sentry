/**
 * @deprecated Tracing utilities were not migrated in this release.
 * Tracing rewrite is planned for a follow-up PR.
 */
export declare const defaultTransactionSource = "component";
export declare function getTimeOriginMilliseconds(): number;
export declare function isNearToNow(_timestamp: number): boolean;
export declare function adjustTransactionDuration(_maxDuration: number, _transaction: unknown, _endTimestamp?: number): void;
