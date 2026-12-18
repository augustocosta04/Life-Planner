import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, runTransaction, type Firestore } from 'firebase/firestore';
import { CURRENT_SCHEMA_VERSION, type PlannerState } from '../types/planner';
import { validateAndMigratePlannerPayload } from './validation';
import { shouldBlockPushAsConflict, stripUndefinedDeep } from './syncDecision';

const FIREBASE_CONFIG_KEY = 'life_planner_firebase_config_v1';
const DEVICE_ID_KEY = 'life_planner_device_id_v1';
const FIRESTORE_WARN_BYTES = 800 * 1024; // 800 KB (limite Firestore = 1 MiB)

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface CloudPlannerDoc {
  schemaVersion: number;
  updatedAt: string;
  updatedByDevice: string;
  data: PlannerState;
}

export type PushCloudResult =
  | {
      status: 'pushed';
      updatedAt: string;
      sizeBytes: number;
      sizeWarning: string | null;
    }
  | {
      status: 'conflict';
      cloudDoc: CloudPlannerDoc;
    };

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev-ephemeral-${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;

  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || undefined,
    messagingSenderId:
      (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || undefined,
    appId,
  };
}

export function loadStoredFirebaseConfig(): FirebaseWebConfig | null {
  const envCfg = getEnvFirebaseConfig();
  if (envCfg) return envCfg;
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
    if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId || !parsed.appId) {
      return null;
    }
    return {
      apiKey: parsed.apiKey,
      authDomain: parsed.authDomain,
      projectId: parsed.projectId,
      storageBucket: parsed.storageBucket,
      messagingSenderId: parsed.messagingSenderId,
      appId: parsed.appId,
    };
  } catch {
    return null;
  }
}

export function saveStoredFirebaseConfig(cfg: FirebaseWebConfig): void {
  localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(cfg));
}

export function clearStoredFirebaseConfig(): void {
  localStorage.removeItem(FIREBASE_CONFIG_KEY);
}

/**
 * Extrai cada campo do bloco `firebaseConfig` de forma segura (aceita JSON ou JS do Firebase Console),
 * sem quebrar com URLs (`https://...`) ou dois-pontos dentro dos valores.
 */
export function parseFirebaseConfigInput(rawText: string): FirebaseWebConfig | null {
  // 1. Tenta JSON válido direto primeiro
  try {
    const parsed = JSON.parse(rawText) as Partial<FirebaseWebConfig>;
    if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
      return {
        apiKey: String(parsed.apiKey).trim(),
        authDomain: String(parsed.authDomain).trim(),
        projectId: String(parsed.projectId).trim(),
        storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : undefined,
        messagingSenderId: parsed.messagingSenderId
          ? String(parsed.messagingSenderId).trim()
          : undefined,
        appId: String(parsed.appId).trim(),
      };
    }
  } catch {
    // Segue para extração campo a campo do bloco JS
  }

  const extractField = (key: string): string | undefined => {
    const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = rawText.match(re);
    return match?.[1]?.trim();
  };

  const apiKey = extractField('apiKey');
  const authDomain = extractField('authDomain');
  const projectId = extractField('projectId');
  const appId = extractField('appId');

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId,
  };
}

export function getFirebaseServices(): { auth: Auth; db: Firestore } | null {
  const cfg = loadStoredFirebaseConfig();
  if (!cfg) return null;

  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = getFirestore(cachedApp);
  }
  return { auth: cachedAuth, db: cachedDb };
}

export function subscribeFirebaseAuth(
  callback: (user: User | null) => void
): (() => void) | null {
  const services = getFirebaseServices();
  if (!services) return null;
  return onAuthStateChanged(services.auth, callback);
}

export async function firebaseSignIn(email: string, password: string): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase não configurado. Cole a configuração do Firebase primeiro.');
  }
  const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
  return cred.user;
}

export async function firebaseSignUp(email: string, password: string): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase não configurado. Cole a configuração do Firebase primeiro.');
  }
  const cred = await createUserWithEmailAndPassword(services.auth, email.trim(), password);
  return cred.user;
}

export async function firebaseSignOut(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

function parseCloudSnapshotData(raw: Record<string, unknown>): CloudPlannerDoc {
  const validation = validateAndMigratePlannerPayload(raw);
  if (!validation.valid || !validation.state) {
    throw new Error('Dados da nuvem possuem formato inválido.');
  }
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    updatedByDevice: typeof raw.updatedByDevice === 'string' ? raw.updatedByDevice : 'unknown',
    data: validation.state,
  };
}

export async function pullPlannerFromCloud(uid: string): Promise<CloudPlannerDoc | null> {
  const services = getFirebaseServices();
  if (!services) return null;
  const ref = doc(services.db, 'planners', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  return parseCloudSnapshotData(snap.data() as Record<string, unknown>);
}

/**
 * Grava o estado na nuvem de forma atômica usando `runTransaction`:
 * se outro dispositivo atualizou o documento desde `lastKnownCloudUpdatedAt` e `force` for falso,
 * aborta a escrita e retorna `{ status: 'conflict', cloudDoc }` em vez de sobrescrever.
 */
export async function pushPlannerToCloud(
  uid: string,
  state: PlannerState,
  options?: { lastKnownCloudUpdatedAt?: string | null; force?: boolean }
): Promise<PushCloudResult> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase não configurado.');
  }

  const localDeviceId = getOrCreateDeviceId();
  const updatedAt = new Date().toISOString();
  const cleanData = stripUndefinedDeep(state);
  const payload: CloudPlannerDoc = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt,
    updatedByDevice: localDeviceId,
    data: cleanData,
  };

  const sizeBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  const sizeWarning =
    sizeBytes >= FIRESTORE_WARN_BYTES
      ? `Seus dados estão com ${Math.round(sizeBytes / 1024)} KB (próximo do limite de 1 MB por documento do Firestore). Exporte um backup em JSON.`
      : null;

  const ref = doc(services.db, 'planners', uid);

  return runTransaction(services.db, async (tx) => {
    const snap = await tx.get(ref);
    if (!options?.force && snap.exists()) {
      const raw = snap.data() as Record<string, unknown>;
      const existingMeta = {
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
        updatedByDevice: typeof raw.updatedByDevice === 'string' ? raw.updatedByDevice : 'unknown',
      };
      const blocked = shouldBlockPushAsConflict({
        existingMeta,
        localDeviceId,
        lastKnownCloudUpdatedAt: options?.lastKnownCloudUpdatedAt ?? null,
      });
      if (blocked) {
        return {
          status: 'conflict' as const,
          cloudDoc: parseCloudSnapshotData(raw),
        };
      }
    }

    tx.set(ref, payload);
    return {
      status: 'pushed' as const,
      updatedAt,
      sizeBytes,
      sizeWarning,
    };
  });
}
