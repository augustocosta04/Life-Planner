import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Cloud,
  Compass,
  Film,
  FlaskConical,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type { ModuleId, PlannerState } from './types/planner';
import { createDemoState, createEmptyState } from './utils/storage';
import { getTodayISO, getYearFromISO } from './utils/dates2027';
import { createId } from './utils/id';
import { usePlannerState } from './hooks/usePlannerState';
import { useGoogleSync } from './hooks/useGoogleSync';
import { useCloudSync } from './hooks/useCloudSync';
import { DashboardView } from './components/DashboardView';
import { PlanningView } from './components/PlanningView';
import { HabitsView } from './components/HabitsView';
import { GoalsView } from './components/GoalsView';
import { FinanceView } from './components/FinanceView';
import { HealthView } from './components/HealthView';
import { ProjectsView } from './components/ProjectsView';
import { LeisureView } from './components/LeisureView';
import { WheelView } from './components/WheelView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { OnboardingModal } from './components/OnboardingModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { UndoToast } from './components/UndoToast';

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  tabColor: string;
  icon: React.ReactNode;
}> = [
  { id: 'dashboard', label: 'Dashboard', tabColor: '#F2C14E', icon: <LayoutDashboard size={18} /> },
  { id: 'planning', label: 'Planejamento', tabColor: '#3B66F5', icon: <CalendarDays size={18} /> },
  { id: 'habits', label: 'Hábitos', tabColor: '#E55934', icon: <CheckSquare size={18} /> },
  { id: 'goals', label: 'Metas & Revisão', tabColor: '#7B4AE2', icon: <Target size={18} /> },
  { id: 'finance', label: 'Finanças', tabColor: '#1E9E6B', icon: <Wallet size={18} /> },
  { id: 'health', label: 'Saúde', tabColor: '#559E54', icon: <Activity size={18} /> },
  { id: 'projects', label: 'Estudos & Projetos', tabColor: '#1B769F', icon: <Briefcase size={18} /> },
  { id: 'leisure', label: 'Lazer & Wishlist', tabColor: '#DF4B77', icon: <Film size={18} /> },
  { id: 'wheel', label: 'Roda da Vida', tabColor: '#C87A28', icon: <Compass size={18} /> },
  { id: 'reports', label: 'Relatórios', tabColor: '#B87A35', icon: <BarChart2 size={18} /> },
  { id: 'settings', label: 'Config & Google', tabColor: '#6B685E', icon: <Settings size={18} /> },
];

const PRIMARY_MOBILE_TABS: Array<{ id: ModuleId; shortLabel: string; icon: React.ReactNode }> = [
  { id: 'dashboard', shortLabel: 'Hoje', icon: <LayoutDashboard size={18} /> },
  { id: 'planning', shortLabel: 'Semana', icon: <CalendarDays size={18} /> },
  { id: 'habits', shortLabel: 'Hábitos', icon: <CheckSquare size={18} /> },
  { id: 'finance', shortLabel: 'Finanças', icon: <Wallet size={18} /> },
];

function uid(prefix: string): string {
  return createId(prefix);
}

interface UndoEntry {
  message: string;
  previousState: PlannerState;
}

export function App() {
  const {
    state,
    setState,
    storageError,
    dismissStorageError,
    lastSavedAt,
    preSyncSnapshotInfo,
    replaceStateWithBackup,
    restorePreSyncSnapshot,
  } = usePlannerState();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<'search' | 'quickadd' | null>(null);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const pushUndo = useCallback((message: string, snapshot: PlannerState) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoEntry({ message, previousState: snapshot });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoEntry(null);
      undoTimerRef.current = null;
    }, 6500);
  }, []);

  const handlePerformUndo = useCallback(() => {
    if (!undoEntry) return;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setState(undoEntry.previousState);
    setUndoEntry(null);
  }, [undoEntry, setState]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const designStyle = state.preferences.designStyle ?? 'binder';

  // Sincroniza estilo visual ('binder' | 'classic') e cor da divisória ativa no <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-style', designStyle);
    document.documentElement.setAttribute('data-module', activeModule);
  }, [designStyle, activeModule]);

  // Atalho global Ctrl+K / Cmd+K para Busca Global e Captura Rápida
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteMode((cur) => (cur ? null : 'search'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleUpdateGoogleConfig = useCallback(
    (updater: (prev: typeof state.googleConfig) => typeof state.googleConfig) => {
      setState((prev) => ({
        ...prev,
        googleConfig: updater(prev.googleConfig),
      }));
    },
    [setState]
  );

  const {
    calendarEvents,
    gmailMessages,
    googleLoading,
    googleError,
    googleNeedsReconnect,
    isGoogleAutoSyncActive,
    handleSyncGoogle,
    handleDisconnectGoogle,
  } = useGoogleSync({
    googleConfig: state.googleConfig,
    locale: state.preferences.locale,
    onUpdateGoogleConfig: handleUpdateGoogleConfig,
  });

  const cloudSync = useCloudSync({
    state,
    onApplyCloudState: replaceStateWithBackup,
  });

  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule);
  const activeYear = getYearFromISO(state.selectedDate);

  return (
    <div className="app-shell">
      {!state.preferences.onboardingCompleted && (
        <OnboardingModal
          onStartEmpty={(opts) =>
            setState(
              createEmptyState({
                ...opts,
                onboardingCompleted: true,
              })
            )
          }
          onStartDemo={(opts) => setState(createDemoState(opts))}
        />
      )}

      {paletteMode && (
        <CommandPaletteModal
          state={state}
          initialMode={paletteMode}
          onClose={() => setPaletteMode(null)}
          onNavigate={(mod, date) => {
            setActiveModule(mod);
            if (date) {
              setState((prev) => ({ ...prev, selectedDate: date }));
            }
          }}
          onAddTask={(task) =>
            setState((prev) => ({
              ...prev,
              tasks: [...prev.tasks, { ...task, id: uid('task') }],
            }))
          }
          onAddTransaction={(tx) =>
            setState((prev) => ({
              ...prev,
              transactions: [...prev.transactions, { ...tx, id: uid('tx') }],
            }))
          }
        />
      )}

      {undoEntry && (
        <UndoToast
          message={undoEntry.message}
          onUndo={handlePerformUndo}
          onDismiss={() => setUndoEntry(null)}
        />
      )}

      {/* Sidebar Desktop */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-badge">{String(activeYear).slice(-2)}</div>
          <div>
            <div className="brand-title">Life Planner</div>
            <div className="brand-sub">Sistema Pessoal • {activeYear}</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${activeModule === item.id ? 'active' : ''}`}
              onClick={() => setActiveModule(item.id)}
            >
              {designStyle === 'binder' ? (
                <span
                  className="binder-tab-dot"
                  style={{ background: item.tabColor }}
                  aria-hidden="true"
                />
              ) : null}
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            className="btn btn-sm"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
          >
            {state.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {state.theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area">
        {storageError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '12px 16px',
              marginBottom: '16px',
              borderRadius: '12px',
              background: 'var(--danger-soft)',
              border: '1px solid var(--danger)',
              color: 'var(--danger)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={16} /> {storageError}
            </span>
            <button className="btn btn-sm" onClick={dismissStorageError} aria-label="Fechar aviso">
              <X size={14} />
            </button>
          </div>
        )}

        {state.preferences.isDemoMode && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '10px 14px',
              marginBottom: '16px',
              borderRadius: '12px',
              background: 'var(--warning-soft)',
              border: '1px solid var(--warning)',
              fontSize: '13px',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <FlaskConical size={15} color="var(--warning)" /> Modo Demonstração ativo (dados
              fictícios de exemplo).
            </span>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (window.confirm('Limpar os dados de exemplo e começar com seus dados reais?')) {
                  replaceStateWithBackup(
                    createEmptyState({
                      currency: state.preferences.currency,
                      locale: state.preferences.locale,
                      yearTheme: state.yearTheme,
                      onboardingCompleted: true,
                    })
                  );
                }
              }}
            >
              Limpar e começar com meus dados
            </button>
          </div>
        )}

        {cloudSync.sizeWarning && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              marginBottom: '16px',
              borderRadius: '12px',
              background: 'var(--warning-soft)',
              border: '1px solid var(--warning)',
              fontSize: '13px',
              fontWeight: 500,
            }}
          >
            <AlertTriangle size={15} color="var(--warning)" /> {cloudSync.sizeWarning}
          </div>
        )}

        {cloudSync.conflict && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
              padding: '12px 16px',
              marginBottom: '16px',
              borderRadius: '12px',
              background: 'var(--accent-soft)',
              border: '1px solid var(--accent)',
              fontSize: '13px',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <Cloud size={16} color="var(--accent)" /> A nuvem tem uma versão mais recente enviada
              por outro dispositivo (
              {new Date(cloudSync.conflict.cloudDoc.updatedAt).toLocaleString(
                state.preferences.locale
              )}
              ). Qual versão deseja manter?
            </span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn btn-primary btn-sm" onClick={cloudSync.resolveUseCloud}>
                Baixar da Nuvem
              </button>
              <button className="btn btn-sm" onClick={() => void cloudSync.resolveUseLocal()}>
                Manter deste Aparelho
              </button>
            </div>
          </div>
        )}

        <header className="topbar">
          <div className="topbar-title">
            <h1>{currentNav?.label}</h1>
            <p>
              Life Planner • Salvo localmente{lastSavedAt ? ` às ${lastSavedAt}` : ''}
              {cloudSync.user
                ? ` • Nuvem: ${
                    cloudSync.status === 'syncing'
                      ? 'sincronizando...'
                      : cloudSync.status === 'conflict'
                      ? 'conflito'
                      : cloudSync.status === 'error'
                      ? 'erro'
                      : 'sincronizado'
                  }`
                : ''}
            </p>
          </div>
          <div className="topbar-actions">
            <button
              className="btn btn-sm"
              onClick={() => setPaletteMode('search')}
              title="Busca Global (Ctrl+K)"
            >
              <Search size={14} /> Buscar <span className="badge">Ctrl+K</span>
            </button>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => setPaletteMode('quickadd')}
              title="Captura Rápida"
            >
              <Plus size={14} /> Rápido
            </button>
            <button
              className="btn btn-sm"
              onClick={() => setState((prev) => ({ ...prev, selectedDate: getTodayISO() }))}
            >
              Hoje
            </button>
            <input
              type="date"
              className="input"
              style={{ width: 'auto' }}
              aria-label="Selecionar data ativa"
              value={state.selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setState((prev) => ({ ...prev, selectedDate: e.target.value }));
                }
              }}
            />
          </div>
        </header>

        {activeModule === 'dashboard' && (
          <DashboardView
            state={state}
            onNavigate={setActiveModule}
            onToggleTask={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
              }))
            }
            onUpdateTask={(id, patch) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
              }))
            }
            onAddQuickTask={(title, priority) =>
              setState((prev) => ({
                ...prev,
                tasks: [
                  ...prev.tasks,
                  {
                    id: uid('task'),
                    title,
                    date: prev.selectedDate,
                    priority,
                    done: false,
                  },
                ],
              }))
            }
            onMoveTaskToToday={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) =>
                  t.id === id ? { ...t, date: prev.selectedDate } : t
                ),
              }))
            }
            onToggleHabitToday={(habitId) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.map((h) =>
                  h.id === habitId
                    ? {
                        ...h,
                        logs: {
                          ...h.logs,
                          [prev.selectedDate]: !h.logs[prev.selectedDate],
                        },
                      }
                    : h
                ),
              }))
            }
            onToggleWidget={(widgetId) =>
              setState((prev) => {
                const current = prev.preferences.hiddenDashboardWidgets || [];
                const next = current.includes(widgetId)
                  ? current.filter((w) => w !== widgetId)
                  : [...current, widgetId];
                return {
                  ...prev,
                  preferences: { ...prev.preferences, hiddenDashboardWidgets: next },
                };
              })
            }
            calendarEvents={calendarEvents}
            gmailMessages={gmailMessages}
            googleLoading={googleLoading}
            googleError={googleError}
            googleNeedsReconnect={googleNeedsReconnect}
            googleAutoSyncActive={isGoogleAutoSyncActive}
            onSyncGoogle={() => void handleSyncGoogle()}
          />
        )}

        {activeModule === 'planning' && (
          <PlanningView
            state={state}
            onSelectDate={(iso) => setState((prev) => ({ ...prev, selectedDate: iso }))}
            onUpdateTask={(id, patch) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
              }))
            }
            onAddTask={(task) =>
              setState((prev) => ({
                ...prev,
                tasks: [...prev.tasks, { ...task, id: uid('task') }],
              }))
            }
            onToggleTask={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
              }))
            }
            onToggleTop3={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, isTop3: !t.isTop3 } : t)),
              }))
            }
            onToggleArchiveTask={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, archived: !t.archived } : t)),
              }))
            }
            onDeleteTask={(id) => {
              const target = state.tasks.find((t) => t.id === id);
              pushUndo(`Tarefa "${target?.title || ''}" excluída.`, state);
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.filter((t) => t.id !== id),
              }));
            }}
            onMoveTaskToDate={(id, date) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, date } : t)),
              }))
            }
            onUpdateWeeklyNote={(weekStart, note) =>
              setState((prev) => ({
                ...prev,
                weeklyNotes: { ...prev.weeklyNotes, [weekStart]: note },
              }))
            }
            onAddImportantDate={(item) =>
              setState((prev) => ({
                ...prev,
                importantDates: [...prev.importantDates, { ...item, id: uid('date') }],
              }))
            }
            onDeleteImportantDate={(id) => {
              const target = state.importantDates.find((d) => d.id === id);
              pushUndo(`Data "${target?.title || ''}" excluída.`, state);
              setState((prev) => ({
                ...prev,
                importantDates: prev.importantDates.filter((d) => d.id !== id),
              }));
            }}
          />
        )}

        {activeModule === 'habits' && (
          <HabitsView
            state={state}
            onAddHabit={(habit) =>
              setState((prev) => ({
                ...prev,
                habits: [...prev.habits, { ...habit, id: uid('hab'), logs: {} }],
              }))
            }
            onToggleHabitLog={(habitId, date) =>
              setState((prev) => ({
                ...prev,
                habits: prev.habits.map((h) =>
                  h.id === habitId
                    ? { ...h, logs: { ...h.logs, [date]: !h.logs[date] } }
                    : h
                ),
              }))
            }
            onDeleteHabit={(habitId) => {
              const target = state.habits.find((h) => h.id === habitId);
              pushUndo(`Hábito "${target?.name || ''}" excluído.`, state);
              setState((prev) => ({
                ...prev,
                habits: prev.habits.filter((h) => h.id !== habitId),
              }));
            }}
          />
        )}

        {activeModule === 'goals' && (
          <GoalsView
            state={state}
            onAddGoal={(goal) =>
              setState((prev) => ({
                ...prev,
                goals: [...prev.goals, { ...goal, id: uid('goal') }],
              }))
            }
            onUpdateGoalProgress={(id, progress) =>
              setState((prev) => ({
                ...prev,
                goals: prev.goals.map((g) =>
                  g.id === id ? { ...g, progress, done: progress >= 100 } : g
                ),
              }))
            }
            onToggleArchiveGoal={(id) =>
              setState((prev) => ({
                ...prev,
                goals: prev.goals.map((g) => (g.id === id ? { ...g, archived: !g.archived } : g)),
              }))
            }
            onDeleteGoal={(id) => {
              const target = state.goals.find((g) => g.id === id);
              pushUndo(`Meta "${target?.title || ''}" excluída.`, state);
              setState((prev) => ({
                ...prev,
                goals: prev.goals.filter((g) => g.id !== id),
              }));
            }}
            onUpdateMonthlyReview={(reviewKey, review) =>
              setState((prev) => ({
                ...prev,
                monthlyReviews: { ...prev.monthlyReviews, [reviewKey]: review },
              }))
            }
          />
        )}

        {activeModule === 'finance' && (
          <FinanceView
            state={state}
            onAddTransaction={(tx) =>
              setState((prev) => ({
                ...prev,
                transactions: [...prev.transactions, { ...tx, id: uid('tx') }],
              }))
            }
            onDeleteTransaction={(id) => {
              const target = state.transactions.find((t) => t.id === id);
              pushUndo(`Lançamento "${target?.description || ''}" excluído.`, state);
              setState((prev) => ({
                ...prev,
                transactions: prev.transactions.filter((t) => t.id !== id),
              }));
            }}
            onUpdateFinanceConfig={(cfg) =>
              setState((prev) => ({ ...prev, financeConfig: cfg }))
            }
            onAddRecurring={(item) =>
              setState((prev) => ({
                ...prev,
                recurringFinance: [...prev.recurringFinance, { ...item, id: uid('rec') }],
              }))
            }
            onToggleRecurring={(id) =>
              setState((prev) => ({
                ...prev,
                recurringFinance: prev.recurringFinance.map((r) =>
                  r.id === id ? { ...r, active: !r.active } : r
                ),
              }))
            }
            onDeleteRecurring={(id) => {
              const target = state.recurringFinance.find((r) => r.id === id);
              pushUndo(`Recorrente "${target?.description || ''}" excluído.`, state);
              setState((prev) => ({
                ...prev,
                recurringFinance: prev.recurringFinance.filter((r) => r.id !== id),
              }));
            }}
            onApplyRecurringForMonth={(monthPrefix) => {
              const pending = state.recurringFinance.filter(
                (r) => r.active && r.lastAppliedMonth !== monthPrefix
              );
              if (pending.length === 0) return 0;
              const [yStr, mStr] = monthPrefix.split('-');
              const y = Number(yStr);
              const m = Number(mStr);
              const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
              const newTxs = pending.map((r) => {
                const day = Math.min(daysInMonth, Math.max(1, r.dayOfMonth));
                return {
                  id: uid('tx'),
                  date: `${monthPrefix}-${String(day).padStart(2, '0')}`,
                  description: r.description,
                  amount: r.amount,
                  type: r.type,
                  category: r.category,
                };
              });
              const appliedIds = new Set(pending.map((r) => r.id));
              setState((prev) => ({
                ...prev,
                transactions: [...prev.transactions, ...newTxs],
                recurringFinance: prev.recurringFinance.map((r) =>
                  appliedIds.has(r.id) ? { ...r, lastAppliedMonth: monthPrefix } : r
                ),
              }));
              return pending.length;
            }}
            onNavigate={setActiveModule}
          />
        )}

        {activeModule === 'health' && (
          <HealthView
            state={state}
            onUpdateHealthLog={(date, log) =>
              setState((prev) => ({
                ...prev,
                healthLogs: { ...prev.healthLogs, [date]: log },
              }))
            }
            onDeleteHealthLog={(date) => {
              pushUndo(`Registro de saúde de ${date} removido.`, state);
              setState((prev) => {
                const nextLogs = { ...prev.healthLogs };
                delete nextLogs[date];
                return { ...prev, healthLogs: nextLogs };
              });
            }}
            onUpdateHealthGoals={(healthGoals) =>
              setState((prev) => ({ ...prev, healthGoals }))
            }
          />
        )}

        {activeModule === 'projects' && (
          <ProjectsView
            state={state}
            onAddProject={(p) =>
              setState((prev) => ({
                ...prev,
                projects: [...prev.projects, { ...p, id: uid('proj') }],
              }))
            }
            onUpdateProject={(id, patch) =>
              setState((prev) => ({
                ...prev,
                projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
              }))
            }
            onDeleteProject={(id) => {
              const target = state.projects.find((p) => p.id === id);
              pushUndo(`Projeto "${target?.title || ''}" excluído.`, state);
              setState((prev) => ({
                ...prev,
                projects: prev.projects.filter((p) => p.id !== id),
              }));
            }}
            onAddTask={(task) =>
              setState((prev) => ({
                ...prev,
                tasks: [...prev.tasks, { ...task, id: uid('task') }],
              }))
            }
            onToggleTask={(id) =>
              setState((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
              }))
            }
            onAddReading={(r) =>
              setState((prev) => ({
                ...prev,
                readings: [...prev.readings, { ...r, id: uid('read') }],
              }))
            }
            onUpdateReading={(id, patch) =>
              setState((prev) => ({
                ...prev,
                readings: prev.readings.map((r) => (r.id === id ? { ...r, ...patch } : r)),
              }))
            }
            onDeleteReading={(id) => {
              const target = state.readings.find((r) => r.id === id);
              pushUndo(`Item "${target?.title || ''}" excluído.`, state);
              setState((prev) => ({
                ...prev,
                readings: prev.readings.filter((r) => r.id !== id),
              }));
            }}
            onAddStudyCourse={(c) =>
              setState((prev) => ({
                ...prev,
                studyCourses: [...prev.studyCourses, { ...c, id: uid('course') }],
              }))
            }
            onUpdateStudyCourse={(id, patch) =>
              setState((prev) => ({
                ...prev,
                studyCourses: prev.studyCourses.map((c) =>
                  c.id === id ? { ...c, ...patch } : c
                ),
              }))
            }
            onDeleteStudyCourse={(id) => {
              const target = state.studyCourses.find((c) => c.id === id);
              pushUndo(`Disciplina "${target?.name || ''}" excluída.`, state);
              setState((prev) => ({
                ...prev,
                studyCourses: prev.studyCourses.filter((c) => c.id !== id),
              }));
            }}
          />
        )}

        {activeModule === 'leisure' && (
          <LeisureView
            state={state}
            onAddWishlist={(item) =>
              setState((prev) => ({
                ...prev,
                wishlist: [...prev.wishlist, { ...item, id: uid('wish') }],
              }))
            }
            onBuyWishlistItem={(id, recordInFinance) => {
              const item = state.wishlist.find((w) => w.id === id);
              if (!item) return;
              const boughtDate = getTodayISO();
              const txId = recordInFinance && item.estimatedCost > 0 ? uid('tx') : undefined;
              setState((prev) => ({
                ...prev,
                wishlist: prev.wishlist.map((w) =>
                  w.id === id
                    ? { ...w, status: 'bought', boughtDate, transactionId: txId }
                    : w
                ),
                transactions: txId
                  ? [
                      ...prev.transactions,
                      {
                        id: txId,
                        date: boughtDate,
                        description: `Wishlist: ${item.title}`,
                        amount: item.estimatedCost,
                        type: 'expense',
                        category: 'Wishlist',
                      },
                    ]
                  : prev.transactions,
              }));
            }}
            onDeleteWishlist={(id) => {
              const target = state.wishlist.find((w) => w.id === id);
              pushUndo(`Item "${target?.title || ''}" removido da Wishlist.`, state);
              setState((prev) => ({
                ...prev,
                wishlist: prev.wishlist.filter((w) => w.id !== id),
              }));
            }}
            onAddMedia={(item) =>
              setState((prev) => ({
                ...prev,
                mediaItems: [...prev.mediaItems, { ...item, id: uid('media') }],
              }))
            }
            onUpdateMedia={(id, patch) =>
              setState((prev) => ({
                ...prev,
                mediaItems: prev.mediaItems.map((m) => (m.id === id ? { ...m, ...patch } : m)),
              }))
            }
            onDeleteMedia={(id) => {
              const target = state.mediaItems.find((m) => m.id === id);
              pushUndo(`"${target?.title || ''}" removido de Filmes & Séries.`, state);
              setState((prev) => ({
                ...prev,
                mediaItems: prev.mediaItems.filter((m) => m.id !== id),
              }));
            }}
          />
        )}

        {activeModule === 'wheel' && (
          <WheelView
            state={state}
            onUpdateWheel={(wheelKey, scores) =>
              setState((prev) => ({
                ...prev,
                wheelScores: { ...prev.wheelScores, [wheelKey]: scores },
              }))
            }
            onDeleteWheel={(wheelKey) => {
              pushUndo(`Check-in da Roda da Vida (${wheelKey}) removido.`, state);
              setState((prev) => {
                const next = { ...prev.wheelScores };
                delete next[wheelKey];
                return { ...prev, wheelScores: next };
              });
            }}
          />
        )}

        {activeModule === 'reports' && <ReportsView state={state} />}

        {activeModule === 'settings' && (
          <SettingsView
            state={state}
            onUpdateYearTheme={(yearTheme) => setState((prev) => ({ ...prev, yearTheme }))}
            onUpdatePreferences={(patch) =>
              setState((prev) => ({
                ...prev,
                preferences: { ...prev.preferences, ...patch },
              }))
            }
            onToggleTheme={() =>
              setState((prev) => ({
                ...prev,
                theme: prev.theme === 'light' ? 'dark' : 'light',
              }))
            }
            onSaveClientId={(clientId) =>
              setState((prev) => ({
                ...prev,
                googleConfig: { ...prev.googleConfig, clientId },
              }))
            }
            onSyncGoogle={(cid) => void handleSyncGoogle(cid)}
            onDisconnectGoogle={handleDisconnectGoogle}
            googleAutoSyncActive={isGoogleAutoSyncActive}
            googleLoading={googleLoading}
            googleError={googleError}
            cloudSync={{
              isConfigured: cloudSync.isConfigured,
              isEnvConfigured: cloudSync.isEnvConfigured,
              projectId: cloudSync.projectId,
              userEmail: cloudSync.user?.email,
              status: cloudSync.status,
              error: cloudSync.error,
              lastSyncedAt: cloudSync.lastSyncedAt,
              onSaveConfig: cloudSync.saveConfig,
              onClearConfig: () => void cloudSync.clearConfig(),
              onSignIn: (e, p) => void cloudSync.signIn(e, p),
              onSignUp: (e, p) => void cloudSync.signUp(e, p),
              onSignOut: () => void cloudSync.signOut(),
              onSyncNow: () => void cloudSync.syncNow(),
            }}
            onImportBackup={(newState) => replaceStateWithBackup(newState)}
            preSyncSnapshotAt={preSyncSnapshotInfo?.savedAt ?? null}
            onRestorePreSyncSnapshot={restorePreSyncSnapshot}
            onLoadDemo={() =>
              replaceStateWithBackup(
                createDemoState({
                  currency: state.preferences.currency,
                  locale: state.preferences.locale,
                  yearTheme: state.yearTheme,
                })
              )
            }
            onResetAll={() =>
              replaceStateWithBackup(
                createEmptyState({
                  currency: state.preferences.currency,
                  locale: state.preferences.locale,
                  yearTheme: state.yearTheme,
                  onboardingCompleted: true,
                })
              )
            }
          />
        )}
      </main>

      {/* Mobile Bottom Nav Clássica (visível apenas em data-style="classic") */}
      <nav className="mobile-nav" aria-label="Navegação mobile clássica">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${activeModule === item.id ? 'active' : ''}`}
            onClick={() => setActiveModule(item.id)}
          >
            {item.icon}
            <span>{item.label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {/* Mobile Tab Bar de 5 itens + Gaveta "Mais" (Fichário Moderno) */}
      <nav className="mobile-tabbar-5" aria-label="Navegação mobile">
        {PRIMARY_MOBILE_TABS.map((tab) => (
          <button
            key={tab.id}
            className={`tab5-btn ${activeModule === tab.id && !mobileDrawerOpen ? 'active' : ''}`}
            onClick={() => {
              setActiveModule(tab.id);
              setMobileDrawerOpen(false);
            }}
          >
            {tab.icon}
            <span>{tab.shortLabel}</span>
          </button>
        ))}
        <button
          className={`tab5-btn ${
            mobileDrawerOpen || !PRIMARY_MOBILE_TABS.some((t) => t.id === activeModule)
              ? 'active'
              : ''
          }`}
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
        >
          <Menu size={18} />
          <span>Divisórias</span>
        </button>
      </nav>

      {mobileDrawerOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Divisórias do Fichário"
        >
          <div className="mobile-drawer-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '16px' }}>Divisórias do Fichário</strong>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      theme: prev.theme === 'light' ? 'dark' : 'light',
                    }))
                  }
                >
                  {state.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                  {state.theme === 'dark' ? 'Claro' : 'Escuro'}
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Fechar menu"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="mobile-drawer-grid">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  className={`btn ${activeModule === item.id ? 'btn-primary' : ''}`}
                  style={{ justifyContent: 'flex-start', padding: '10px 12px' }}
                  onClick={() => {
                    setActiveModule(item.id);
                    setMobileDrawerOpen(false);
                  }}
                >
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '2px',
                      background: item.tabColor,
                      border: '1px solid var(--border)',
                      flexShrink: 0,
                    }}
                  />
                  {item.icon}
                  <span style={{ fontSize: '12.5px' }}>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
