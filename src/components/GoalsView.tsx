import React, { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  CheckCircle2,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import type { GoalItem, MonthlyReview, PlannerState } from '../types/planner';
import { formatDateShortPT, getYearFromISO, MONTHS_PT } from '../utils/dates2027';

interface GoalsViewProps {
  state: PlannerState;
  onAddGoal: (goal: Omit<GoalItem, 'id'>) => void;
  onUpdateGoalProgress: (id: string, progress: number) => void;
  onToggleArchiveGoal: (id: string) => void;
  onDeleteGoal: (id: string) => void;
  onUpdateMonthlyReview: (reviewKey: string, review: MonthlyReview) => void;
}

function daysUntil(fromISO: string, targetISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number);
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const fromUTC = Date.UTC(fy, fm - 1, fd);
  const targetUTC = Date.UTC(ty, tm - 1, td);
  return Math.round((targetUTC - fromUTC) / 86_400_000);
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  state,
  onAddGoal,
  onUpdateGoalProgress,
  onToggleArchiveGoal,
  onDeleteGoal,
  onUpdateMonthlyReview,
}) => {
  const activeYear = getYearFromISO(state.selectedDate);
  const [filter, setFilter] = useState<'active' | 'done' | 'all'>('active');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('Carreira');
  const [targetDate, setTargetDate] = useState('');
  const [keyResult, setKeyResult] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const initialMonth = Math.max(0, Math.min(11, Number(state.selectedDate.slice(5, 7)) - 1));
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);

  const reviewKey = `${activeYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const currentReview: MonthlyReview = state.monthlyReviews[reviewKey] || {
    year: activeYear,
    month: selectedMonth,
    wins: '',
    challenges: '',
    adjustments: '',
    highlightMemory: '',
    rating: 8,
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddGoal({
      title: title.trim(),
      area,
      year: targetDate ? getYearFromISO(targetDate) : activeYear,
      targetDate: targetDate || undefined,
      keyResult: keyResult.trim() || 'Acompanhamento livre',
      progress: 0,
      done: false,
    });
    setTitle('');
    setKeyResult('');
    setTargetDate('');
  };

  const archivedGoalsCount = state.goals.filter((g) => g.archived).length;
  const visibleGoals = state.goals.filter((g) => (showArchived ? true : !g.archived));
  const filteredGoals = visibleGoals
    .filter((g) => {
      if (filter === 'active') return !g.done;
      if (filter === 'done') return g.done;
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
      if (a.targetDate) return -1;
      if (b.targetDate) return 1;
      return 0;
    });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Nova Meta */}
      <form
        onSubmit={handleAddGoal}
        className="card"
        style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          className="input"
          style={{ flex: '2 1 220px' }}
          placeholder="Nova meta..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: '2 1 180px' }}
          placeholder="Como acompanhar / objetivo (opcional)..."
          value={keyResult}
          onChange={(e) => setKeyResult(e.target.value)}
        />
        <select
          className="select"
          style={{ flex: '0 1 130px' }}
          value={area}
          onChange={(e) => setArea(e.target.value)}
        >
          <option value="Carreira">Carreira</option>
          <option value="Finanças">Finanças</option>
          <option value="Saúde">Saúde</option>
          <option value="Estudos">Estudos</option>
          <option value="Pessoal">Pessoal</option>
        </select>
        <input
          type="date"
          className="input"
          style={{ flex: '0 1 155px' }}
          title="Prazo opcional (deixe vazio para meta sem prazo fixo)"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Adicionar Meta
        </button>
      </form>

      {/* Filtros simples */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${filter === 'active' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('active')}
        >
          Em andamento ({visibleGoals.filter((g) => !g.done).length})
        </button>
        <button
          className={`btn btn-sm ${filter === 'done' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('done')}
        >
          Concluídas ({visibleGoals.filter((g) => g.done).length})
        </button>
        <button
          className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('all')}
        >
          Todas ({visibleGoals.length})
        </button>
        {archivedGoalsCount > 0 && (
          <button
            className={`btn btn-sm ${showArchived ? 'btn-primary' : ''}`}
            onClick={() => setShowArchived((v) => !v)}
          >
            <Archive size={14} />
            {showArchived ? 'Ocultar arquivadas' : `Arquivadas (${archivedGoalsCount})`}
          </button>
        )}
      </div>

      {/* Lista de Metas */}
      {filteredGoals.length === 0 ? (
        <div className="card" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
          Nenhuma meta nesta lista. Crie uma meta acima — o prazo é opcional!
        </div>
      ) : (
        <div className="grid-2">
          {filteredGoals.map((goal) => {
            const diffDays = goal.targetDate
              ? daysUntil(state.selectedDate, goal.targetDate)
              : null;
            return (
              <div
                key={goal.id}
                className="card"
                style={{ opacity: goal.archived ? 0.65 : 1 }}
              >
                <div className="card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <Target size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
                    <span style={{ fontWeight: 700, fontSize: '15px' }}>{goal.title}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge">{goal.area}</span>
                    {goal.targetDate ? (
                      <span
                        className={`badge ${
                          goal.done
                            ? 'badge-success'
                            : diffDays !== null && diffDays < 0
                            ? 'badge-danger'
                            : diffDays !== null && diffDays <= 15
                            ? 'badge-warning'
                            : 'badge-accent'
                        }`}
                      >
                        <Calendar size={11} />
                        {formatDateShortPT(goal.targetDate)} {goal.targetDate.slice(0, 4)}
                      </span>
                    ) : (
                      <span className="badge">Sem prazo</span>
                    )}
                    <button
                      className="btn btn-sm"
                      title={goal.archived ? 'Restaurar meta' : 'Arquivar meta'}
                      onClick={() => onToggleArchiveGoal(goal.id)}
                    >
                      {goal.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteGoal(goal.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {goal.keyResult && (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    {goal.keyResult}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={goal.progress}
                    onChange={(e) => onUpdateGoalProgress(goal.id, Number(e.target.value))}
                    style={{ flex: 1 }}
                  />
                  <span
                    className={`badge ${goal.progress >= 100 ? 'badge-success' : 'badge-accent'}`}
                    style={{ minWidth: '54px', justifyContent: 'center' }}
                  >
                    {goal.progress >= 100 ? <CheckCircle2 size={12} /> : null} {goal.progress}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Revisão Mensal & Memórias */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Revisão Mensal & Memórias ({activeYear})</div>
          <select
            className="select"
            style={{ width: 'auto' }}
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
          >
            {MONTHS_PT.map((m, idx) => (
              <option key={m} value={idx}>
                {m} {activeYear}
              </option>
            ))}
          </select>
        </div>

        <div className="grid-2">
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
              Principais Conquistas do Mês
            </label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="O que deu certo..."
              value={currentReview.wins}
              onChange={(e) =>
                onUpdateMonthlyReview(reviewKey, { ...currentReview, wins: e.target.value })
              }
            />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
              Desafios & O que Ajustar
            </label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="O que travou e como melhorar no próximo mês..."
              value={currentReview.adjustments}
              onChange={(e) =>
                onUpdateMonthlyReview(reviewKey, {
                  ...currentReview,
                  adjustments: e.target.value,
                })
              }
            />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
              Memória / Destaque de {MONTHS_PT[selectedMonth]}
            </label>
            <input
              className="input"
              placeholder={`Um momento especial para lembrar no fim de ${activeYear}...`}
              value={currentReview.highlightMemory}
              onChange={(e) =>
                onUpdateMonthlyReview(reviewKey, {
                  ...currentReview,
                  highlightMemory: e.target.value,
                })
              }
            />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
              Nota do Mês: {currentReview.rating}/10
            </label>
            <input
              type="range"
              min={1}
              max={10}
              value={currentReview.rating}
              onChange={(e) =>
                onUpdateMonthlyReview(reviewKey, {
                  ...currentReview,
                  rating: Number(e.target.value),
                })
              }
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
