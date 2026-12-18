import type { GmailMessageSummary, GoogleCalendarEvent } from '../types/planner';

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

const GOOGLE_TOKEN_STORAGE_KEY = 'life_planner_2027_google_token_v1';
const GOOGLE_CACHE_STORAGE_KEY = 'life_planner_2027_google_cache_v1';

interface StoredGoogleToken {
  accessToken: string;
  expiresAt: number; // epoch ms
}

interface StoredGoogleCache {
  events: GoogleCalendarEvent[];
  messages: GmailMessageSummary[];
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  error?: string;
}

export class GoogleAuthError extends Error {
  code: 'auth_expired' | 'popup_blocked' | 'popup_closed' | 'gis_unavailable' | 'other';

  constructor(
    message: string,
    code: 'auth_expired' | 'popup_blocked' | 'popup_closed' | 'gis_unavailable' | 'other' = 'other'
  ) {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
  }
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (resp: TokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
          };
          revoke: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

export function saveGoogleToken(accessToken: string, expiresInSeconds: number): void {
  try {
    // Subtrai 60s de margem de segurança para evitar usar um token prestes a expirar
    const safeTtlMs = Math.max(30, expiresInSeconds - 60) * 1000;
    const payload: StoredGoogleToken = {
      accessToken,
      expiresAt: Date.now() + safeTtlMs,
    };
    // Salva em localStorage + sessionStorage para sobreviver a recarregamentos no PWA mobile
    const serialized = JSON.stringify(payload);
    localStorage.setItem(GOOGLE_TOKEN_STORAGE_KEY, serialized);
    sessionStorage.setItem(GOOGLE_TOKEN_STORAGE_KEY, serialized);
  } catch (err) {
    console.error('Erro ao salvar token Google:', err);
  }
}

export function loadValidGoogleToken(): string | null {
  try {
    const raw =
      sessionStorage.getItem(GOOGLE_TOKEN_STORAGE_KEY) ||
      localStorage.getItem(GOOGLE_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredGoogleToken>;
    if (!parsed.accessToken || !parsed.expiresAt) return null;
    if (Date.now() >= parsed.expiresAt) return null;
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export function clearGoogleToken(): void {
  try {
    sessionStorage.removeItem(GOOGLE_TOKEN_STORAGE_KEY);
    localStorage.removeItem(GOOGLE_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function saveGoogleCache(
  events: GoogleCalendarEvent[],
  messages: GmailMessageSummary[]
): void {
  try {
    const payload: StoredGoogleCache = { events, messages };
    localStorage.setItem(GOOGLE_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Erro ao salvar cache Google:', err);
  }
}

export function loadGoogleCache(): StoredGoogleCache {
  try {
    const raw = localStorage.getItem(GOOGLE_CACHE_STORAGE_KEY);
    if (!raw) return { events: [], messages: [] };
    const parsed = JSON.parse(raw) as Partial<StoredGoogleCache>;
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { events: [], messages: [] };
  }
}

export function clearGoogleCache(): void {
  try {
    localStorage.removeItem(GOOGLE_CACHE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function waitForGoogleGsi(timeoutMs = 8000): Promise<boolean> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(true);

  return new Promise((resolve) => {
    const started = Date.now();
    const interval = window.setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        window.clearInterval(interval);
        resolve(true);
      } else if (Date.now() - started >= timeoutMs) {
        window.clearInterval(interval);
        resolve(false);
      }
    }, 150);
  });
}

export function requestGoogleAccessToken(
  clientId: string,
  options?: { hint?: string; prompt?: string }
): Promise<{ accessToken: string; expiresIn: number }> {
  return new Promise((resolve, reject) => {
    if (!clientId.trim()) {
      reject(
        new GoogleAuthError('Configure seu Google OAuth Client ID nas Configurações primeiro.')
      );
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      reject(
        new GoogleAuthError(
          'Script do Google Identity Services não carregou. Verifique sua conexão com a internet e recarregue a página.',
          'gis_unavailable'
        )
      );
      return;
    }

    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: GOOGLE_SCOPES,
      hint: options?.hint,
      callback: (response: TokenResponse) => {
        if (response.error || !response.access_token) {
          reject(
            new GoogleAuthError(response.error || 'Falha ao autenticar com o Google.')
          );
          return;
        }
        resolve({
          accessToken: response.access_token,
          expiresIn: Number(response.expires_in) || 3600,
        });
      },
      error_callback: (err) => {
        if (err.type === 'popup_closed') {
          reject(
            new GoogleAuthError(
              'Janela de login do Google foi fechada antes de concluir.',
              'popup_closed'
            )
          );
          return;
        }
        if (err.type === 'popup_failed_to_open') {
          reject(
            new GoogleAuthError(
              'O navegador bloqueou o pop-up do Google. Permita pop-ups para localhost:5173.',
              'popup_blocked'
            )
          );
          return;
        }
        reject(new GoogleAuthError(err.message || `Erro OAuth (${err.type})`));
      },
    });

    client.requestAccessToken({
      prompt: options?.prompt ?? '',
      hint: options?.hint,
    });
  });
}

export function revokeGoogleAccessToken(accessToken: string): Promise<void> {
  return new Promise((resolve) => {
    if (!accessToken || !window.google?.accounts?.oauth2?.revoke) {
      resolve();
      return;
    }
    try {
      window.google.accounts.oauth2.revoke(accessToken, () => resolve());
    } catch {
      resolve();
    }
  });
}

export async function fetchGoogleUserEmail(accessToken: string): Promise<string | undefined> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    throw new GoogleAuthError('Sessão do Google expirada.', 'auth_expired');
  }
  if (!res.ok) return undefined;
  const data = (await res.json()) as { email?: string };
  return data.email;
}

export async function fetchUpcomingCalendarEvents(
  accessToken: string,
  maxResults = 10
): Promise<GoogleCalendarEvent[]> {
  const now = new Date();
  const timeMin = now.toISOString();
  const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax: in14Days,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(maxResults),
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (res.status === 401) {
    throw new GoogleAuthError('Sessão do Google expirada.', 'auth_expired');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro ao buscar Google Calendar (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
      htmlLink?: string;
      hangoutLink?: string;
      location?: string;
    }>;
  };

  return (data.items || []).map((item) => ({
    id: item.id,
    summary: item.summary || '(Sem título)',
    start: item.start?.dateTime || item.start?.date || '',
    end: item.end?.dateTime || item.end?.date || '',
    htmlLink: item.htmlLink,
    hangoutLink: item.hangoutLink,
    location: item.location,
  }));
}

export async function fetchImportantGmailMessages(
  accessToken: string,
  maxResults = 8
): Promise<GmailMessageSummary[]> {
  // Busca e-mails importantes ou da caixa principal (não spam/lixo)
  const listParams = new URLSearchParams({
    q: 'in:inbox (is:important OR is:starred OR category:primary)',
    maxResults: String(maxResults),
  });

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (listRes.status === 401) {
    throw new GoogleAuthError('Sessão do Google expirada.', 'auth_expired');
  }

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Erro ao buscar Gmail (${listRes.status}): ${errText}`);
  }

  const listData = (await listRes.json()) as { messages?: Array<{ id: string }> };
  const messageIds = listData.messages || [];
  if (messageIds.length === 0) return [];

  const details = await Promise.all(
    messageIds.map(async ({ id }) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!msgRes.ok) return null;
      const msgData = (await msgRes.json()) as {
        id: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const headers = msgData.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      return {
        id: msgData.id,
        subject: getHeader('Subject') || '(Sem assunto)',
        from: getHeader('From') || 'Desconhecido',
        date: getHeader('Date') || '',
        snippet: msgData.snippet || '',
        isUnread: (msgData.labelIds || []).includes('UNREAD'),
      } satisfies GmailMessageSummary;
    })
  );

  return details.filter((m): m is GmailMessageSummary => m !== null);
}
