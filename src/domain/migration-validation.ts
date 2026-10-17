export interface PersistedSnapshot {
  families: unknown[];
  sessions: unknown[];
  passwordResetTokens: unknown[];
  children: unknown[];
  missions: unknown[];
  completions: unknown[];
  transactions: unknown[];
  rewards: unknown[];
  redemptions: unknown[];
  familyMembers: unknown[];
  familyInviteTokens: unknown[];
  processedStripeEventIds: string[];
  [key: string]: unknown;
}

/**
 * Reject malformed snapshots before they can replace the PostgreSQL state.
 * This deliberately validates stable identity and tenant ownership without requiring
 * old ledger rows to reference children that may have since been archived/deleted.
 */
export function validateSnapshotIntegrity(snapshot: PersistedSnapshot): void {
  const families = snapshot.families as Array<Record<string, unknown>>;
  const familyIds = new Set<string>();

  for (const [index, family] of families.entries()) {
    if (!family || typeof family !== 'object' || typeof family.id !== 'string' || !family.id.trim()) {
      throw new Error(`Família inválida na posição ${index}: ID ausente.`);
    }
    if (familyIds.has(family.id)) {
      throw new Error(`ID de família duplicado no arquivo de origem: ${family.id}.`);
    }
    familyIds.add(family.id);
  }

  const identityCollections: Array<[string, unknown[]]> = [
    ['children', snapshot.children],
    ['missions', snapshot.missions],
    ['completions', snapshot.completions],
    ['transactions', snapshot.transactions],
    ['rewards', snapshot.rewards],
    ['redemptions', snapshot.redemptions],
    ['familyMembers', snapshot.familyMembers]
  ];

  for (const [collectionName, collection] of identityCollections) {
    const ids = new Set<string>();
    for (const [index, item] of collection.entries()) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`Registro inválido em ${collectionName} na posição ${index}.`);
      }
      const record = item as Record<string, unknown>;
      if (typeof record.id !== 'string' || !record.id.trim()) {
        throw new Error(`Registro sem ID em ${collectionName} na posição ${index}.`);
      }
      if (ids.has(record.id)) {
        throw new Error(`ID duplicado em ${collectionName}: ${record.id}.`);
      }
      ids.add(record.id);

      if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
        throw new Error(`O registro ${record.id} em ${collectionName} aponta para uma família inexistente.`);
      }
    }
  }

  for (const [index, session] of snapshot.sessions.entries()) {
    if (!session || typeof session !== 'object' || Array.isArray(session)) {
      throw new Error(`Sessão inválida na posição ${index}.`);
    }
    const record = session as Record<string, unknown>;
    if (typeof record.token !== 'string' || !record.token || typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Sessão inválida ou vinculada a uma família inexistente na posição ${index}.`);
    }
  }

  const resetHashes = new Set<string>();
  for (const [index, token] of snapshot.passwordResetTokens.entries()) {
    if (!token || typeof token !== 'object' || Array.isArray(token)) {
      throw new Error(`Token de recuperação inválido na posição ${index}.`);
    }
    const record = token as Record<string, unknown>;
    if (typeof record.tokenHash !== 'string' || !record.tokenHash || resetHashes.has(record.tokenHash)) {
      throw new Error(`Hash de recuperação ausente ou duplicado na posição ${index}.`);
    }
    if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Token de recuperação vinculado a uma família inexistente na posição ${index}.`);
    }
    if (record.familyMemberId !== undefined) {
      const member = snapshot.familyMembers.find((item) =>
        item && typeof item === 'object' &&
        (item as Record<string, unknown>).id === record.familyMemberId &&
        (item as Record<string, unknown>).familyId === record.familyId
      );
      if (!member) {
        throw new Error(`Token de recuperação aponta para um responsável inexistente na posição ${index}.`);
      }
    }
    resetHashes.add(record.tokenHash);
  }

  const inviteHashes = new Set<string>();
  for (const [index, invite] of snapshot.familyInviteTokens.entries()) {
    if (!invite || typeof invite !== 'object' || Array.isArray(invite)) {
      throw new Error(`Convite inválido na posição ${index}.`);
    }
    const record = invite as Record<string, unknown>;
    if (typeof record.tokenHash !== 'string' || !record.tokenHash || inviteHashes.has(record.tokenHash)) {
      throw new Error(`Hash de convite ausente ou duplicado na posição ${index}.`);
    }
    if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Convite vinculado a uma família inexistente na posição ${index}.`);
    }
    inviteHashes.add(record.tokenHash);
  }

  // Validate tenant ownership when referenced records still exist. Missing child references
  // remain tolerated for legacy history, but a known cross-family reference is never valid.
  const childFamilyById = new Map<string, string>();
  for (const child of snapshot.children as Array<Record<string, unknown>>) {
    if (typeof child?.id === 'string' && typeof child.familyId === 'string') {
      childFamilyById.set(child.id, child.familyId);
    }
  }
  const missionFamilyById = new Map<string, string>();
  for (const mission of snapshot.missions as Array<Record<string, unknown>>) {
    if (typeof mission?.id === 'string' && typeof mission.familyId === 'string') {
      missionFamilyById.set(mission.id, mission.familyId);
    }
  }
  const rewardFamilyById = new Map<string, string>();
  for (const reward of snapshot.rewards as Array<Record<string, unknown>>) {
    if (typeof reward?.id === 'string' && typeof reward.familyId === 'string') {
      rewardFamilyById.set(reward.id, reward.familyId);
    }
  }

  const assertKnownChildMatchesFamily = (
    record: Record<string, unknown>,
    collection: string,
    index: number,
    childKey = 'childId'
  ) => {
    if (typeof record[childKey] !== 'string') return;
    const referencedFamily = childFamilyById.get(record[childKey] as string);
    if (referencedFamily && referencedFamily !== record.familyId) {
      throw new Error(`Registro em ${collection} na posição ${index} referencia uma criança de outra família.`);
    }
  };

  for (const [index, transaction] of snapshot.transactions.entries()) {
    assertKnownChildMatchesFamily(transaction as Record<string, unknown>, 'transactions', index);
  }
  for (const [index, mission] of snapshot.missions.entries()) {
    const record = mission as Record<string, unknown>;
    if (record.childId !== 'all') assertKnownChildMatchesFamily(record, 'missions', index);
  }
  for (const [index, completion] of snapshot.completions.entries()) {
    const record = completion as Record<string, unknown>;
    assertKnownChildMatchesFamily(record, 'completions', index);
    if (typeof record.missionId === 'string') {
      const referencedFamily = missionFamilyById.get(record.missionId);
      if (referencedFamily && referencedFamily !== record.familyId) {
        throw new Error(`Conclusão na posição ${index} referencia uma missão de outra família.`);
      }
    }
  }
  for (const [index, reward] of snapshot.rewards.entries()) {
    const record = reward as Record<string, unknown>;
    if (record.authorizedChildId !== 'all') assertKnownChildMatchesFamily(record, 'rewards', index, 'authorizedChildId');
  }
  for (const [index, redemption] of snapshot.redemptions.entries()) {
    const record = redemption as Record<string, unknown>;
    assertKnownChildMatchesFamily(record, 'redemptions', index);
    if (typeof record.rewardId === 'string') {
      const referencedFamily = rewardFamilyById.get(record.rewardId);
      if (referencedFamily && referencedFamily !== record.familyId) {
        throw new Error(`Resgate na posição ${index} referencia uma recompensa de outra família.`);
      }
    }
  }

  for (const [index, reward] of snapshot.rewards.entries()) {
    const record = reward as Record<string, unknown>;
    if (
      typeof record.costStars !== 'number' ||
      !Number.isInteger(record.costStars) ||
      record.costStars < 1 ||
      record.costStars > 1000
    ) {
      throw new Error(`Recompensa inválida na posição ${index}: custo em estrelas fora do intervalo.`);
    }
    if (
      typeof record.redemptionsCount !== 'number' ||
      !Number.isInteger(record.redemptionsCount) ||
      record.redemptionsCount < 0
    ) {
      throw new Error(`Recompensa inválida na posição ${index}: contagem de resgates inválida.`);
    }
    if (record.redemptionLimit !== undefined && record.redemptionLimit !== 0 && (
      typeof record.redemptionLimit !== 'number' ||
      !Number.isInteger(record.redemptionLimit) ||
      record.redemptionLimit < 1 ||
      record.redemptionLimit > 1000 ||
      record.redemptionLimit < record.redemptionsCount
    )) {
      throw new Error(`Recompensa inválida na posição ${index}: limite de resgates inconsistente.`);
    }
  }

  for (const [index, transaction] of snapshot.transactions.entries()) {
    const record = transaction as Record<string, unknown>;
    if (typeof record.amount !== 'number' || !Number.isFinite(record.amount)) {
      throw new Error(`Transação inválida na posição ${index}: valor não numérico.`);
    }
  }

  if (snapshot.processedStripeEventIds.some((id) => typeof id !== 'string' || !id.trim())) {
    throw new Error('O registro de eventos Stripe processados contém um ID inválido.');
  }
  if (new Set(snapshot.processedStripeEventIds).size !== snapshot.processedStripeEventIds.length) {
    throw new Error('O registro de eventos Stripe processados contém IDs duplicados.');
  }
}
