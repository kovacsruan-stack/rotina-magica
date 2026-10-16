/**
 * A delayed database read/commit must never replace a newer in-memory snapshot.
 * PostgreSQL BIGINT versions are parsed as numbers and must remain safe integers.
 */
export function shouldApplySnapshotVersion(currentVersion: number, incomingVersion: number): boolean {
  return Number.isSafeInteger(currentVersion) &&
    currentVersion >= 0 &&
    Number.isSafeInteger(incomingVersion) &&
    incomingVersion >= 1 &&
    incomingVersion >= currentVersion;
}
