import {
  CURRENT_SCHEMA_VERSION,
  type CurrencyCode,
  type LocaleCode,
  type PersistedPlannerEnvelope,
  type PlannerState,
} from '../types/planner';
import { getTodayISO, getYearFromISO } from './dates2027';
import {
  createDefaultHealthGoals,
  validateAndMigratePlannerPayload,
  type ValidationResult,
} from './validation';

const LEGACY_V1_KEY = 'life_planner_2027_v1';
const LEGACY_V1_BACKUP_KEY = 'life_planner_2027_v1_pre_migration_backup';
const STORAGE_V2_KEY = 'life_planner_state_v2';
const PRE_IMPORT_BACKUP_KEY = 'life_planner_pre_import_backup';
const APP_VERSION = '2.0.0';

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export interface LoadResult {
  state: PlannerState;
  error?: string;
  migratedFromV1?: boolean;
}

export interface PlannerRepository {
  load: () => LoadResult;
  save: (state: PlannerState) => SaveResult;
  savePreImportSnapshot: (state: PlannerState) => void;
  loadPreImportSnapshot: () => { state: PlannerState; savedAt: string } | null;
}

export function isPlannerStateEmpty(state: PlannerState): boolean {
  const hasFinanceConfig =
    state.financeConfig.monthlyBudget > 0 ||
    state.financeConfig.savingsGoal > 0 ||
    state.financeConfig.currentSaved > 0;

  return (
    state.tasks.length === 0 &&
    Object.values(state.weeklyNotes).every((n) => !n.trim()) &&
    state.habits.length === 0 &&
    state.goals.length === 0 &&
    Object.keys(state.monthlyReviews).length === 0 &&
    state.transactions.length === 0 &&
    state.recurringFinance.length === 0 &&
    !hasFinanceConfig &&
    Object.keys(state.healthLogs).length === 0 &&
    state.projects.length === 0 &&
    state.readings.length === 0 &&
    state.studyCourses.length === 0 &&
    state.wishlist.length === 0 &&
    state.mediaItems.length === 0 &&
    Object.keys(state.wheelScores).length === 0 &&
    state.importantDates.length === 0
  );
}

export function createEmptyState(options?: {
  currency?: CurrencyCode;
  locale?: LocaleCode;
  yearTheme?: string;
  onboardingCompleted?: boolean;
}): PlannerState {
  const today = getTodayISO();
  return {
    theme: 'light',
    yearTheme: options?.yearTheme?.trim() || 'Constância, Clareza e Evolução',
    selectedDate: today,
    preferences: {
      currency: options?.currency ?? 'EUR',
      locale: options?.locale ?? 'pt-PT',
      weekStartsOn: 1,
      onboardingCompleted: options?.onboardingCompleted ?? false,
      isDemoMode: false,
      designStyle: 'binder',
    },
    tasks: [],
    weeklyNotes: {},
    habits: [],
    goals: [],
    monthlyReviews: {},
    transactions: [],
    recurringFinance: [],
    financeConfig: {
      monthlyBudget: 0,
      savingsGoal: 0,
      currentSaved: 0,
    },
    healthLogs: {},
    healthGoals: createDefaultHealthGoals(),
    projects: [],
    readings: [],
    studyCourses: [],
    wishlist: [],
    mediaItems: [],
    wheelScores: {},
    importantDates: [],
    googleConfig: {
      clientId: (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '',
    },
  };
}

export function createDemoState(options?: {
  currency?: CurrencyCode;
  locale?: LocaleCode;
  yearTheme?: string;
}): PlannerState {
  const today = getTodayISO();
  const year = getYearFromISO(today);
  const base = createEmptyState({
    ...options,
    onboardingCompleted: true,
  });

  return {
    ...base,
    preferences: {
      ...base.preferences,
      onboardingCompleted: true,
      isDemoMode: true,
    },
    tasks: [
      {
        id: 'demo-t-1',
        title: 'Definir Top 3 prioridades da semana',
        date: today,
        priority: 'high',
        isTop3: true,
        done: false,
        category: 'Planejamento',
      },
      {
        id: 'demo-t-2',
        title: 'Revisar orçamento mensal',
        date: today,
        priority: 'medium',
        isTop3: true,
        done: false,
        category: 'Finanças',
      },
      {
        id: 'demo-t-3',
        title: 'Treino ou caminhada de 40 minutos',
        date: today,
        priority: 'medium',
        isTop3: true,
        done: false,
        category: 'Saúde',
      },
      {
        id: 'demo-t-4',
        title: 'Explorar integrações nas Configurações',
        date: 'inbox',
        priority: 'low',
        done: false,
        category: 'Setup',
      },
    ],
    habits: [
      {
        id: 'demo-hab-1',
        name: 'Beber 2,5L de água',
        period: 'morning',
        targetPerWeek: 7,
        color: '#0ea5e9',
        logs: {},
      },
      {
        id: 'demo-hab-2',
        name: 'Exercício físico (30+ min)',
        period: 'afternoon',
        targetPerWeek: 4,
        color: '#10b981',
        logs: {},
      },
      {
        id: 'demo-hab-3',
        name: 'Leitura (20 min antes de dormir)',
        period: 'night',
        targetPerWeek: 5,
        color: '#8b5cf6',
        logs: {},
      },
    ],
    goals: [
      {
        id: 'demo-g-1',
        title: 'Consolidar reserva de emergência',
        area: 'Finanças',
        year,
        targetDate: `${year}-06-30`,
        progress: 20,
        keyResult: 'Poupar 500 €/mês',
        done: false,
      },
      {
        id: 'demo-g-2',
        title: 'Manter rotina de 4 treinos por semana',
        area: 'Saúde',
        year,
        progress: 15,
        keyResult: 'Constância semanal ao longo do ano',
        done: false,
      },
    ],
    transactions: [
      {
        id: 'demo-fin-1',
        date: today,
        description: 'Receita Exemplo',
        amount: 2200,
        type: 'income',
        category: 'Salário',
      },
      {
        id: 'demo-fin-2',
        date: today,
        description: 'Renda / Moradia (Exemplo)',
        amount: 850,
        type: 'expense',
        category: 'Moradia',
      },
      {
        id: 'demo-fin-3',
        date: today,
        description: 'Supermercado (Exemplo)',
        amount: 240,
        type: 'expense',
        category: 'Alimentação',
      },
    ],
    financeConfig: {
      monthlyBudget: 1600,
      savingsGoal: 6000,
      currentSaved: 1200,
    },
    projects: [
      {
        id: 'demo-proj-1',
        title: 'Organização Pessoal & Finanças',
        area: 'Pessoal',
        status: 'active',
        nextStep: 'Categorizar despesas fixas do mês',
        progress: 35,
      },
    ],
    readings: [
      {
        id: 'demo-read-1',
        title: 'Hábitos Atômicos',
        authorOrSource: 'James Clear',
        kind: 'Livro',
        status: 'reading',
        progress: 30,
      },
    ],
  };
}

export function createInitialState(): PlannerState {
  return createEmptyState();
}

function wrapEnvelope(state: PlannerState): PersistedPlannerEnvelope {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: new Date().toISOString(),
    data: state,
  };
}

export const localStoragePlannerRepository: PlannerRepository = {
  load(): LoadResult {
    try {
      // 1. Tenta carregar v2 primeiro
      const rawV2 = localStorage.getItem(STORAGE_V2_KEY);
      if (rawV2) {
        const parsed = JSON.parse(rawV2) as unknown;
        const result = validateAndMigratePlannerPayload(parsed);
        if (result.valid && result.state) {
          return { state: { ...result.state, selectedDate: getTodayISO() } };
        }
        return {
          state: createEmptyState({ onboardingCompleted: true }),
          error:
            'Os dados salvos localmente estavam corrompidos. Foi iniciado um estado limpo (você pode restaurar um backup em Configurações).',
        };
      }

      // 2. Se não existe v2, verifica se existe v1 legado e migra com backup pré-migração
      const rawV1 = localStorage.getItem(LEGACY_V1_KEY);
      if (rawV1) {
        try {
          if (!localStorage.getItem(LEGACY_V1_BACKUP_KEY)) {
            localStorage.setItem(LEGACY_V1_BACKUP_KEY, rawV1);
          }
        } catch {
          // Segue a migração mesmo se não houver espaço para cópia extra
        }

        const parsedV1 = JSON.parse(rawV1) as unknown;
        const migrated = validateAndMigratePlannerPayload(parsedV1);
        if (migrated.valid && migrated.state) {
          // Atualiza selectedDate para hoje se estava preso em 2027-01-04 padrão antigo
          const finalState: PlannerState = {
            ...migrated.state,
            selectedDate: getTodayISO(),
            preferences: {
              ...migrated.state.preferences,
              onboardingCompleted: true,
            },
          };
          localStorage.setItem(STORAGE_V2_KEY, JSON.stringify(wrapEnvelope(finalState)));
          return { state: finalState, migratedFromV1: true };
        }
      }

      // 3. Instalação nova: começa limpo com onboarding
      return { state: createEmptyState({ onboardingCompleted: false }) };
    } catch (err) {
      return {
        state: createEmptyState({ onboardingCompleted: false }),
        error:
          err instanceof Error
            ? `Não foi possível ler os dados do navegador: ${err.message}`
            : 'Não foi possível ler os dados salvos localmente.',
      };
    }
  },

  save(state: PlannerState): SaveResult {
    try {
      localStorage.setItem(STORAGE_V2_KEY, JSON.stringify(wrapEnvelope(state)));
      return { ok: true };
    } catch (err) {
      const isQuota =
        err instanceof DOMException &&
        (err.name === 'QuotaExceededError' || err.code === 22);
      return {
        ok: false,
        error: isQuota
          ? 'Armazenamento local do navegador cheio! Exporte um backup em JSON imediatamente em Config & Google.'
          : 'Erro ao salvar alterações no navegador. Exporte um backup em JSON para não perder seus dados.',
      };
    }
  },

  savePreImportSnapshot(state: PlannerState): void {
    try {
      localStorage.setItem(PRE_IMPORT_BACKUP_KEY, JSON.stringify(wrapEnvelope(state)));
    } catch {
      // ignore if full
    }
  },

  loadPreImportSnapshot(): { state: PlannerState; savedAt: string } | null {
    try {
      const raw = localStorage.getItem(PRE_IMPORT_BACKUP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { updatedAt?: string };
      const validation = validateAndMigratePlannerPayload(parsed);
      if (!validation.valid || !validation.state) return null;
      return {
        state: validation.state,
        savedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    } catch {
      return null;
    }
  },
};

export function loadPlannerState(): LoadResult {
  return localStoragePlannerRepository.load();
}

export function savePlannerState(state: PlannerState): SaveResult {
  return localStoragePlannerRepository.save(state);
}

export function parseAndValidateBackupJson(jsonText: string): ValidationResult {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    return validateAndMigratePlannerPayload(parsed);
  } catch {
    return {
      valid: false,
      errors: ['Arquivo JSON malformado. Verifique se o arquivo não está corrompido.'],
      warnings: [],
    };
  }
}

export function exportPlannerBackup(state: PlannerState): void {
  const envelope = wrapEnvelope(state);
  const dataStr = JSON.stringify(envelope, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = getTodayISO();
  a.href = url;
  a.download = `life-planner-backup-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
