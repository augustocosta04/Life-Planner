import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  FileText,
  Film,
  Gift,
  GraduationCap,
  Plus,
  Search,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type {
  FinanceTransaction,
  ModuleId,
  PlannerState,
  TaskItem,
} from '../types/planner';
import {
  formatDateShortPT,
  getCurrencySymbol,
  getPortugalHolidays,
  getTodayISO,
  getYearFromISO,
} from '../utils/dates2027';

interface CommandPaletteModalProps {
  state: PlannerState;
  initialMode?: 'search' | 'quickadd';
  onClose: () => void;
  onNavigate: (mod: ModuleId, date?: string) => void;
  onAddTask: (task: Omit<TaskItem, 'id'>) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
}

interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  kind: string;
  module: ModuleId;
  date?: string;
  icon: React.ReactNode;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  state,
  initialMode = 'search',
  onClose,
  onNavigate,
  onAddTask,
  onAddTransaction,
}) => {
  const [mode, setMode] = useState<'search' | 'quickadd'>(initialMode);
  const [query, setQuery] = useState('');

  // Quick add Task
  const [quickKind, setQuickKind] = useState<'task' | 'finance'>('task');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(state.selectedDate);
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [taskTop3, setTaskTop3] = useState(false);
  const [taskProjectId, setTaskProjectId] = useState('');

  // Quick add Finance
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txCategory, setTxCategory] = useState('Alimentação');
  const [txDate, setTxDate] = useState(getTodayISO());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeProjects = state.projects.filter((p) => !p.archived);
  const currencySymbol = getCurrencySymbol(state.preferences.currency);

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchHit[] = [];
    const activeYear = getYearFromISO(state.selectedDate);

    for (const t of state.tasks) {
      if (!q || t.title.toLowerCase().includes(q) || (t.category || '').toLowerCase().includes(q)) {
        list.push({
          id: `t-${t.id}`,
          title: t.title,
          subtitle:
            t.date === 'inbox'
              ? `Inbox${t.archived ? ' • Arquivada' : ''}`
              : `${formatDateShortPT(t.date)}${t.done ? ' • Concluída' : ''}${t.archived ? ' • Arquivada' : ''}`,
          kind: 'Tarefa',
          module: 'planning',
          date: t.date === 'inbox' ? undefined : t.date,
          icon: <CheckSquare size={15} color="var(--accent)" />,
        });
      }
    }

    for (const p of state.projects) {
      if (!q || p.title.toLowerCase().includes(q) || p.nextStep.toLowerCase().includes(q)) {
        list.push({
          id: `p-${p.id}`,
          title: p.title,
          subtitle: `${p.area} • ${p.progress}%${p.archived ? ' • Arquivado' : ''}`,
          kind: 'Projeto',
          module: 'projects',
          icon: <Briefcase size={15} color="var(--accent)" />,
        });
      }
    }

    for (const g of state.goals) {
      if (!q || g.title.toLowerCase().includes(q) || g.keyResult.toLowerCase().includes(q)) {
        list.push({
          id: `g-${g.id}`,
          title: g.title,
          subtitle: `${g.targetDate ? `Até ${formatDateShortPT(g.targetDate)}` : 'Sem prazo'} • ${g.progress}%${g.archived ? ' • Arquivada' : ''}`,
          kind: 'Meta',
          module: 'goals',
          date: g.targetDate,
          icon: <Target size={15} color="var(--accent)" />,
        });
      }
    }

    for (const r of state.readings) {
      if (!q || r.title.toLowerCase().includes(q) || r.authorOrSource.toLowerCase().includes(q)) {
        list.push({
          id: `r-${r.id}`,
          title: r.title,
          subtitle: `${r.kind} • ${r.authorOrSource}`,
          kind: r.kind,
          module: 'projects',
          icon: <BookOpen size={15} color="var(--accent)" />,
        });
      }
    }

    for (const c of state.studyCourses) {
      if (!q || c.name.toLowerCase().includes(q) || c.semester.toLowerCase().includes(q)) {
        list.push({
          id: `sc-${c.id}`,
          title: c.name,
          subtitle: `${c.semester} • ${c.ects} ECTS`,
          kind: 'Faculdade',
          module: 'projects',
          icon: <GraduationCap size={15} color="var(--accent)" />,
        });
      }
    }

    for (const w of state.wishlist) {
      if (!q || w.title.toLowerCase().includes(q) || w.category.toLowerCase().includes(q)) {
        list.push({
          id: `w-${w.id}`,
          title: w.title,
          subtitle: `${w.category} • ${w.status === 'bought' ? 'Comprado' : 'Desejado'}`,
          kind: 'Wishlist',
          module: 'leisure',
          icon: <Gift size={15} color="var(--accent)" />,
        });
      }
    }

    for (const m of state.mediaItems) {
      if (
        !q ||
        m.title.toLowerCase().includes(q) ||
        (m.platform || '').toLowerCase().includes(q) ||
        (m.season || '').toLowerCase().includes(q)
      ) {
        const seasonPart =
          m.kind === 'Série' && m.season
            ? ` • ${/^\d+$/.test(m.season.trim()) ? `Temp. ${m.season.trim()}` : m.season.trim()}`
            : '';
        list.push({
          id: `m-${m.id}`,
          title: m.title,
          subtitle: `${m.kind}${seasonPart}${m.platform ? ` • ${m.platform}` : ''}`,
          kind: m.kind,
          module: 'leisure',
          icon: <Film size={15} color="var(--accent)" />,
        });
      }
    }

    for (const h of state.habits) {
      if (!q || h.name.toLowerCase().includes(q)) {
        list.push({
          id: `h-${h.id}`,
          title: h.name,
          subtitle: `Meta: ${h.targetPerWeek}x/semana`,
          kind: 'Hábito',
          module: 'habits',
          icon: <CheckSquare size={15} color={h.color} />,
        });
      }
    }

    for (const [weekStart, note] of Object.entries(state.weeklyNotes)) {
      if (note.trim() && (!q || note.toLowerCase().includes(q))) {
        list.push({
          id: `wn-${weekStart}`,
          title: note.slice(0, 70),
          subtitle: `Nota da semana de ${formatDateShortPT(weekStart)}`,
          kind: 'Nota',
          module: 'planning',
          date: weekStart,
          icon: <FileText size={15} color="var(--text-secondary)" />,
        });
      }
    }

    const allDates = [...getPortugalHolidays(activeYear), ...state.importantDates];
    for (const d of allDates) {
      if (!q || d.title.toLowerCase().includes(q) || d.date.includes(q)) {
        list.push({
          id: `d-${d.id}`,
          title: d.title,
          subtitle: formatDateShortPT(d.date),
          kind: 'Data',
          module: 'planning',
          date: d.date,
          icon: <Calendar size={15} color="var(--accent)" />,
        });
      }
    }

    return list.slice(0, 14);
  }, [query, state]);

  const handleQuickTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      title: taskTitle.trim(),
      date: taskDate,
      priority: taskPriority,
      isTop3: taskTop3,
      done: false,
      projectId: taskProjectId || undefined,
    });
    onClose();
  };

  const handleQuickFinanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(txAmount.replace(',', '.'));
    if (!txDesc.trim() || isNaN(num) || num <= 0) return;
    onAddTransaction({
      date: txDate,
      description: txDesc.trim(),
      amount: num,
      type: txType,
      category: txCategory,
    });
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(11, 15, 25, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '64px 16px 24px',
        zIndex: 100,
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Busca Global e Captura Rápida"
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '600px',
          padding: '18px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header tabs */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              className={`btn btn-sm ${mode === 'search' ? 'btn-primary' : ''}`}
              onClick={() => setMode('search')}
            >
              <Search size={14} /> Busca Global
            </button>
            <button
              className={`btn btn-sm ${mode === 'quickadd' ? 'btn-primary' : ''}`}
              onClick={() => setMode('quickadd')}
            >
              <Plus size={14} /> Captura Rápida
            </button>
          </div>
          <button className="btn btn-sm" onClick={onClose} aria-label="Fechar">
            <X size={14} />
          </button>
        </div>

        {mode === 'search' ? (
          <>
            <input
              autoFocus
              className="input"
              placeholder="Buscar tarefas, projetos, metas, livros, hábitos, datas..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />

            <div className="list-stack" style={{ maxHeight: '380px', overflowY: 'auto' }}>
              {hits.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '12px 4px' }}>
                  Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
                </div>
              ) : (
                hits.map((hit) => (
                  <button
                    key={hit.id}
                    className="list-row"
                    style={{
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                    onClick={() => {
                      onNavigate(hit.module, hit.date);
                      onClose();
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {hit.icon}
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {hit.title}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {hit.subtitle}
                        </div>
                      </div>
                    </div>
                    <span className="badge">{hit.kind}</span>
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className={`btn btn-sm ${quickKind === 'task' ? 'btn-primary' : ''}`}
                onClick={() => setQuickKind('task')}
              >
                <CheckSquare size={14} /> Nova Tarefa
              </button>
              <button
                type="button"
                className={`btn btn-sm ${quickKind === 'finance' ? 'btn-primary' : ''}`}
                onClick={() => setQuickKind('finance')}
              >
                <Wallet size={14} /> Novo Lançamento
              </button>
            </div>

            {quickKind === 'task' ? (
              <form
                onSubmit={handleQuickTaskSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <input
                  autoFocus
                  className="input"
                  placeholder="O que precisa ser feito?"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                />
                <div className="grid-2">
                  <div>
                    <label style={{ fontSize: '11.5px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                      Quando
                    </label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${taskDate === getTodayISO() ? 'btn-primary' : ''}`}
                        onClick={() => setTaskDate(getTodayISO())}
                      >
                        Hoje
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${taskDate === 'inbox' ? 'btn-primary' : ''}`}
                        onClick={() => setTaskDate('inbox')}
                      >
                        Inbox
                      </button>
                      <input
                        type="date"
                        className="input"
                        value={taskDate === 'inbox' ? '' : taskDate}
                        onChange={(e) => {
                          if (e.target.value) setTaskDate(e.target.value);
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ fontSize: '11.5px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                      Prioridade
                    </label>
                    <select
                      className="select"
                      value={taskPriority}
                      onChange={(e) => setTaskPriority(e.target.value as 'high' | 'medium' | 'low')}
                    >
                      <option value="high">Alta</option>
                      <option value="medium">Média</option>
                      <option value="low">Baixa</option>
                    </select>
                  </div>
                </div>

                {activeProjects.length > 0 && (
                  <div>
                    <label style={{ fontSize: '11.5px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                      Vincular a Projeto (opcional)
                    </label>
                    <select
                      className="select"
                      value={taskProjectId}
                      onChange={(e) => setTaskProjectId(e.target.value)}
                    >
                      <option value="">Sem vínculo</option>
                      {activeProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={taskTop3}
                    onChange={(e) => setTaskTop3(e.target.checked)}
                  />
                  Marcar como Top 3 prioridade do dia
                </label>

                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Adicionar Tarefa
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleQuickFinanceSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <input
                  autoFocus
                  className="input"
                  placeholder="Descrição (ex: Almoço, Transporte, Freelance)..."
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                />
                <div className="grid-2">
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    placeholder={`Valor (${currencySymbol})`}
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                  />
                  <input
                    type="date"
                    className="input"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                  />
                </div>
                <div className="grid-2">
                  <select
                    className="select"
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as 'expense' | 'income')}
                  >
                    <option value="expense">Despesa</option>
                    <option value="income">Receita</option>
                  </select>
                  <select
                    className="select"
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value)}
                  >
                    <option value="Alimentação">Alimentação</option>
                    <option value="Moradia">Moradia</option>
                    <option value="Transporte">Transporte</option>
                    <option value="Saúde">Saúde</option>
                    <option value="Lazer">Lazer</option>
                    <option value="Educação">Educação</option>
                    <option value="Assinaturas">Assinaturas</option>
                    <option value="Salário">Salário</option>
                    <option value="Freelance">Freelance</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Salvar Lançamento
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
