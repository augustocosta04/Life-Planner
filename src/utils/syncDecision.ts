export interface CloudDocMeta {
  updatedAt: string;
  updatedByDevice: string;
}

export type SyncDecision = 'push' | 'pull_silent' | 'conflict';

/**
 * Decide a ação de sincronização ao conectar ou clicar em "Sincronizar Agora".
 * Função pura para facilitar testes unitários.
 */
export function decideCloudSyncAction(params: {
  cloudMeta: CloudDocMeta | null;
  localDeviceId: string;
  lastKnownCloudUpdatedAt: string | null;
  localIsEmpty: boolean;
}): SyncDecision {
  const { cloudMeta, localDeviceId, lastKnownCloudUpdatedAt, localIsEmpty } = params;

  if (!cloudMeta) {
    return 'push';
  }

  const cloudIsNewerFromOtherDevice =
    cloudMeta.updatedByDevice !== localDeviceId &&
    (!lastKnownCloudUpdatedAt || cloudMeta.updatedAt > lastKnownCloudUpdatedAt);

  if (cloudIsNewerFromOtherDevice) {
    return localIsEmpty ? 'pull_silent' : 'conflict';
  }

  return 'push';
}

/**
 * Verifica dentro da transação de escrita (auto-push) se a nuvem foi alterada
 * por outro aparelho desde a última sincronização conhecida.
 */
export function shouldBlockPushAsConflict(params: {
  existingMeta: CloudDocMeta | null;
  localDeviceId: string;
  lastKnownCloudUpdatedAt: string | null;
}): boolean {
  const { existingMeta, localDeviceId, lastKnownCloudUpdatedAt } = params;
  if (!existingMeta) return false;
  if (existingMeta.updatedByDevice === localDeviceId) return false;
  return !lastKnownCloudUpdatedAt || existingMeta.updatedAt > lastKnownCloudUpdatedAt;
}

/**
 * Remove propriedades `undefined` recursivamente (Firestore não aceita `undefined`)
 * sem precisar serializar/desserializar via JSON.parse(JSON.stringify(...)).
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
