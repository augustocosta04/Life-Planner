import type {
  CurrencyCode,
  FinanceTransaction,
  GoalItem,
  HabitItem,
  HealthGoals,
  HealthLog,
  ImportantDate,
  LocaleCode,
  MediaItem,
  MonthlyReview,
  PlannerState,
  ProjectItem,
  ReadingItem,
  RecurringFinanceItem,
  StudyAssessment,
  StudyCourse,
  TaskItem,
  WheelQuarterScores,
  WishlistItem,
} from '../types/planner';
import { getTodayISO, isValidISODate } from './dates2027';

export interface BackupSummary {
  schemaVersion: number;
  tasksCount: number;
  habitsCount: number;
  goalsCount: number;
  transactionsCount: number;
  healthLogsCount: number;
  projectsCount: number;
  readingsCount: number;
  customDatesCount: number;
  hasGoogleClientId: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  state?: PlannerState;
  summary?: BackupSummary;
  sourceSchemaVersion?: number;
}

const VALID_CURRENCIES: CurrencyCode[] = ['EUR', 'BRL', 'USD'];
const VALID_LOCALES: LocaleCode[] = ['pt-PT', 'pt-BR', 'en-US'];

export function createDefaultHealthGoals(): HealthGoals {
  return {
    weeklyWorkoutMinutes: 150,
    dailySleepHours: 7.5,
    dailyWaterLiters: 2.5,
  };
}

export function createDefaultWheelScores(): WheelQuarterScores {
  return {
    Saude: 7,
    Carreira: 7,
    Financas: 6,
    Relacionamentos: 8,
    Estudos: 7,
    Lazer: 6,
    Espiritualidade: 7,
    Ambiente: 7,
  };
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function sanitizeWheelScores(raw: unknown): WheelQuarterScores {
  const def = createDefaultWheelScores();
  if (!isRecord(raw)) return def;
  return {
    Saude: typeof raw.Saude === 'number' ? clamp(raw.Saude, 0, 10) : def.Saude,
    Carreira: typeof raw.Carreira === 'number' ? clamp(raw.Carreira, 0, 10) : def.Carreira,
    Financas: typeof raw.Financas === 'number' ? clamp(raw.Financas, 0, 10) : def.Financas,
    Relacionamentos:
      typeof raw.Relacionamentos === 'number'
        ? clamp(raw.Relacionamentos, 0, 10)
        : def.Relacionamentos,
    Estudos: typeof raw.Estudos === 'number' ? clamp(raw.Estudos, 0, 10) : def.Estudos,
    Lazer: typeof raw.Lazer === 'number' ? clamp(raw.Lazer, 0, 10) : def.Lazer,
    Espiritualidade:
      typeof raw.Espiritualidade === 'number'
        ? clamp(raw.Espiritualidade, 0, 10)
        : def.Espiritualidade,
    Ambiente: typeof raw.Ambiente === 'number' ? clamp(raw.Ambiente, 0, 10) : def.Ambiente,
  };
}

/**
 * Valida, sanitiza e migra (v1 -> v2) qualquer payload JSON (localStorage ou arquivo de backup).
 */
export function validateAndMigratePlannerPayload(rawInput: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isRecord(rawInput)) {
    return {
      valid: false,
      errors: ['O arquivo não contém um objeto JSON válido.'],
      warnings,
    };
  }

  let sourceSchemaVersion = 1;
  let payload: Record<string, unknown>;

  if (typeof rawInput.schemaVersion === 'number' && isRecord(rawInput.data)) {
    sourceSchemaVersion = rawInput.schemaVersion;
    payload = rawInput.data;
  } else {
    // Formato legado v1 (estado direto na raiz)
    payload = rawInput;
  }

  if (!Array.isArray(payload.tasks) || !Array.isArray(payload.habits)) {
    errors.push('Estrutura incompatível: campos obrigatórios "tasks" e "habits" ausentes ou inválidos.');
    return { valid: false, errors, warnings, sourceSchemaVersion };
  }

  const today = getTodayISO();
  const selectedDate =
    typeof payload.selectedDate === 'string' && isValidISODate(payload.selectedDate)
      ? payload.selectedDate
      : today;

  // Preferences
  const rawPrefs = isRecord(payload.preferences) ? payload.preferences : {};
  const currency: CurrencyCode = VALID_CURRENCIES.includes(rawPrefs.currency as CurrencyCode)
    ? (rawPrefs.currency as CurrencyCode)
    : 'EUR';
  const locale: LocaleCode = VALID_LOCALES.includes(rawPrefs.locale as LocaleCode)
    ? (rawPrefs.locale as LocaleCode)
    : 'pt-PT';

  // Tasks
  const tasks: TaskItem[] = [];
  for (const item of payload.tasks) {
    if (!isRecord(item) || typeof item.title !== 'string') {
      warnings.push('Uma tarefa com formato inválido foi ignorada.');
      continue;
    }
    const dateVal =
      typeof item.date === 'string' && (item.date === 'inbox' || isValidISODate(item.date))
        ? item.date
        : selectedDate;
    tasks.push({
      id: typeof item.id === 'string' ? item.id : `task-${tasks.length}`,
      title: item.title,
      date: dateVal,
      priority:
        item.priority === 'high' || item.priority === 'medium' || item.priority === 'low'
          ? item.priority
          : 'medium',
      isTop3: Boolean(item.isTop3),
      done: Boolean(item.done),
      category: typeof item.category === 'string' ? item.category : undefined,
      projectId: typeof item.projectId === 'string' ? item.projectId : undefined,
      goalId: typeof item.goalId === 'string' ? item.goalId : undefined,
      studyCourseId: typeof item.studyCourseId === 'string' ? item.studyCourseId : undefined,
      archived: Boolean(item.archived),
    });
  }

  // Habits
  const habits: HabitItem[] = [];
  for (const item of payload.habits) {
    if (!isRecord(item) || typeof item.name !== 'string') {
      warnings.push('Um hábito com formato inválido foi ignorado.');
      continue;
    }
    const logs: Record<string, boolean> = {};
    if (isRecord(item.logs)) {
      for (const [k, v] of Object.entries(item.logs)) {
        if (isValidISODate(k) && typeof v === 'boolean') {
          logs[k] = v;
        }
      }
    }
    habits.push({
      id: typeof item.id === 'string' ? item.id : `hab-${habits.length}`,
      name: item.name,
      period:
        item.period === 'morning' || item.period === 'afternoon' || item.period === 'night'
          ? item.period
          : 'morning',
      targetPerWeek:
        typeof item.targetPerWeek === 'number' ? clamp(item.targetPerWeek, 1, 7) : 5,
      color: typeof item.color === 'string' ? item.color : '#0ea5e9',
      logs,
    });
  }

  // Goals (aceita prazo livre opcional targetDate; compatível com backups antigos que tinham quarter)
  const goals: GoalItem[] = [];
  const rawGoals = Array.isArray(payload.goals) ? payload.goals : [];
  for (const item of rawGoals) {
    if (!isRecord(item) || typeof item.title !== 'string') continue;
    const year =
      typeof item.year === 'number' && item.year >= 2020 && item.year <= 2100
        ? item.year
        : 2027;
    const progress = typeof item.progress === 'number' ? clamp(item.progress, 0, 100) : 0;
    const targetDate =
      typeof item.targetDate === 'string' && isValidISODate(item.targetDate)
        ? item.targetDate
        : undefined;
    goals.push({
      id: typeof item.id === 'string' ? item.id : `goal-${goals.length}`,
      title: item.title,
      area: typeof item.area === 'string' ? item.area : 'Pessoal',
      year,
      targetDate,
      progress,
      keyResult: typeof item.keyResult === 'string' ? item.keyResult : '',
      done: Boolean(item.done) || progress >= 100,
      archived: Boolean(item.archived),
    });
  }

  // Monthly Reviews (migração v1 chave "0".."11" -> v2 chave "YYYY-MM")
  const monthlyReviews: Record<string, MonthlyReview> = {};
  if (isRecord(payload.monthlyReviews)) {
    for (const [key, val] of Object.entries(payload.monthlyReviews)) {
      if (!isRecord(val)) continue;
      let year = typeof val.year === 'number' ? val.year : 2027;
      let month = typeof val.month === 'number' ? clamp(val.month, 0, 11) : 0;
      if (/^\d{4}-\d{2}$/.test(key)) {
        year = Number(key.slice(0, 4));
        month = clamp(Number(key.slice(5, 7)) - 1, 0, 11);
      } else if (/^\d{1,2}$/.test(key)) {
        month = clamp(Number(key), 0, 11);
      }
      const normKey = `${year}-${String(month + 1).padStart(2, '0')}`;
      monthlyReviews[normKey] = {
        year,
        month,
        wins: typeof val.wins === 'string' ? val.wins : '',
        challenges: typeof val.challenges === 'string' ? val.challenges : '',
        adjustments: typeof val.adjustments === 'string' ? val.adjustments : '',
        highlightMemory: typeof val.highlightMemory === 'string' ? val.highlightMemory : '',
        rating: typeof val.rating === 'number' ? clamp(val.rating, 1, 10) : 8,
      };
    }
  }

  // Transactions
  const transactions: FinanceTransaction[] = [];
  const rawTxs = Array.isArray(payload.transactions) ? payload.transactions : [];
  for (const item of rawTxs) {
    if (!isRecord(item) || typeof item.description !== 'string' || typeof item.amount !== 'number') {
      continue;
    }
    transactions.push({
      id: typeof item.id === 'string' ? item.id : `tx-${transactions.length}`,
      date:
        typeof item.date === 'string' && isValidISODate(item.date) ? item.date : selectedDate,
      description: item.description,
      amount: Math.max(0, item.amount),
      type: item.type === 'income' ? 'income' : 'expense',
      category: typeof item.category === 'string' ? item.category : 'Outros',
    });
  }

  // Finance Config (migra savingsGoal2027 -> savingsGoal)
  const rawFin = isRecord(payload.financeConfig) ? payload.financeConfig : {};
  const financeConfig = {
    monthlyBudget:
      typeof rawFin.monthlyBudget === 'number' ? Math.max(0, rawFin.monthlyBudget) : 0,
    savingsGoal:
      typeof rawFin.savingsGoal === 'number'
        ? Math.max(0, rawFin.savingsGoal)
        : typeof rawFin.savingsGoal2027 === 'number'
        ? Math.max(0, rawFin.savingsGoal2027)
        : 0,
    currentSaved:
      typeof rawFin.currentSaved === 'number' ? Math.max(0, rawFin.currentSaved) : 0,
  };

  // Health Logs
  const healthLogs: Record<string, HealthLog> = {};
  if (isRecord(payload.healthLogs)) {
    for (const [dateKey, val] of Object.entries(payload.healthLogs)) {
      if (!isValidISODate(dateKey) || !isRecord(val)) continue;
      const moodNum = typeof val.mood === 'number' ? clamp(Math.round(val.mood), 1, 5) : 4;
      healthLogs[dateKey] = {
        date: dateKey,
        workout: typeof val.workout === 'string' ? val.workout : '',
        workoutMinutes:
          typeof val.workoutMinutes === 'number' ? Math.max(0, val.workoutMinutes) : 0,
        sleepHours: typeof val.sleepHours === 'number' ? clamp(val.sleepHours, 0, 24) : 7.5,
        waterLiters: typeof val.waterLiters === 'number' ? clamp(val.waterLiters, 0, 15) : 2,
        mood: moodNum as 1 | 2 | 3 | 4 | 5,
      };
    }
  }

  // Projects
  const projects: ProjectItem[] = [];
  const rawProjects = Array.isArray(payload.projects) ? payload.projects : [];
  for (const item of rawProjects) {
    if (!isRecord(item) || typeof item.title !== 'string') continue;
    projects.push({
      id: typeof item.id === 'string' ? item.id : `proj-${projects.length}`,
      title: item.title,
      area:
        item.area === 'Carreira' ||
        item.area === 'Estudos' ||
        item.area === 'Pessoal' ||
        item.area === 'Negócios'
          ? item.area
          : 'Pessoal',
      status:
        item.status === 'backlog' || item.status === 'active' || item.status === 'done'
          ? item.status
          : 'active',
      nextStep: typeof item.nextStep === 'string' ? item.nextStep : '',
      progress: typeof item.progress === 'number' ? clamp(item.progress, 0, 100) : 0,
      goalId: typeof item.goalId === 'string' ? item.goalId : undefined,
      archived: Boolean(item.archived),
    });
  }

  // Readings
  const readings: ReadingItem[] = [];
  const rawReadings = Array.isArray(payload.readings) ? payload.readings : [];
  for (const item of rawReadings) {
    if (!isRecord(item) || typeof item.title !== 'string') continue;
    readings.push({
      id: typeof item.id === 'string' ? item.id : `read-${readings.length}`,
      title: item.title,
      authorOrSource: typeof item.authorOrSource === 'string' ? item.authorOrSource : '',
      kind: item.kind === 'Curso' ? 'Curso' : 'Livro',
      status:
        item.status === 'want' || item.status === 'reading' || item.status === 'done'
          ? item.status
          : 'want',
      progress: typeof item.progress === 'number' ? clamp(item.progress, 0, 100) : 0,
    });
  }

  // Recurring Finance
  const recurringFinance: RecurringFinanceItem[] = [];
  const rawRecurring = Array.isArray(payload.recurringFinance) ? payload.recurringFinance : [];
  for (const item of rawRecurring) {
    if (!isRecord(item) || typeof item.description !== 'string' || typeof item.amount !== 'number') {
      continue;
    }
    recurringFinance.push({
      id: typeof item.id === 'string' ? item.id : `rec-${recurringFinance.length}`,
      description: item.description,
      amount: Math.max(0, item.amount),
      type: item.type === 'income' ? 'income' : 'expense',
      category: typeof item.category === 'string' ? item.category : 'Assinaturas',
      dayOfMonth: typeof item.dayOfMonth === 'number' ? clamp(Math.round(item.dayOfMonth), 1, 31) : 1,
      active: typeof item.active === 'boolean' ? item.active : true,
      lastAppliedMonth:
        typeof item.lastAppliedMonth === 'string' && /^\d{4}-\d{2}$/.test(item.lastAppliedMonth)
          ? item.lastAppliedMonth
          : undefined,
    });
  }

  // Health Goals
  const rawHealthGoals = isRecord(payload.healthGoals) ? payload.healthGoals : {};
  const defaultHealthGoals = createDefaultHealthGoals();
  const healthGoals: HealthGoals = {
    weeklyWorkoutMinutes:
      typeof rawHealthGoals.weeklyWorkoutMinutes === 'number'
        ? clamp(rawHealthGoals.weeklyWorkoutMinutes, 0, 2000)
        : defaultHealthGoals.weeklyWorkoutMinutes,
    dailySleepHours:
      typeof rawHealthGoals.dailySleepHours === 'number'
        ? clamp(rawHealthGoals.dailySleepHours, 3, 14)
        : defaultHealthGoals.dailySleepHours,
    dailyWaterLiters:
      typeof rawHealthGoals.dailyWaterLiters === 'number'
        ? clamp(rawHealthGoals.dailyWaterLiters, 0.5, 10)
        : defaultHealthGoals.dailyWaterLiters,
  };

  // Study Courses (Faculdade)
  const studyCourses: StudyCourse[] = [];
  const rawCourses = Array.isArray(payload.studyCourses) ? payload.studyCourses : [];
  for (const item of rawCourses) {
    if (!isRecord(item) || typeof item.name !== 'string') continue;
    const assessments: StudyAssessment[] = [];
    if (Array.isArray(item.assessments)) {
      for (const a of item.assessments) {
        if (!isRecord(a) || typeof a.title !== 'string') continue;
        assessments.push({
          id: typeof a.id === 'string' ? a.id : `asm-${assessments.length}`,
          title: a.title,
          date: typeof a.date === 'string' && isValidISODate(a.date) ? a.date : selectedDate,
          weight: typeof a.weight === 'number' ? clamp(a.weight, 0, 100) : 0,
          grade: typeof a.grade === 'number' ? clamp(a.grade, 0, 20) : undefined,
          done: Boolean(a.done),
        });
      }
    }
    studyCourses.push({
      id: typeof item.id === 'string' ? item.id : `course-${studyCourses.length}`,
      name: item.name,
      semester: typeof item.semester === 'string' ? item.semester : '2027.1 (Fev–Jul)',
      ects: typeof item.ects === 'number' ? clamp(item.ects, 0, 60) : 6,
      status: item.status === 'done' ? 'done' : 'active',
      notes: typeof item.notes === 'string' ? item.notes : undefined,
      assessments,
    });
  }

  // Wishlist
  const wishlist: WishlistItem[] = [];
  const rawWishlist = Array.isArray(payload.wishlist) ? payload.wishlist : [];
  for (const item of rawWishlist) {
    if (!isRecord(item) || typeof item.title !== 'string') continue;
    wishlist.push({
      id: typeof item.id === 'string' ? item.id : `wish-${wishlist.length}`,
      title: item.title,
      category: typeof item.category === 'string' ? item.category : 'Outros',
      estimatedCost:
        typeof item.estimatedCost === 'number' ? Math.max(0, item.estimatedCost) : 0,
      priority:
        item.priority === 'high' || item.priority === 'medium' || item.priority === 'low'
          ? item.priority
          : 'medium',
      status: item.status === 'bought' ? 'bought' : 'wanted',
      notes: typeof item.notes === 'string' ? item.notes : undefined,
      boughtDate:
        typeof item.boughtDate === 'string' && isValidISODate(item.boughtDate)
          ? item.boughtDate
          : undefined,
      transactionId: typeof item.transactionId === 'string' ? item.transactionId : undefined,
    });
  }

  // Media Items (Filmes & Séries)
  const mediaItems: MediaItem[] = [];
  const rawMedia = Array.isArray(payload.mediaItems) ? payload.mediaItems : [];
  for (const item of rawMedia) {
    if (!isRecord(item) || typeof item.title !== 'string') continue;
    const kind = item.kind === 'Série' ? 'Série' : 'Filme';
    mediaItems.push({
      id: typeof item.id === 'string' ? item.id : `media-${mediaItems.length}`,
      title: item.title,
      kind,
      season:
        kind === 'Série' && typeof item.season === 'string' && item.season.trim()
          ? item.season.trim()
          : undefined,
      status:
        item.status === 'want' || item.status === 'watching' || item.status === 'done'
          ? item.status
          : 'want',
      rating:
        typeof item.rating === 'number'
          ? clamp(Math.round(item.rating * 2) / 2, 0.5, 10)
          : undefined,
      platform: typeof item.platform === 'string' ? item.platform : undefined,
      notes: typeof item.notes === 'string' ? item.notes : undefined,
    });
  }

  // Wheel Scores (check-ins mensais YYYY-MM; migra chaves antigas Q1..Q4 / YYYY-Q1..Q4)
  const wheelScores: Record<string, WheelQuarterScores> = {};
  const quarterToMonth: Record<string, string> = { Q1: '01', Q2: '04', Q3: '07', Q4: '10' };
  if (isRecord(payload.wheelScores)) {
    for (const [k, v] of Object.entries(payload.wheelScores)) {
      if (/^\d{4}-\d{2}$/.test(k)) {
        wheelScores[k] = sanitizeWheelScores(v);
      } else if (/^\d{4}-Q[1-4]$/.test(k)) {
        const y = k.slice(0, 4);
        const q = k.slice(5);
        const targetKey = `${y}-${quarterToMonth[q]}`;
        if (!wheelScores[targetKey]) {
          wheelScores[targetKey] = sanitizeWheelScores(v);
        }
      } else if (k in quarterToMonth) {
        const targetKey = `2027-${quarterToMonth[k]}`;
        if (!wheelScores[targetKey]) {
          wheelScores[targetKey] = sanitizeWheelScores(v);
        }
      }
    }
  }

  // Important Dates (mantém apenas datas personalizadas; feriados PT são gerados dinamicamente por ano)
  const importantDates: ImportantDate[] = [];
  const rawDates = Array.isArray(payload.importantDates) ? payload.importantDates : [];
  for (const item of rawDates) {
    if (!isRecord(item) || typeof item.title !== 'string' || typeof item.date !== 'string') {
      continue;
    }
    if (typeof item.id === 'string' && item.id.startsWith('h-')) continue;
    if (!isValidISODate(item.date)) continue;
    importantDates.push({
      id: typeof item.id === 'string' ? item.id : `date-${importantDates.length}`,
      date: item.date,
      title: item.title,
      kind:
        item.kind === 'holiday' ||
        item.kind === 'birthday' ||
        item.kind === 'travel' ||
        item.kind === 'deadline'
          ? item.kind
          : 'deadline',
    });
  }

  // Weekly Notes
  const weeklyNotes: Record<string, string> = {};
  if (isRecord(payload.weeklyNotes)) {
    for (const [k, v] of Object.entries(payload.weeklyNotes)) {
      if (isValidISODate(k) && typeof v === 'string') {
        weeklyNotes[k] = v;
      }
    }
  }

  // Google Config
  const defaultClientId =
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
  const rawGoogle = isRecord(payload.googleConfig) ? payload.googleConfig : {};
  const rawClientId = typeof rawGoogle.clientId === 'string' ? rawGoogle.clientId.trim() : '';
  const googleConfig = {
    clientId: defaultClientId || rawClientId,
    autoSync: typeof rawGoogle.autoSync === 'boolean' ? rawGoogle.autoSync : undefined,
    lastSyncedAt: typeof rawGoogle.lastSyncedAt === 'string' ? rawGoogle.lastSyncedAt : undefined,
    userEmail: typeof rawGoogle.userEmail === 'string' ? rawGoogle.userEmail : undefined,
  };

  const state: PlannerState = {
    theme: payload.theme === 'dark' ? 'dark' : 'light',
    yearTheme:
      typeof payload.yearTheme === 'string' && payload.yearTheme.trim()
        ? payload.yearTheme
        : 'Constância, Clareza e Evolução',
    selectedDate,
    preferences: {
      currency,
      locale,
      weekStartsOn: rawPrefs.weekStartsOn === 0 ? 0 : 1,
      onboardingCompleted:
        typeof rawPrefs.onboardingCompleted === 'boolean'
          ? rawPrefs.onboardingCompleted
          : true,
      isDemoMode: Boolean(rawPrefs.isDemoMode),
      designStyle: rawPrefs.designStyle === 'classic' ? 'classic' : 'binder',
      hiddenDashboardWidgets: Array.isArray(rawPrefs.hiddenDashboardWidgets)
        ? rawPrefs.hiddenDashboardWidgets.filter((w): w is string => typeof w === 'string')
        : [],
    },
    tasks,
    weeklyNotes,
    habits,
    goals,
    monthlyReviews,
    transactions,
    recurringFinance,
    financeConfig,
    healthLogs,
    healthGoals,
    projects,
    readings,
    studyCourses,
    wishlist,
    mediaItems,
    wheelScores,
    importantDates,
    googleConfig,
  };

  return {
    valid: true,
    errors,
    warnings,
    state,
    sourceSchemaVersion,
    summary: {
      schemaVersion: sourceSchemaVersion,
      tasksCount: tasks.length,
      habitsCount: habits.length,
      goalsCount: goals.length,
      transactionsCount: transactions.length,
      healthLogsCount: Object.keys(healthLogs).length,
      projectsCount: projects.length,
      readingsCount: readings.length,
      customDatesCount: importantDates.length,
      hasGoogleClientId: Boolean(googleConfig.clientId),
    },
  };
}
