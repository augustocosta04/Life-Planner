import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  GmailMessageSummary,
  GoogleCalendarEvent,
  GoogleIntegrationConfig,
  LocaleCode,
} from '../types/planner';
import {
  clearGoogleCache,
  clearGoogleToken,
  fetchGoogleUserEmail,
  fetchImportantGmailMessages,
  fetchUpcomingCalendarEvents,
  GoogleAuthError,
  loadGoogleCache,
  loadValidGoogleToken,
  requestGoogleAccessToken,
  revokeGoogleAccessToken,
  saveGoogleCache,
  saveGoogleToken,
  waitForGoogleGsi,
} from '../utils/googleApi';

interface UseGoogleSyncParams {
  googleConfig: GoogleIntegrationConfig;
  locale: LocaleCode;
  onUpdateGoogleConfig: (updater: (prev: GoogleIntegrationConfig) => GoogleIntegrationConfig) => void;
}

export function useGoogleSync({
  googleConfig,
  locale,
  onUpdateGoogleConfig,
}: UseGoogleSyncParams) {
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEvent[]>(
    () => loadGoogleCache().events
  );
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>(
    () => loadGoogleCache().messages
  );
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleNeedsReconnect, setGoogleNeedsReconnect] = useState(false);

  const googleSyncInFlightRef = useRef(false);
  const lastGoogleSyncMsRef = useRef(0);
  const clientIdRef = useRef(googleConfig.clientId);
  const userEmailRef = useRef(googleConfig.userEmail);
  const localeRef = useRef(locale);
  const updateConfigRef = useRef(onUpdateGoogleConfig);

  useEffect(() => {
    clientIdRef.current = googleConfig.clientId;
    userEmailRef.current = googleConfig.userEmail;
    localeRef.current = locale;
    updateConfigRef.current = onUpdateGoogleConfig;
  }, [googleConfig.clientId, googleConfig.userEmail, locale, onUpdateGoogleConfig]);

  const handleSyncGoogle = useCallback(
    async (
      overrideClientId?: string,
      options?: { silent?: boolean; forceRefreshToken?: boolean }
    ) => {
      if (googleSyncInFlightRef.current) return;

      const activeClientId = (overrideClientId ?? clientIdRef.current).trim();
      if (!activeClientId) {
        if (!options?.silent) {
          setGoogleError('Configure seu Google OAuth Client ID nas Configurações primeiro.');
        }
        return;
      }

      if (overrideClientId && activeClientId !== clientIdRef.current) {
        updateConfigRef.current((prev) => ({ ...prev, clientId: activeClientId }));
      }

      googleSyncInFlightRef.current = true;
      setGoogleLoading(true);
      if (!options?.silent) {
        setGoogleError(null);
      }

      const fetchAllWithToken = async (token: string) => {
        const [email, events, messages] = await Promise.all([
          fetchGoogleUserEmail(token),
          fetchUpcomingCalendarEvents(token, 10),
          fetchImportantGmailMessages(token, 8),
        ]);
        setCalendarEvents(events);
        setGmailMessages(messages);
        saveGoogleCache(events, messages);
        setGoogleNeedsReconnect(false);
        setGoogleError(null);
        lastGoogleSyncMsRef.current = Date.now();
        updateConfigRef.current((prev) => ({
          ...prev,
          clientId: activeClientId,
          autoSync: true,
          userEmail: email || prev.userEmail,
          lastSyncedAt: new Date().toLocaleTimeString(localeRef.current, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        }));
      };

      try {
        if (!options?.forceRefreshToken) {
          const cachedToken = loadValidGoogleToken();
          if (cachedToken) {
            try {
              await fetchAllWithToken(cachedToken);
              return;
            } catch (err) {
              if (err instanceof GoogleAuthError && err.code === 'auth_expired') {
                clearGoogleToken();
              } else {
                throw err;
              }
            }
          }
        }

        const gsiReady = await waitForGoogleGsi();
        if (!gsiReady) {
          throw new GoogleAuthError(
            'Script do Google Identity Services não carregou. Verifique sua conexão com a internet e recarregue a página.',
            'gis_unavailable'
          );
        }

        const { accessToken, expiresIn } = await requestGoogleAccessToken(activeClientId, {
          hint: userEmailRef.current,
          prompt: '',
        });
        saveGoogleToken(accessToken, expiresIn);
        await fetchAllWithToken(accessToken);
      } catch (err) {
        if (
          options?.silent &&
          err instanceof GoogleAuthError &&
          (err.code === 'popup_blocked' ||
            err.code === 'popup_closed' ||
            err.code === 'gis_unavailable')
        ) {
          setGoogleNeedsReconnect(true);
        } else {
          setGoogleError(err instanceof Error ? err.message : 'Erro ao conectar com o Google.');
        }
      } finally {
        googleSyncInFlightRef.current = false;
        setGoogleLoading(false);
      }
    },
    []
  );

  const handleDisconnectGoogle = useCallback(() => {
    const token = loadValidGoogleToken();
    if (token) {
      void revokeGoogleAccessToken(token);
    }
    clearGoogleToken();
    clearGoogleCache();
    setCalendarEvents([]);
    setGmailMessages([]);
    setGoogleError(null);
    setGoogleNeedsReconnect(false);
    updateConfigRef.current((prev) => ({
      clientId: prev.clientId,
      autoSync: false,
    }));
  }, []);

  const isGoogleAutoSyncActive =
    Boolean(googleConfig.clientId.trim()) &&
    googleConfig.autoSync !== false &&
    Boolean(googleConfig.autoSync || googleConfig.userEmail || loadValidGoogleToken());

  // Sincroniza automaticamente ao abrir o app (deferido para evitar cascading render no mount)
  useEffect(() => {
    if (!isGoogleAutoSyncActive) return;
    const timer = window.setTimeout(() => {
      void handleSyncGoogle(undefined, { silent: true });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [isGoogleAutoSyncActive, handleSyncGoogle]);

  // Mantém atualizado em segundo plano a cada 5 min e ao voltar para a janela
  useEffect(() => {
    if (!isGoogleAutoSyncActive || googleNeedsReconnect) return;

    const refreshIfNeeded = () => {
      if (Date.now() - lastGoogleSyncMsRef.current < 60_000) return;
      if (loadValidGoogleToken()) {
        void handleSyncGoogle(undefined, { silent: true });
      } else {
        setGoogleNeedsReconnect(true);
      }
    };

    const intervalId = window.setInterval(refreshIfNeeded, 5 * 60 * 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshIfNeeded();
      }
    };

    window.addEventListener('focus', refreshIfNeeded);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshIfNeeded);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isGoogleAutoSyncActive, googleNeedsReconnect, handleSyncGoogle]);

  return {
    calendarEvents,
    gmailMessages,
    googleLoading,
    googleError,
    googleNeedsReconnect,
    isGoogleAutoSyncActive,
    handleSyncGoogle,
    handleDisconnectGoogle,
  };
}
