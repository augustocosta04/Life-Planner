export type ModuleId =
  | 'dashboard'
  | 'planning'
  | 'habits'
  | 'goals'
  | 'finance'
  | 'health'
  | 'projects'
  | 'leisure'
  | 'wheel'
  | 'reports'
  | 'settings';

export type PeriodOfDay = 'morning' | 'afternoon' | 'night';
export type CurrencyCode = 'EUR' | 'BRL' | 'USD';
export type LocaleCode = 'pt-PT' | 'pt-BR' | 'en-US';
export type DesignStyle = 'binder' | 'classic';

export interface UserPreferences {
  currency: CurrencyCode;
  locale: LocaleCode;
  weekStartsOn: 0 | 1; // 1 = Segunda, 0 = Domingo
  onboardingCompleted: boolean;
  isDemoMode: boolean;
  designStyle?: DesignStyle;
  hiddenDashboardWidgets?: string[];
}

export interface TaskItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD or 'inbox'
  priority: 'high' | 'medium' | 'low';
  isTop3?: boolean;
  done: boolean;
  category?: string;
  projectId?: string;
  goalId?: string;
  studyCourseId?: string;
  archived?: boolean;
}

export interface HabitItem {
  id: string;
  name: string;
  period: PeriodOfDay;
  targetPerWeek: number;
  color: string;
  logs: Record<string, boolean>; // key: YYYY-MM-DD
}

export interface GoalItem {
  id: string;
  title: string;
  area: string;
  year: number;
  targetDate?: string; // YYYY-MM-DD (prazo livre opcional)
  progress: number; // 0..100
  keyResult: string;
  done: boolean;
  archived?: boolean;
}

export interface MonthlyReview {
  year: number;
  month: number; // 0..11
  wins: string;
  challenges: string;
  adjustments: string;
  highlightMemory: string;
  rating: number; // 1..10
}

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
}

export interface FinanceConfig {
  monthlyBudget: number;
  savingsGoal: number;
  currentSaved: number;
}

export interface RecurringFinanceItem {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  dayOfMonth: number; // 1..31
  active: boolean;
  lastAppliedMonth?: string; // YYYY-MM
}

export interface HealthGoals {
  weeklyWorkoutMinutes: number;
  dailySleepHours: number;
  dailyWaterLiters: number;
}

export interface StudyAssessment {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  weight: number; // 0..100 (%)
  grade?: number; // 0..20 (escala PT)
  done: boolean;
}

export interface StudyCourse {
  id: string;
  name: string;
  semester: string;
  ects: number;
  status: 'active' | 'done';
  notes?: string;
  assessments: StudyAssessment[];
}

export interface WishlistItem {
  id: string;
  title: string;
  category: string;
  estimatedCost: number;
  priority: 'high' | 'medium' | 'low';
  status: 'wanted' | 'bought';
  notes?: string;
  boughtDate?: string;
  transactionId?: string;
}

export interface MediaItem {
  id: string;
  title: string;
  kind: 'Filme' | 'Série';
  season?: string;
  status: 'want' | 'watching' | 'done';
  rating?: number; // 1..10
  platform?: string;
  notes?: string;
}

export interface HealthLog {
  date: string; // YYYY-MM-DD
  workout: string;
  workoutMinutes: number;
  sleepHours: number;
  waterLiters: number;
  mood: 1 | 2 | 3 | 4 | 5;
}

export interface ProjectItem {
  id: string;
  title: string;
  area: 'Carreira' | 'Estudos' | 'Pessoal' | 'Negócios';
  status: 'backlog' | 'active' | 'done';
  nextStep: string;
  progress: number;
  goalId?: string;
  archived?: boolean;
}

export interface ReadingItem {
  id: string;
  title: string;
  authorOrSource: string;
  kind: 'Livro' | 'Curso';
  status: 'want' | 'reading' | 'done';
  progress: number; // 0..100
}

export interface WheelQuarterScores {
  Saude: number;
  Carreira: number;
  Financas: number;
  Relacionamentos: number;
  Estudos: number;
  Lazer: number;
  Espiritualidade: number;
  Ambiente: number;
}

export interface ImportantDate {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  kind: 'holiday' | 'birthday' | 'travel' | 'deadline';
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  htmlLink?: string;
  hangoutLink?: string;
  location?: string;
}

export interface GmailMessageSummary {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  isUnread: boolean;
}

export interface GoogleIntegrationConfig {
  clientId: string;
  autoSync?: boolean;
  lastSyncedAt?: string;
  userEmail?: string;
}

export interface PlannerState {
  theme: 'light' | 'dark';
  yearTheme: string;
  selectedDate: string; // YYYY-MM-DD
  preferences: UserPreferences;
  tasks: TaskItem[];
  weeklyNotes: Record<string, string>; // key: weekStart YYYY-MM-DD
  habits: HabitItem[];
  goals: GoalItem[];
  monthlyReviews: Record<string, MonthlyReview>; // key: YYYY-MM
  transactions: FinanceTransaction[];
  recurringFinance: RecurringFinanceItem[];
  financeConfig: FinanceConfig;
  healthLogs: Record<string, HealthLog>; // key: YYYY-MM-DD
  healthGoals: HealthGoals;
  projects: ProjectItem[];
  readings: ReadingItem[];
  studyCourses: StudyCourse[];
  wishlist: WishlistItem[];
  mediaItems: MediaItem[];
  wheelScores: Record<string, WheelQuarterScores>; // key: YYYY-MM (check-in mensal opcional)
  importantDates: ImportantDate[]; // custom user dates (PT holidays merged dynamically by year)
  googleConfig: GoogleIntegrationConfig;
}

export const CURRENT_SCHEMA_VERSION = 2;

export interface PersistedPlannerEnvelope {
  schemaVersion: number;
  appVersion: string;
  updatedAt: string;
  data: PlannerState;
}
