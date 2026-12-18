import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { PlannerState } from '../types/planner';
import { isPlannerStateEmpty } from '../utils/storage';
import { decideCloudSyncAction } from '../utils/syncDecision';
import {
  clearStoredFirebaseConfig,
  firebaseSignIn,
  firebaseSignOut,
  firebaseSignUp,
  getEnvFirebaseConfig,
  getOrCreateDeviceId,
  loadStoredFirebaseConfig,
  pullPlannerFromCloud,
  pushPlannerToCloud,
  saveStoredFirebaseConfig,
  subscribeFirebaseAuth,
  type CloudPlannerDoc,
  type FirebaseWebConfig,
} from '../utils/firebase';

const LAST_CLOUD_SYNC_KEY = 'life_planner_last_cloud_sync_iso';

export type CloudSyncStatus =
  | 'unconfigured'
  | 'signed_out'
  | 'synced'
  | 'syncing'
  | 'conflict'
  | 'error';

export interface CloudConflict {
  cloudDoc: CloudPlannerDoc;
}

interface UseCloudSyncParams {
  state: PlannerState;
  onApplyCloudState: (nextState: PlannerState) => void;
}

export function useCloudSync({ state, onApplyCloudState }: UseCloudSyncParams) {
  const [config, setConfig] = useState<FirebaseWebConfig | null>(() => loadStoredFirebaseConfig());
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    loadStoredFirebaseConfig() ? 'signed_out' : 'unconfigured'
  );
  const [error, setError] = useState<string | null>(null);
  const [sizeWarning, setSizeWarning] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_CLOUD_SYNC_KEY);
    } catch {
      return null;
    }
  });
  const [conflict, setConflict] = useState<CloudConflict | null>(null);

  const stateRef = useRef(state);
  const onApplyRef = useRef(onApplyCloudState);
  const suppressNextPushRef = useRef(false);
  const lastKnownCloudUpdatedAtRef = useRef<string | null>(lastSyncedAt);

  useEffect(() => {
    stateRef.current = state;
    onApplyRef.current = onApplyCloudState;
  }, [state, onApplyCloudState]);

  const recordSyncedTimestamp = useCallback((ts: string) => {
    lastKnownCloudUpdatedAtRef.current = ts;
    try {
      localStorage.setItem(LAST_CLOUD_SYNC_KEY, ts);
    } catch {
      // ignore
    }
    setLastSyncedAt(ts);
  }, []);

  const syncWithCloud = useCallback(
    async (uid: string) => {
      setStatus('syncing');
      setError(null);
      try {
        const cloudDoc = await pullPlannerFromCloud(uid);
        const localDeviceId = getOrCreateDeviceId();
        const decision = decideCloudSyncAction({
          cloudMeta: cloudDoc
            ? { updatedAt: cloudDoc.updatedAt, updatedByDevice: cloudDoc.updatedByDevice }
            : null,
          localDeviceId,
          lastKnownCloudUpdatedAt: lastKnownCloudUpdatedAtRef.current,
          localIsEmpty: isPlannerStateEmpty(stateRef.current),
        });

        if (decision === 'pull_silent' && cloudDoc) {
          suppressNextPushRef.current = true;
          onApplyRef.current(cloudDoc.data);
          recordSyncedTimestamp(cloudDoc.updatedAt);
          setStatus('synced');
          return;
        }

        if (decision === 'conflict' && cloudDoc) {
          setConflict({ cloudDoc });
          setStatus('conflict');
          return;
        }

        const pushRes = await pushPlannerToCloud(uid, stateRef.current, {
          lastKnownCloudUpdatedAt: lastKnownCloudUpdatedAtRef.current,
        });
        if (pushRes.status === 'conflict') {
          setConflict({ cloudDoc: pushRes.cloudDoc });
          setStatus('conflict');
          return;
        }
        setSizeWarning(pushRes.sizeWarning);
        recordSyncedTimestamp(pushRes.updatedAt);
        setStatus('synced');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao sincronizar com o Firebase.');
        setStatus('error');
      }
    },
    [recordSyncedTimestamp]
  );

  // Observa estado de autenticação do Firebase
  useEffect(() => {
    if (!config) return;
    const unsubscribe = subscribeFirebaseAuth((fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setStatus('signed_out');
        setConflict(null);
      } else {
        void syncWithCloud(fbUser.uid);
      }
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [config, syncWithCloud]);

  // Auto-push transacional com debounce (2s) — nunca sobrescreve outro aparelho silenciosamente
  useEffect(() => {
    if (!user || status === 'conflict') return;
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setStatus('syncing');
        const pushRes = await pushPlannerToCloud(user.uid, stateRef.current, {
          lastKnownCloudUpdatedAt: lastKnownCloudUpdatedAtRef.current,
        });
        if (pushRes.status === 'conflict') {
          setConflict({ cloudDoc: pushRes.cloudDoc });
          setStatus('conflict');
          return;
        }
        setSizeWarning(pushRes.sizeWarning);
        recordSyncedTimestamp(pushRes.updatedAt);
        setStatus('synced');
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha ao enviar alterações para a nuvem.');
        setStatus('error');
      }
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [state, user, status, recordSyncedTimestamp]);

  const handleSaveConfig = useCallback((newCfg: FirebaseWebConfig) => {
    saveStoredFirebaseConfig(newCfg);
    setConfig(newCfg);
    setStatus('signed_out');
    setError(null);
  }, []);

  const handleClearConfig = useCallback(async () => {
    await firebaseSignOut();
    clearStoredFirebaseConfig();
    setConfig(getEnvFirebaseConfig());
    setUser(null);
    setConflict(null);
    setStatus(getEnvFirebaseConfig() ? 'signed_out' : 'unconfigured');
  }, []);

  const handleSignIn = useCallback(async (email: string, password: string) => {
    setError(null);
    setStatus('syncing');
    try {
      await firebaseSignIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar.');
      setStatus('signed_out');
    }
  }, []);

  const handleSignUp = useCallback(async (email: string, password: string) => {
    setError(null);
    setStatus('syncing');
    try {
      await firebaseSignUp(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
      setStatus('signed_out');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await firebaseSignOut();
    setUser(null);
    setConflict(null);
    setStatus('signed_out');
  }, []);

  const resolveUseCloud = useCallback(() => {
    if (!conflict) return;
    suppressNextPushRef.current = true;
    onApplyRef.current(conflict.cloudDoc.data);
    recordSyncedTimestamp(conflict.cloudDoc.updatedAt);
    setConflict(null);
    setStatus('synced');
  }, [conflict, recordSyncedTimestamp]);

  const resolveUseLocal = useCallback(async () => {
    if (!user) return;
    setStatus('syncing');
    try {
      const pushRes = await pushPlannerToCloud(user.uid, stateRef.current, { force: true });
      if (pushRes.status === 'pushed') {
        setSizeWarning(pushRes.sizeWarning);
        recordSyncedTimestamp(pushRes.updatedAt);
      }
      setConflict(null);
      setStatus('synced');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar dados locais.');
      setStatus('error');
    }
  }, [user, recordSyncedTimestamp]);

  return {
    isConfigured: Boolean(config),
    isEnvConfigured: Boolean(getEnvFirebaseConfig()),
    projectId: config?.projectId,
    user,
    status,
    error,
    sizeWarning,
    lastSyncedAt,
    conflict,
    saveConfig: handleSaveConfig,
    clearConfig: handleClearConfig,
    signIn: handleSignIn,
    signUp: handleSignUp,
    signOut: handleSignOut,
    syncNow: () => (user ? syncWithCloud(user.uid) : Promise.resolve()),
    resolveUseCloud,
    resolveUseLocal,
  };
}
