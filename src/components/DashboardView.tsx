import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  Mail,
  Plus,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Video,
} from 'lucide-react';
import type {
  GmailMessageSummary,
  GoogleCalendarEvent,
  ModuleId,
  PlannerState,
  TaskItem,
} from '../types/planner';
import {
  formatCurrency,
  formatDateLongPT,
  formatDateShortPT,
  getISOWeekNumber,
  getPortugalHolidays,
  getWeekDates,
  getYearFromISO,
  getYearProgress,
  parseISODate,
} from '../utils/dates2027';
import {
  cycleTaskPriority,
  formatRelativeTaskDate,
  getPriorityBadgeClass,
  getPriorityLabel,
  sortTasks,
} from '../utils/tasks';

interface DashboardViewProps {
  state: PlannerState;
  onNavigate: (mod: ModuleId) => void;
  onToggleTask: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onAddQuickTask: (title: string, priority: TaskItem['priority']) => void;
  onMoveTaskToToday: (id: string) => void;
  onToggleHabitToday: (habitId: string) => void;
  onToggleWidget: (widgetId: string) => void;
  calendarEvents: GoogleCalendarEvent[];
  gmailMessages: GmailMessageSummary[];
  googleLoading: boolean;
  googleError: string | null;
  googleNeedsReconnect: boolean;
  googleAutoSyncActive: boolean;
  onSyncGoogle: () => void;
}

const WIDGET_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'overdue', label: 'Atrasadas' },
  { id: 'todayTasks', label: 'Tarefas de Hoje' },
  { id: 'upcomingTasks', label: 'Próximas & Inbox' },
  { id: 'habits', label: 'Hábitos' },
  { id: 'quarterGoals', label: 'Metas Ativas' },
  { id: 'activeProjects', label: 'Projetos Ativos' },
  { id: 'upcomingDates', label: 'Próximas Datas' },
  { id: 'googleCalendar', label: 'Google Calendar' },
  { id: 'gmail', label: 'Gmail' },
];

function formatEventTime(iso: string, locale: string): string {
  if (!iso) return '';
  if (iso.length === 10) return 'Dia todo';
  const d = new Date(iso);
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

function formatEventDay(iso: string, locale: string): string {
  if (!iso) return '';
  const d = iso.length === 10 ? parseISODate(iso) : new Date(iso);
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short' });
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onToggleTask,
  onUpdateTask,
  onAddQuickTask,
  onMoveTaskToToday,
  onToggleHabitToday,
  onToggleWidget,
  calendarEvents,
  gmailMessages,
  googleLoading,
  googleError,
  googleNeedsReconnect,
  googleAutoSyncActive,
  onSyncGoogle,
}) => {
  const [quickTask, setQuickTask] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskItem['priority']>('medium');
  const [showWidgetMenu, setShowWidgetMenu] = useState(false);

  const today = state.selectedDate;
  const activeYear = getYearFromISO(today);
  const yearProg = getYearProgress(today);
  const weekNum = getISOWeekNumber(today);
  const weekDates = getWeekDates(today);
  const { currency, locale } = state.preferences;

  const hidden = new Set(state.preferences.hiddenDashboardWidgets || []);
  const isVisible = (id: string) => !hidden.has(id);

  // Tarefas (excluindo arquivadas, ordenadas por prioridade)
  const activeTasks = state.tasks.filter((t) => !t.archived);
  const todayTasks = sortTasks(activeTasks.filter((t) => t.date === today));
  const top3Today = todayTasks.filter((t) => t.isTop3 && !t.done);
  const completedToday = todayTasks.filter((t) => t.done).length;

  const overdueTasks = sortTasks(
    activeTasks.filter((t) => !t.done && t.date !== 'inbox' && t.date < today)
  );

  // Próximas tarefas (datas futuras + Inbox) para nada "sumir" do Dashboard
  const upcomingAndInboxTasks = sortTasks(
    activeTasks.filter((t) => !t.done && (t.date === 'inbox' || t.date > today))
  );

  const weekDateSet = new Set(weekDates);
  const weekTasks = activeTasks.filter((t) => weekDateSet.has(t.date));
  const weekTasksDone = weekTasks.filter((t) => t.done).length;

  // Hábitos hoje + consistência semanal
  const habitsDoneToday = state.habits.filter((h) => h.logs[today]).length;
  const totalWeeklyTarget = state.habits.reduce((acc, h) => acc + h.targetPerWeek, 0);
  const totalWeeklyHabitDone = state.habits.reduce(
    (acc, h) => acc + weekDates.filter((d) => h.logs[d]).length,
    0
  );
  const weeklyHabitPct =
    totalWeeklyTarget > 0
      ? Math.min(100, Math.round((totalWeeklyHabitDone / totalWeeklyTarget) * 100))
      : 0;

  // Finanças do mês
  const currentMonthPrefix = today.slice(0, 7);
  const monthTransactions = state.transactions.filter((tr) =>
    tr.date.startsWith(currentMonthPrefix)
  );
  const monthIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthBalance = monthIncome - monthExpense;
  const budgetPct =
    state.financeConfig.monthlyBudget > 0
      ? Math.round((monthExpense / state.financeConfig.monthlyBudget) * 100)
      : 0;

  // Metas ativas (ordenadas por prazo mais próximo) & Projetos ativos
  const activeGoals = state.goals
    .filter((g) => !g.archived && !g.done)
    .slice()
    .sort((a, b) => {
      if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
      if (a.targetDate) return -1;
      if (b.targetDate) return 1;
      return 0;
    });
  const doneGoalsCount = state.goals.filter((g) => !g.archived && g.done).length;
  const activeProjects = state.projects.filter((p) => !p.archived && p.status === 'active');

  // Próximas datas
  const allImportantDates = [
    ...getPortugalHolidays(activeYear),
    ...getPortugalHolidays(activeYear + 1),
    ...state.importantDates,
  ];
  const upcomingDates = allImportantDates
    .filter((d) => d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  const getProjectName = (id?: string) => state.projects.find((p) => p.id === id)?.title;

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTask.trim()) return;
    onAddQuickTask(quickTask.trim(), quickPriority);
    setQuickTask('');
  };

  const alerts: Array<{ text: string; actionLabel: string; target: ModuleId }> = [];
  if (overdueTasks.length > 0) {
    alerts.push({
      text: `${overdueTasks.length} tarefa(s) atrasada(s) aguardando revisão.`,
      actionLabel: 'Planejamento',
      target: 'planning',
    });
  }
  if (budgetPct >= 85 && state.financeConfig.monthlyBudget > 0) {
    alerts.push({
      text: `Uso do orçamento mensal em ${budgetPct}%.`,
      actionLabel: 'Finanças',
      target: 'finance',
    });
  }

  const isBinder = (state.preferences.designStyle ?? 'binder') === 'binder';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Cabeçalho: Ficha Diária (Fichário Moderno) vs Banner Clássico */}
      {isBinder ? (
        <div className="binder-index-card">
          <div className="binder-index-strip">
            <span>
              FICHA DIÁRIA // {activeYear} • SEMANA {String(weekNum).padStart(2, '0')}
            </span>
            <span>
              DIA {yearProg.dayOfYear}/{yearProg.totalDays} ({yearProg.percent}%)
            </span>
          </div>
          <div className="binder-index-body">
            <div style={{ minWidth: 0, flex: '1 1 260px' }}>
              <h2 style={{ fontSize: '22px', fontWeight: 800, lineHeight: 1.2 }}>
                {formatDateLongPT(today)}
              </h2>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: '13.5px',
                  color: 'var(--text-secondary)',
                  fontStyle: 'italic',
                }}
              >
                &ldquo;{state.yearTheme}&rdquo;
              </p>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                flex: '0 1 300px',
                justifyContent: 'flex-end',
              }}
            >
              <div style={{ minWidth: '170px', flex: 1 }}>
                <div
                  className="binder-mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    marginBottom: '5px',
                    fontWeight: 700,
                  }}
                >
                  <span>ANO {activeYear}</span>
                  <span>{yearProg.percent}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${yearProg.percent}%` }} />
                </div>
              </div>
              <button
                className={`btn btn-sm ${showWidgetMenu ? 'btn-primary' : ''}`}
                onClick={() => setShowWidgetMenu((v) => !v)}
              >
                <SlidersHorizontal size={14} /> Blocos
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, rgba(79,70,229,0.12), rgba(14,165,233,0.10))',
            borderColor: 'rgba(99,102,241,0.28)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <div className="badge badge-accent" style={{ marginBottom: '6px' }}>
              <Sparkles size={12} /> Foco {activeYear} • Semana {weekNum}
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>{state.yearTheme}</h2>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
              {formatDateLongPT(today)}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ minWidth: '200px', flex: '0 1 240px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  marginBottom: '6px',
                  fontWeight: 600,
                }}
              >
                <span>Progresso de {activeYear}</span>
                <span>
                  Dia {yearProg.dayOfYear}/{yearProg.totalDays} ({yearProg.percent}%)
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${yearProg.percent}%` }} />
              </div>
            </div>

            <button
              className={`btn btn-sm ${showWidgetMenu ? 'btn-primary' : ''}`}
              onClick={() => setShowWidgetMenu((v) => !v)}
            >
              <SlidersHorizontal size={14} /> Blocos
            </button>
          </div>
        </div>
      )}

      {/* Painel discreto de mostrar/ocultar blocos */}
      {showWidgetMenu && (
        <div
          className="card"
          style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', padding: '12px 16px' }}
        >
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Exibir no Dashboard:
          </span>
          {WIDGET_OPTIONS.map((w) => {
            const active = isVisible(w.id);
            return (
              <button
                key={w.id}
                className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                onClick={() => onToggleWidget(w.id)}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Alertas discretos */}
      {alerts.length > 0 && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {alerts.map((al, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 14px',
                borderRadius: '10px',
                background: 'var(--warning-soft)',
                border: '1px solid var(--warning)',
                fontSize: '12.5px',
                flex: '1 1 260px',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 500 }}>
                <AlertCircle size={15} color="var(--warning)" /> {al.text}
              </span>
              <button className="btn btn-sm" onClick={() => onNavigate(al.target)}>
                {al.actionLabel}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid-4">
        <div className="card">
          <div className="stat-label">Tarefas de Hoje</div>
          <div className="stat-value">
            {completedToday}/{todayTasks.length}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Semana: {weekTasksDone}/{weekTasks.length} concluídas
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Hábitos (Hoje / Semana)</div>
          <div className="stat-value">
            {habitsDoneToday}/{state.habits.length}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Consistência semanal: {weeklyHabitPct}%
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Saldo do Mês</div>
          <div
            className="stat-value"
            style={{ color: monthBalance >= 0 ? 'var(--success)' : 'var(--danger)' }}
          >
            {formatCurrency(monthBalance, currency, locale)}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Gastos: {formatCurrency(monthExpense, currency, locale)}
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Metas Ativas • Projetos</div>
          <div className="stat-value">
            {activeGoals.length} • {activeProjects.length}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {doneGoalsCount} meta(s) concluída(s)
          </div>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid-2">
        {/* Coluna Esquerda: Atrasadas + Hoje/Top 3 + Hábitos + Projetos */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {isVisible('overdue') && overdueTasks.length > 0 && (
            <div className="card" style={{ borderColor: 'var(--warning)' }}>
              <div className="card-header">
                <div className="card-title">
                  <AlertCircle size={16} color="var(--warning)" /> Tarefas Atrasadas ({overdueTasks.length})
                </div>
                <button className="btn btn-sm" onClick={() => onNavigate('planning')}>
                  Revisar
                </button>
              </div>
              <div className="list-stack">
                {overdueTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    className="list-row"
                    style={{
                      borderLeft:
                        task.priority === 'high' ? '3px solid var(--danger)' : undefined,
                      paddingLeft: task.priority === 'high' ? '10px' : undefined,
                    }}
                  >
                    <button
                      onClick={() => onToggleTask(task.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        flex: 1,
                        padding: 0,
                      }}
                    >
                      <Circle size={16} color="var(--warning)" />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600 }}>{task.title}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          De {formatDateShortPT(task.date)}
                        </div>
                      </div>
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        className={getPriorityBadgeClass(task.priority)}
                        style={{ cursor: 'pointer' }}
                        title="Clique para alternar prioridade"
                        onClick={() =>
                          onUpdateTask(task.id, { priority: cycleTaskPriority(task.priority) })
                        }
                      >
                        {getPriorityLabel(task.priority)}
                      </button>
                      <button
                        className="btn btn-sm"
                        title="Mover para hoje"
                        onClick={() => onMoveTaskToToday(task.id)}
                      >
                        Hoje <ArrowRight size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isVisible('todayTasks') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">Top 3 & Tarefas de Hoje</div>
                <button className="btn btn-sm" onClick={() => onNavigate('planning')}>
                  Ver todas
                </button>
              </div>

              <form
                onSubmit={handleQuickAdd}
                style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}
              >
                <input
                  className="input"
                  style={{ flex: '2 1 180px' }}
                  placeholder="Adicionar tarefa para hoje..."
                  value={quickTask}
                  onChange={(e) => setQuickTask(e.target.value)}
                />
                <select
                  className="select"
                  style={{ flex: '0 1 108px' }}
                  value={quickPriority}
                  onChange={(e) => setQuickPriority(e.target.value as TaskItem['priority'])}
                  aria-label="Prioridade"
                >
                  <option value="high">Alta</option>
                  <option value="medium">Média</option>
                  <option value="low">Baixa</option>
                </select>
                <button type="submit" className="btn btn-primary" aria-label="Adicionar tarefa">
                  <Plus size={16} />
                </button>
              </form>

              {todayTasks.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '8px 0' }}>
                  Sem tarefas agendadas para {formatDateShortPT(today)}. Adicione acima, puxe das
                  próximas abaixo ou use <code>Ctrl+K</code>.
                </div>
              ) : (
                <div className="list-stack">
                  {top3Today.length > 0 && (
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--accent-text)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        paddingBottom: '4px',
                      }}
                    >
                      <Star size={12} fill="var(--warning)" color="var(--warning)" /> Top 3 Prioridades
                    </div>
                  )}
                  {todayTasks.map((task) => {
                    const projName = getProjectName(task.projectId);
                    return (
                      <div
                        key={task.id}
                        className="list-row"
                        style={{
                          borderLeft:
                            !task.done && task.priority === 'high'
                              ? '3px solid var(--danger)'
                              : undefined,
                          paddingLeft:
                            !task.done && task.priority === 'high' ? '10px' : undefined,
                        }}
                      >
                        <button
                          onClick={() => onToggleTask(task.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: 1,
                            padding: 0,
                          }}
                        >
                          {task.done ? (
                            <CheckCircle2 size={18} color="var(--success)" />
                          ) : (
                            <Circle size={18} color="var(--text-secondary)" />
                          )}
                          <div>
                            <div
                              style={{
                                fontSize: '13.5px',
                                fontWeight: task.priority === 'high' && !task.done ? 700 : 500,
                                textDecoration: task.done ? 'line-through' : 'none',
                                color: task.done ? 'var(--text-secondary)' : 'var(--text)',
                              }}
                            >
                              {task.title}
                            </div>
                            {projName && (
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                {projName}
                              </div>
                            )}
                          </div>
                        </button>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          {task.isTop3 && <span className="badge badge-accent">Top 3</span>}
                          <button
                            type="button"
                            className={getPriorityBadgeClass(task.priority)}
                            style={{ cursor: 'pointer' }}
                            title="Clique para alternar prioridade (Baixa → Média → Alta)"
                            onClick={() =>
                              onUpdateTask(task.id, {
                                priority: cycleTaskPriority(task.priority),
                              })
                            }
                          >
                            {getPriorityLabel(task.priority)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {isVisible('upcomingTasks') && upcomingAndInboxTasks.length > 0 && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  Próximas & Inbox ({upcomingAndInboxTasks.length})
                </div>
                <button className="btn btn-sm" onClick={() => onNavigate('planning')}>
                  Lista geral
                </button>
              </div>
              <div className="list-stack">
                {upcomingAndInboxTasks.slice(0, 6).map((task) => {
                  const projName = getProjectName(task.projectId);
                  return (
                    <div
                      key={task.id}
                      className="list-row"
                      style={{
                        borderLeft:
                          task.priority === 'high' ? '3px solid var(--danger)' : undefined,
                        paddingLeft: task.priority === 'high' ? '10px' : undefined,
                      }}
                    >
                      <button
                        onClick={() => onToggleTask(task.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          textAlign: 'left',
                          flex: 1,
                          padding: 0,
                        }}
                      >
                        <Circle size={17} color="var(--text-secondary)" />
                        <div>
                          <div
                            style={{
                              fontSize: '13.5px',
                              fontWeight: task.priority === 'high' ? 700 : 500,
                            }}
                          >
                            {task.title}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {formatRelativeTaskDate(task.date, today)}
                            {projName ? ` • ${projName}` : ''}
                          </div>
                        </div>
                      </button>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          className={getPriorityBadgeClass(task.priority)}
                          style={{ cursor: 'pointer' }}
                          title="Clique para alternar prioridade"
                          onClick={() =>
                            onUpdateTask(task.id, {
                              priority: cycleTaskPriority(task.priority),
                            })
                          }
                        >
                          {getPriorityLabel(task.priority)}
                        </button>
                        <button
                          className="btn btn-sm"
                          title="Trazer para hoje"
                          onClick={() => onMoveTaskToToday(task.id)}
                        >
                          Hoje
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isVisible('habits') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">Hábitos de Hoje</div>
                <button className="btn btn-sm" onClick={() => onNavigate('habits')}>
                  Rastreador
                </button>
              </div>
              <div className="list-stack">
                {state.habits.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '8px 0' }}>
                    Nenhum hábito cadastrado ainda. Adicione seus hábitos na aba{' '}
                    <strong>Hábitos</strong>.
                  </div>
                ) : (
                  state.habits.map((habit) => {
                    const isDone = !!habit.logs[today];
                    return (
                      <div key={habit.id} className="list-row">
                        <button
                          onClick={() => onToggleHabitToday(habit.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            flex: 1,
                            padding: 0,
                            textAlign: 'left',
                          }}
                        >
                          <span
                            style={{
                              width: '18px',
                              height: '18px',
                              borderRadius: '6px',
                              border: `2px solid ${habit.color}`,
                              background: isDone ? habit.color : 'transparent',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              fontSize: '11px',
                              fontWeight: 700,
                            }}
                          >
                            {isDone ? '✓' : ''}
                          </span>
                          <span style={{ fontSize: '13.5px', fontWeight: 500 }}>{habit.name}</span>
                        </button>
                        <span className="badge">
                          {habit.period === 'morning'
                            ? 'Manhã'
                            : habit.period === 'afternoon'
                            ? 'Tarde'
                            : 'Noite'}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {isVisible('activeProjects') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Briefcase size={16} color="var(--accent)" /> Projetos Ativos
                </div>
                <button className="btn btn-sm" onClick={() => onNavigate('projects')}>
                  Ver todos
                </button>
              </div>
              <div className="list-stack">
                {activeProjects.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Nenhum projeto em andamento.
                  </div>
                ) : (
                  activeProjects.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="list-row"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{p.title}</span>
                        <span className="badge badge-accent">{p.progress}%</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Próximo passo: {p.nextStep}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Coluna Direita: Google Calendar + Gmail + Metas do Trimestre + Próximas Datas */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {isVisible('googleCalendar') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Calendar size={16} color="var(--accent)" /> Google Calendar
                </div>
                {state.googleConfig.clientId ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {state.googleConfig.lastSyncedAt && (
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {googleAutoSyncActive ? 'Auto • ' : ''}
                        {state.googleConfig.lastSyncedAt}
                      </span>
                    )}
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={onSyncGoogle}
                      disabled={googleLoading}
                    >
                      <RefreshCw size={13} />
                      {googleLoading
                        ? 'Sincronizando...'
                        : googleNeedsReconnect
                        ? 'Renovar'
                        : 'Atualizar'}
                    </button>
                  </div>
                ) : (
                  <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
                    <Settings size={13} /> Configurar
                  </button>
                )}
              </div>

              {googleNeedsReconnect && !googleError && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '8px 12px',
                    marginBottom: '12px',
                    borderRadius: '10px',
                    background: 'rgba(99,102,241,0.10)',
                    border: '1px solid rgba(99,102,241,0.28)',
                    fontSize: '12px',
                  }}
                >
                  <span>
                    Exibindo últimos dados salvos. Clique em <strong>Renovar</strong> para atualizar
                    com o Google.
                  </span>
                </div>
              )}

              {googleError && (
                <div
                  className="badge badge-danger"
                  style={{ padding: '10px', borderRadius: '10px', marginBottom: '12px' }}
                >
                  {googleError}
                </div>
              )}

              {!state.googleConfig.clientId ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Conecte sua conta Google para visualizar seus próximos compromissos e reuniões
                  direto aqui no Dashboard.
                  <div style={{ marginTop: '10px' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => onNavigate('settings')}
                    >
                      Configurar Google Calendar & Gmail
                    </button>
                  </div>
                </div>
              ) : calendarEvents.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {googleLoading
                    ? 'Sincronizando seus compromissos...'
                    : googleAutoSyncActive
                    ? 'Nenhum compromisso encontrado nos próximos 14 dias.'
                    : 'Clique em Atualizar para conectar e sincronizar seus compromissos dos próximos 14 dias.'}
                </div>
              ) : (
                <div className="list-stack">
                  {calendarEvents.map((ev) => (
                    <div key={ev.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{ev.summary}</div>
                        <div
                          style={{
                            fontSize: '12px',
                            color: 'var(--text-secondary)',
                            marginTop: '3px',
                          }}
                        >
                          {formatEventDay(ev.start, locale)} • {formatEventTime(ev.start, locale)}
                          {ev.location ? ` • ${ev.location}` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {ev.hangoutLink && (
                          <a
                            href={ev.hangoutLink}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm"
                            title="Entrar na reunião"
                          >
                            <Video size={13} />
                          </a>
                        )}
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm"
                            title="Abrir no Google Calendar"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isVisible('gmail') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Mail size={16} color="var(--accent)" /> Últimos E-mails Importantes (Gmail)
                </div>
                {state.googleConfig.userEmail && (
                  <span className="badge badge-success">{state.googleConfig.userEmail}</span>
                )}
              </div>

              {!state.googleConfig.clientId ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Ao conectar sua conta Google, seus e-mails importantes e da caixa principal
                  aparecerão aqui em modo somente leitura.
                </div>
              ) : gmailMessages.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {googleLoading
                    ? 'Sincronizando seus e-mails...'
                    : googleAutoSyncActive
                    ? 'Nenhum e-mail importante encontrado na caixa principal.'
                    : 'Nenhum e-mail carregado ainda. Clique em Atualizar no card do Google acima.'}
                </div>
              ) : (
                <div className="list-stack">
                  {gmailMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="list-row"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '8px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '13px',
                            fontWeight: 700,
                            minWidth: 0,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {msg.subject}
                        </span>
                        {msg.isUnread && (
                          <span className="badge badge-accent" style={{ flexShrink: 0 }}>
                            Não lido
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        De: {msg.from}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--text-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {msg.snippet}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isVisible('quarterGoals') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Target size={16} color="var(--accent)" /> Metas Ativas
                </div>
                <button className="btn btn-sm" onClick={() => onNavigate('goals')}>
                  Gerenciar
                </button>
              </div>
              <div className="list-stack">
                {activeGoals.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Sem metas em andamento. Crie suas metas na aba <strong>Metas & Revisão</strong>.
                  </div>
                ) : (
                  activeGoals.slice(0, 4).map((g) => (
                    <div
                      key={g.id}
                      className="list-row"
                      style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600 }}>{g.title}</span>
                        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                          {g.targetDate && (
                            <span className="badge">{formatDateShortPT(g.targetDate)}</span>
                          )}
                          <span className="badge badge-accent">{g.progress}%</span>
                        </div>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${g.progress}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {isVisible('upcomingDates') && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Calendar size={16} /> Próximas Datas
                </div>
                <button className="btn btn-sm" onClick={() => onNavigate('planning')}>
                  Gerenciar
                </button>
              </div>
              <div className="list-stack">
                {upcomingDates.map((item) => (
                  <div key={item.id} className="list-row">
                    <span style={{ fontSize: '13px', fontWeight: 600 }}>{item.title}</span>
                    <span className="badge badge-accent">{formatDateShortPT(item.date)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
