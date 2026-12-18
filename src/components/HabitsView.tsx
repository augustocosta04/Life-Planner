import React, { useState } from 'react';
import { Flame, Plus, Trash2 } from 'lucide-react';
import type { HabitItem, PeriodOfDay, PlannerState } from '../types/planner';
import {
  formatDateShortPT,
  getWeekDates,
  getYearFromISO,
  WEEKDAYS_SHORT_PT,
} from '../utils/dates2027';

interface HabitsViewProps {
  state: PlannerState;
  onAddHabit: (habit: Omit<HabitItem, 'id' | 'logs'>) => void;
  onToggleHabitLog: (habitId: string, date: string) => void;
  onDeleteHabit: (habitId: string) => void;
}

const COLORS = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#6366f1'];

export const HabitsView: React.FC<HabitsViewProps> = ({
  state,
  onAddHabit,
  onToggleHabitLog,
  onDeleteHabit,
}) => {
  const weekDates = getWeekDates(state.selectedDate);
  const activeYear = getYearFromISO(state.selectedDate);
  const [name, setName] = useState('');
  const [period, setPeriod] = useState<PeriodOfDay>('morning');
  const [target, setTarget] = useState(5);
  const [color, setColor] = useState(COLORS[0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddHabit({
      name: name.trim(),
      period,
      targetPerWeek: target,
      color,
    });
    setName('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Novo Hábito */}
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          className="input"
          style={{ flex: '2 1 220px' }}
          placeholder="Novo hábito (ex: Meditar 10 min, Ler 15 páginas)..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="select"
          style={{ flex: '0 1 130px' }}
          value={period}
          onChange={(e) => setPeriod(e.target.value as PeriodOfDay)}
        >
          <option value="morning">Manhã</option>
          <option value="afternoon">Tarde</option>
          <option value="night">Noite</option>
        </select>
        <select
          className="select"
          style={{ flex: '0 1 140px' }}
          value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
        >
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              Meta: {n}x / sem
            </option>
          ))}
        </select>
        <div style={{ display: 'flex', gap: '6px' }}>
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '999px',
                background: c,
                border: color === c ? '3px solid var(--text)' : 'none',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Adicionar
        </button>
      </form>

      {/* Tabela Semanal */}
      <div className="card" style={{ overflowX: 'auto' }}>
        <div className="card-header">
          <div className="card-title">
            Rastreador Semanal ({formatDateShortPT(weekDates[0])} – {formatDateShortPT(weekDates[6])})
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <th style={{ textAlign: 'left', padding: '10px 8px' }}>Hábito</th>
              <th style={{ textAlign: 'left', padding: '10px 8px' }}>Período</th>
              {weekDates.map((d, idx) => (
                <th key={d} style={{ textAlign: 'center', padding: '10px 6px' }}>
                  <div>{WEEKDAYS_SHORT_PT[idx]}</div>
                  <div style={{ fontSize: '11px', fontWeight: 400 }}>{d.slice(8)}</div>
                </th>
              ))}
              <th style={{ textAlign: 'center', padding: '10px 8px' }}>Semana</th>
              <th style={{ textAlign: 'center', padding: '10px 8px' }}>Total {activeYear}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {state.habits.length === 0 ? (
              <tr>
                <td
                  colSpan={12}
                  style={{
                    textAlign: 'center',
                    padding: '24px 8px',
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhum hábito cadastrado ainda. Adicione seu primeiro hábito acima!
                </td>
              </tr>
            ) : (
              state.habits.map((habit) => {
                const weekCount = weekDates.filter((d) => habit.logs[d]).length;
                const totalYear = Object.entries(habit.logs).filter(
                  ([d, val]) => val && d.startsWith(String(activeYear))
                ).length;
                return (
                  <tr key={habit.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 8px', fontWeight: 600, fontSize: '13.5px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          width: '10px',
                          height: '10px',
                          borderRadius: '999px',
                          background: habit.color,
                          marginRight: '8px',
                        }}
                      />
                      {habit.name}
                    </td>
                    <td style={{ padding: '12px 8px' }}>
                      <span className="badge">
                        {habit.period === 'morning'
                          ? 'Manhã'
                          : habit.period === 'afternoon'
                          ? 'Tarde'
                          : 'Noite'}
                      </span>
                    </td>
                    {weekDates.map((d) => {
                      const checked = !!habit.logs[d];
                      return (
                        <td key={d} style={{ textAlign: 'center', padding: '8px 4px' }}>
                          <button
                            onClick={() => onToggleHabitLog(habit.id, d)}
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '8px',
                              border: `2px solid ${checked ? habit.color : 'var(--border)'}`,
                              background: checked ? habit.color : 'transparent',
                              color: '#fff',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {checked ? '✓' : ''}
                          </button>
                        </td>
                      );
                    })}
                    <td style={{ textAlign: 'center', padding: '12px 8px', fontWeight: 700 }}>
                      <span
                        className={`badge ${
                          weekCount >= habit.targetPerWeek ? 'badge-success' : 'badge-accent'
                        }`}
                      >
                        {weekCount}/{habit.targetPerWeek}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', padding: '12px 8px', fontSize: '13px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Flame size={14} color="var(--warning)" /> {totalYear}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', padding: '12px 4px' }}>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => onDeleteHabit(habit.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
