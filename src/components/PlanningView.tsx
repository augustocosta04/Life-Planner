import React, { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Inbox,
  ListTodo,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ImportantDate, PlannerState, TaskItem } from '../types/planner';
import {
  formatDateShortPT,
  getISOWeekNumber,
  getMondayOfWeek,
  getPortugalHolidays,
  getTodayISO,
  getWeekDates,
  getYearFromISO,
  shiftDays,
  WEEKDAYS_SHORT_PT,
} from '../utils/dates2027';
import {
  cycleTaskPriority,
  formatRelativeTaskDate,
  getPriorityBadgeClass,
  getPriorityLabel,
  sortTasks,
} from '../utils/tasks';

interface PlanningViewProps {
  state: PlannerState;
  onSelectDate: (iso: string) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onToggleTask: (id: string) => void;
  onToggleTop3: (id: string) => void;
  onToggleArchiveTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onMoveTaskToDate: (id: string, date: string) => void;
  onUpdateWeeklyNote: (weekStart: string, note: string) => void;
  onAddImportantDate: (item: Omit<ImportantDate, 'id'>) => void;
  onDeleteImportantDate: (id: string) => void;
}

type ListFilter = 'open' | 'high' | 'next7' | 'inbox' | 'done';

export const PlanningView: React.FC<PlanningViewProps> = ({
  state,
  onSelectDate,
  onAddTask,
  onUpdateTask,
  onToggleTask,
  onToggleTop3,
  onToggleArchiveTask,
  onDeleteTask,
  onMoveTaskToDate,
  onUpdateWeeklyNote,
  onAddImportantDate,
  onDeleteImportantDate,
}) => {
  const weekStart = getMondayOfWeek(state.selectedDate);
  const weekDates = getWeekDates(state.selectedDate);
  const weekNum = getISOWeekNumber(state.selectedDate);
  const activeYear = getYearFromISO(state.selectedDate);
  const todayISO = getTodayISO();
  const allImportantDates = [...getPortugalHolidays(activeYear), ...state.importantDates];

  const [viewMode, setViewMode] = useState<'week' | 'list'>('week');
  const [listFilter, setListFilter] = useState<ListFilter>('open');

  // Nova tarefa
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState<string>(state.selectedDate);
  const [newTaskPriority, setNewTaskPriority] = useState<TaskItem['priority']>('medium');
  const [newTaskProjectId, setNewTaskProjectId] = useState('');
  const [newTaskGoalId, setNewTaskGoalId] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Edição inline de tarefa
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPriority, setEditPriority] = useState<TaskItem['priority']>('medium');

  // Nova data importante
  const [dateTitle, setDateTitle] = useState('');
  const [dateValue, setDateValue] = useState(state.selectedDate);
  const [dateKind, setDateKind] = useState<ImportantDate['kind']>('birthday');

  const activeProjects = state.projects.filter((p) => !p.archived);
  const activeGoals = state.goals.filter((g) => !g.archived && !g.done);

  const visibleTasks = state.tasks.filter((t) => (showArchived ? true : !t.archived));
  const openTasksCount = visibleTasks.filter((t) => !t.done).length;
  const highPriorityOpenCount = visibleTasks.filter(
    (t) => !t.done && t.priority === 'high'
  ).length;
  const archivedCount = state.tasks.filter((t) => t.archived).length;
  const inboxTasks = sortTasks(visibleTasks.filter((t) => t.date === 'inbox'));

  const getProjectName = (id?: string) => state.projects.find((p) => p.id === id)?.title;
  const getGoalName = (id?: string) => state.goals.find((g) => g.id === id)?.title;

  const startEditing = (task: TaskItem) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDate(task.date);
    setEditPriority(task.priority);
  };

  const saveEditing = (taskId: string) => {
    if (!editTitle.trim()) return;
    onUpdateTask(taskId, {
      title: editTitle.trim(),
      date: editDate || 'inbox',
      priority: editPriority,
    });
    setEditingTaskId(null);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask({
      title: newTaskTitle.trim(),
      date: newTaskDate,
      priority: newTaskPriority,
      done: false,
      isTop3: false,
      projectId: newTaskProjectId || undefined,
      goalId: newTaskGoalId || undefined,
    });
    setNewTaskTitle('');
    setNewTaskProjectId('');
    setNewTaskGoalId('');
  };

  const handleAddDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateTitle.trim()) return;
    onAddImportantDate({
      title: dateTitle.trim(),
      date: dateValue,
      kind: dateKind,
    });
    setDateTitle('');
  };

  const next7Limit = shiftDays(todayISO, 7);
  const filteredGeneralTasks = sortTasks(
    visibleTasks.filter((t) => {
      if (listFilter === 'open') return !t.done;
      if (listFilter === 'high') return !t.done && t.priority === 'high';
      if (listFilter === 'next7') {
        return !t.done && t.date !== 'inbox' && t.date >= todayISO && t.date <= next7Limit;
      }
      if (listFilter === 'inbox') return !t.done && t.date === 'inbox';
      return t.done;
    })
  );

  const renderTaskRow = (task: TaskItem, showDateBadge: boolean) => {
    const linkedProj = getProjectName(task.projectId);
    const linkedGoal = getGoalName(task.goalId);
    const isEditing = editingTaskId === task.id;
    const isOverdue = !task.done && task.date !== 'inbox' && task.date < todayISO;

    if (isEditing) {
      return (
        <div
          key={task.id}
          className="list-row"
          style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}
        >
          <input
            autoFocus
            className="input"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveEditing(task.id);
              if (e.key === 'Escape') setEditingTaskId(null);
            }}
          />
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="date"
              className="input"
              style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
              value={editDate === 'inbox' ? '' : editDate}
              onChange={(e) => setEditDate(e.target.value || 'inbox')}
            />
            <button
              type="button"
              className={`btn btn-sm ${editDate === 'inbox' ? 'btn-primary' : ''}`}
              onClick={() => setEditDate('inbox')}
            >
              Inbox
            </button>
            <button
              type="button"
              className={`btn btn-sm ${editDate === todayISO ? 'btn-primary' : ''}`}
              onClick={() => setEditDate(todayISO)}
            >
              Hoje
            </button>
            <select
              className="select"
              style={{ width: 'auto', padding: '5px 8px', fontSize: '12px' }}
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as TaskItem['priority'])}
            >
              <option value="high">Alta</option>
              <option value="medium">Média</option>
              <option value="low">Baixa</option>
            </select>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => saveEditing(task.id)}
              >
                <Check size={13} /> Salvar
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setEditingTaskId(null)}
              >
                <X size={13} />
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        key={task.id}
        className="list-row"
        style={{
          padding: '9px 10px',
          opacity: task.archived ? 0.6 : 1,
          borderLeft:
            !task.done && task.priority === 'high' ? '3px solid var(--danger)' : undefined,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <button
            onClick={() => onToggleTask(task.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              width: '100%',
              padding: 0,
              textAlign: 'left',
            }}
          >
            {task.done ? (
              <CheckCircle2 size={16} color="var(--success)" />
            ) : (
              <Circle size={16} color="var(--text-secondary)" />
            )}
            <span
              style={{
                fontSize: '13.5px',
                fontWeight: !task.done && task.priority === 'high' ? 700 : 500,
                textDecoration: task.done ? 'line-through' : 'none',
                color: task.done ? 'var(--text-secondary)' : 'var(--text)',
              }}
            >
              {task.title}
            </span>
          </button>

          <div
            style={{
              display: 'flex',
              gap: '5px',
              flexWrap: 'wrap',
              alignItems: 'center',
              marginTop: '5px',
              paddingLeft: '24px',
            }}
          >
            <button
              type="button"
              className={getPriorityBadgeClass(task.priority)}
              style={{ cursor: 'pointer' }}
              title="Clique para alternar prioridade (Baixa → Média → Alta)"
              onClick={() =>
                onUpdateTask(task.id, { priority: cycleTaskPriority(task.priority) })
              }
            >
              {getPriorityLabel(task.priority)}
            </button>
            {showDateBadge && (
              <span className={`badge ${isOverdue ? 'badge-danger' : 'badge-accent'}`}>
                {isOverdue
                  ? `Atrasada • ${formatDateShortPT(task.date)}`
                  : formatRelativeTaskDate(task.date, todayISO)}
              </span>
            )}
            {linkedProj && <span className="badge">{linkedProj}</span>}
            {linkedGoal && <span className="badge badge-accent">{linkedGoal}</span>}
            {task.archived && <span className="badge">Arquivada</span>}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
          <button
            className="btn btn-sm"
            style={{ padding: '4px' }}
            title="Marcar como Top 3"
            onClick={() => onToggleTop3(task.id)}
          >
            <Star
              size={13}
              fill={task.isTop3 ? 'var(--warning)' : 'none'}
              color={task.isTop3 ? 'var(--warning)' : 'var(--text-secondary)'}
            />
          </button>
          <button
            className="btn btn-sm"
            style={{ padding: '4px' }}
            title="Editar texto, data ou prioridade"
            onClick={() => startEditing(task)}
          >
            <Pencil size={13} />
          </button>
          <button
            className="btn btn-sm"
            style={{ padding: '4px' }}
            title={task.archived ? 'Restaurar tarefa' : 'Arquivar tarefa'}
            onClick={() => onToggleArchiveTask(task.id)}
          >
            {task.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
          </button>
          <button
            className="btn btn-sm btn-danger"
            style={{ padding: '4px' }}
            title="Excluir tarefa"
            onClick={() => onDeleteTask(task.id)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Alternador Visão Semana <-> Lista Geral + Navegação */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${viewMode === 'week' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('week')}
          >
            <CalendarDays size={14} /> Visão Semana
          </button>
          <button
            className={`btn btn-sm ${viewMode === 'list' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <ListTodo size={14} /> Lista Geral ({openTasksCount})
          </button>

          {viewMode === 'week' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '4px' }}>
              <button
                className="btn btn-sm"
                onClick={() => onSelectDate(shiftDays(state.selectedDate, -7))}
                aria-label="Semana anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px' }}>
                  Semana {weekNum} • {formatDateShortPT(weekDates[0])} –{' '}
                  {formatDateShortPT(weekDates[6])}
                </div>
              </div>
              <button
                className="btn btn-sm"
                onClick={() => onSelectDate(shiftDays(state.selectedDate, 7))}
                aria-label="Próxima semana"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {archivedCount > 0 && (
            <button
              className={`btn btn-sm ${showArchived ? 'btn-primary' : ''}`}
              onClick={() => setShowArchived((v) => !v)}
            >
              <Archive size={14} />
              {showArchived ? 'Ocultar arquivadas' : `Arquivadas (${archivedCount})`}
            </button>
          )}
          <input
            type="date"
            className="input"
            style={{ width: 'auto' }}
            value={state.selectedDate}
            onChange={(e) => {
              if (e.target.value) {
                onSelectDate(e.target.value);
                setNewTaskDate(e.target.value);
              }
            }}
          />
        </div>
      </div>

      {/* Formulário Nova Tarefa (aceita qualquer data, Hoje, Amanhã ou Inbox) */}
      <form
        onSubmit={handleAddTask}
        className="card"
        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          className="input"
          style={{ flex: '2 1 220px' }}
          placeholder="Nova tarefa..."
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
        />
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${newTaskDate === todayISO ? 'btn-primary' : ''}`}
            onClick={() => setNewTaskDate(todayISO)}
          >
            Hoje
          </button>
          <button
            type="button"
            className={`btn btn-sm ${newTaskDate === shiftDays(todayISO, 1) ? 'btn-primary' : ''}`}
            onClick={() => setNewTaskDate(shiftDays(todayISO, 1))}
          >
            Amanhã
          </button>
          <button
            type="button"
            className={`btn btn-sm ${newTaskDate === 'inbox' ? 'btn-primary' : ''}`}
            onClick={() => setNewTaskDate('inbox')}
          >
            Inbox
          </button>
          <input
            type="date"
            className="input"
            style={{ width: 'auto' }}
            value={newTaskDate === 'inbox' ? '' : newTaskDate}
            onChange={(e) => setNewTaskDate(e.target.value || 'inbox')}
          />
        </div>
        <select
          className="select"
          style={{ flex: '0 1 125px' }}
          value={newTaskPriority}
          onChange={(e) => setNewTaskPriority(e.target.value as 'high' | 'medium' | 'low')}
        >
          <option value="high">Prioridade Alta</option>
          <option value="medium">Prioridade Média</option>
          <option value="low">Prioridade Baixa</option>
        </select>
        {activeProjects.length > 0 && (
          <select
            className="select"
            style={{ flex: '1 1 150px' }}
            value={newTaskProjectId}
            onChange={(e) => setNewTaskProjectId(e.target.value)}
          >
            <option value="">Projeto (opcional)</option>
            {activeProjects.map((p) => (
              <option key={p.id} value={p.id}>
                Projeto: {p.title}
              </option>
            ))}
          </select>
        )}
        {activeGoals.length > 0 && (
          <select
            className="select"
            style={{ flex: '1 1 150px' }}
            value={newTaskGoalId}
            onChange={(e) => setNewTaskGoalId(e.target.value)}
          >
            <option value="">Meta (opcional)</option>
            {activeGoals.map((g) => (
              <option key={g.id} value={g.id}>
                Meta: {g.title}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Adicionar
        </button>
      </form>

      {viewMode === 'list' ? (
        /* MODO LISTA GERAL DE TAREFAS */
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <ListTodo size={16} /> Todas as Tarefas
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                className={`btn btn-sm ${listFilter === 'open' ? 'btn-primary' : ''}`}
                onClick={() => setListFilter('open')}
              >
                Pendentes ({openTasksCount})
              </button>
              <button
                className={`btn btn-sm ${listFilter === 'high' ? 'btn-primary' : ''}`}
                onClick={() => setListFilter('high')}
              >
                Alta Prioridade ({highPriorityOpenCount})
              </button>
              <button
                className={`btn btn-sm ${listFilter === 'next7' ? 'btn-primary' : ''}`}
                onClick={() => setListFilter('next7')}
              >
                Próximos 7 dias
              </button>
              <button
                className={`btn btn-sm ${listFilter === 'inbox' ? 'btn-primary' : ''}`}
                onClick={() => setListFilter('inbox')}
              >
                Inbox ({inboxTasks.filter((t) => !t.done).length})
              </button>
              <button
                className={`btn btn-sm ${listFilter === 'done' ? 'btn-primary' : ''}`}
                onClick={() => setListFilter('done')}
              >
                Concluídas
              </button>
            </div>
          </div>

          <div className="list-stack">
            {filteredGeneralTasks.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '12px 0' }}>
                Nenhuma tarefa neste filtro.
              </div>
            ) : (
              filteredGeneralTasks.map((task) => renderTaskRow(task, true))
            )}
          </div>
        </div>
      ) : (
        /* MODO SEMANA */
        <>
          <div className="grid-3">
            {weekDates.map((iso, idx) => {
              const dayTasks = sortTasks(visibleTasks.filter((t) => t.date === iso));
              const isSelected = iso === state.selectedDate;
              const dayHoliday = allImportantDates.find((d) => d.date === iso);
              return (
                <div
                  key={iso}
                  className="card"
                  style={{
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                    }}
                    onClick={() => {
                      onSelectDate(iso);
                      setNewTaskDate(iso);
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>
                        {WEEKDAYS_SHORT_PT[idx]} • {formatDateShortPT(iso)}
                      </div>
                      {dayHoliday && (
                        <div
                          style={{
                            fontSize: '11px',
                            color: 'var(--accent-text)',
                            fontWeight: 600,
                          }}
                        >
                          {dayHoliday.title}
                        </div>
                      )}
                    </div>
                    {isSelected && <span className="badge badge-accent">Ativo</span>}
                  </div>

                  <div className="list-stack">
                    {dayTasks.length === 0 ? (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        Sem tarefas
                      </div>
                    ) : (
                      dayTasks.map((task) => renderTaskRow(task, false))
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inbox + Notas da Semana */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Inbox size={16} /> Inbox — Sem Data ({inboxTasks.length})
                </div>
              </div>
              <div className="list-stack">
                {inboxTasks.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Inbox vazia. Tudo agendado!
                  </div>
                ) : (
                  inboxTasks.map((task) => (
                    <div key={task.id}>
                      {renderTaskRow(task, false)}
                      <div style={{ paddingLeft: '34px', paddingBottom: '6px' }}>
                        <button
                          className="btn btn-sm"
                          onClick={() => onMoveTaskToDate(task.id, state.selectedDate)}
                        >
                          Agendar para {formatDateShortPT(state.selectedDate)}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">Notas & Reflexão da Semana {weekNum}</div>
              </div>
              <textarea
                className="textarea"
                rows={5}
                placeholder="Anote prioridades da semana, aprendizados ou lembretes..."
                value={state.weeklyNotes[weekStart] || ''}
                onChange={(e) => onUpdateWeeklyNote(weekStart, e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {/* Datas Importantes & Feriados */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <CalendarPlus size={16} /> Datas Importantes & Feriados ({activeYear})
          </div>
        </div>
        <form
          onSubmit={handleAddDate}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}
        >
          <input
            className="input"
            style={{ flex: '2 1 200px' }}
            placeholder="Ex: Aniversário, Viagem, Prazo..."
            value={dateTitle}
            onChange={(e) => setDateTitle(e.target.value)}
          />
          <input
            type="date"
            className="input"
            style={{ flex: '1 1 150px' }}
            value={dateValue}
            onChange={(e) => setDateValue(e.target.value)}
          />
          <select
            className="select"
            style={{ flex: '0 1 140px' }}
            value={dateKind}
            onChange={(e) => setDateKind(e.target.value as ImportantDate['kind'])}
          >
            <option value="birthday">Aniversário</option>
            <option value="travel">Viagem</option>
            <option value="deadline">Prazo</option>
            <option value="holiday">Feriado</option>
          </select>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Adicionar
          </button>
        </form>

        <div className="grid-3">
          {allImportantDates
            .filter((d) => d.date.startsWith(String(activeYear)) || !d.id.startsWith('h-'))
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((d) => (
              <div key={d.id} className="list-row">
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{d.title}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    {formatDateShortPT(d.date)} • {d.kind}
                  </div>
                </div>
                {!d.id.startsWith('h-') && (
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => onDeleteImportantDate(d.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
