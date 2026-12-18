import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlannerState } from '../types/planner';
import {
  localStoragePlannerRepository,
  type LoadResult,
} from '../utils/storage';
import { getTodayISO } from '../utils/dates2027';

const SAVE_DEBOUNCE_MS = 400;

export function usePlannerState() {
  const [initialLoad] = useState<LoadResult>(() => localStoragePlannerRepository.load());
  const [state, setState] = useState<PlannerState>(initialLoad.state);
  const [storageError, setStorageError] = useState<string | null>(initialLoad.error ?? null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [preSyncSnapshotInfo, setPreSyncSnapshotInfo] = useState<{ savedAt: string } | null>(() => {
    const snap = localStoragePlannerRepository.loadPreImportSnapshot();
    return snap ? { savedAt: snap.savedAt } : null;
  });

  const latestStateRef = useRef(state);
  const isDirtyRef = useRef(false);
  const isFirstRenderRef = useRef(true);
  const lastObservedTodayRef = useRef(getTodayISO());

  const flushSave = useCallback((targetState: PlannerState) => {
    const res = localStoragePlannerRepository.save(targetState);
    isDirtyRef.current = false;
    if (!res.ok) {
      setStorageError(res.error ?? 'Erro ao salvar dados localmente.');
    } else {
      setStorageError(null);
      setLastSavedAt(
        new Date().toLocaleTimeString(targetState.preferences.locale, {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }
  }, []);

  // Debounce real de 400ms para evitar gravar no localStorage a cada tecla digitada
  useEffect(() => {
    latestStateRef.current = state;
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    isDirtyRef.current = true;
    const timer = window.setTimeout(() => {
      flushSave(latestStateRef.current);
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state, flushSave]);

  // Flush imediato ao fechar a aba ou mudar de app (evita perda na janela do debounce)
  useEffect(() => {
    const handleFlushIfDirty = () => {
      if (isDirtyRef.current) {
        localStoragePlannerRepository.save(latestStateRef.current);
        isDirtyRef.current = false;
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleFlushIfDirty();
      }
    };
    window.addEventListener('pagehide', handleFlushIfDirty);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handleFlushIfDirty);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Atualiza automaticamente para o novo "hoje" na virada da meia-noite (se o usuário estiver em "hoje")
  useEffect(() => {
    const syncTodayIfRolledOver = () => {
      const nowToday = getTodayISO();
      if (nowToday !== lastObservedTodayRef.current) {
        const previousToday = lastObservedTodayRef.current;
        lastObservedTodayRef.current = nowToday;
        setState((prev) =>
          prev.selectedDate === previousToday ? { ...prev, selectedDate: nowToday } : prev
        );
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncTodayIfRolledOver();
      }
    };

    const intervalId = window.setInterval(syncTodayIfRolledOver, 60_000);
    window.addEventListener('focus', syncTodayIfRolledOver);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncTodayIfRolledOver);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const replaceStateWithBackup = useCallback(
    (nextState: PlannerState) => {
      localStoragePlannerRepository.savePreImportSnapshot(latestStateRef.current);
      setPreSyncSnapshotInfo({ savedAt: new Date().toISOString() });
      const preservedDate =
        latestStateRef.current.selectedDate === lastObservedTodayRef.current
          ? getTodayISO()
          : latestStateRef.current.selectedDate;
      setState({ ...nextState, selectedDate: preservedDate });
    },
    []
  );

  const restorePreSyncSnapshot = useCallback((): boolean => {
    const snap = localStoragePlannerRepository.loadPreImportSnapshot();
    if (!snap) return false;
    setState(snap.state);
    return true;
  }, []);

  return {
    state,
    setState,
    storageError,
    dismissStorageError: () => setStorageError(null),
    lastSavedAt,
    preSyncSnapshotInfo,
    replaceStateWithBackup,
    restorePreSyncSnapshot,
  };
}
