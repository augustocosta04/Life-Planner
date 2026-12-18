import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Droplets,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Trash2,
} from 'lucide-react';
import type { HealthGoals, HealthLog, PlannerState } from '../types/planner';
import { formatDateLongPT, formatDateShortPT, getWeekDates, shiftDays } from '../utils/dates2027';

interface HealthViewProps {
  state: PlannerState;
  onUpdateHealthLog: (date: string, log: HealthLog) => void;
  onDeleteHealthLog: (date: string) => void;
  onUpdateHealthGoals: (goals: HealthGoals) => void;
}

const MOODS: Array<{ value: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { value: 1, label: '1 - Exausto' },
  { value: 2, label: '2 - Cansado' },
  { value: 3, label: '3 - Normal' },
  { value: 4, label: '4 - Bem' },
  { value: 5, label: '5 - Ótimo' },
];

export const HealthView: React.FC<HealthViewProps> = ({
  state,
  onUpdateHealthLog,
  onDeleteHealthLog,
  onUpdateHealthGoals,
}) => {
  const [showGoalEditor, setShowGoalEditor] = useState(false);

  const date = state.selectedDate;
  const hasLog = Boolean(state.healthLogs[date]);
  const goals = state.healthGoals;

  const current: HealthLog = state.healthLogs[date] || {
    date,
    workout: '',
    workoutMinutes: 0,
    sleepHours: goals.dailySleepHours,
    waterLiters: goals.dailyWaterLiters,
    mood: 4,
  };

  const weekDates = getWeekDates(date);
  const weekLogs = weekDates.map((d) => state.healthLogs[d]).filter(Boolean);
  const totalWorkoutMin = weekLogs.reduce((acc, l) => acc + (l.workoutMinutes || 0), 0);
  const avgSleepNum =
    weekLogs.length > 0
      ? weekLogs.reduce((acc, l) => acc + (l.sleepHours || 0), 0) / weekLogs.length
      : null;
  const avgWaterNum =
    weekLogs.length > 0
      ? weekLogs.reduce((acc, l) => acc + (l.waterLiters || 0), 0) / weekLogs.length
      : null;

  const workoutGoalPct =
    goals.weeklyWorkoutMinutes > 0
      ? Math.min(100, Math.round((totalWorkoutMin / goals.weeklyWorkoutMinutes) * 100))
      : 0;

  // Últimos 14 dias até a data selecionada
  const last14Days = Array.from({ length: 14 }, (_, idx) => shiftDays(date, -(13 - idx)));
  const maxWorkout14 = Math.max(
    30,
    ...last14Days.map((d) => state.healthLogs[d]?.workoutMinutes ?? 0)
  );

  const update = (patch: Partial<HealthLog>) => {
    onUpdateHealthLog(date, { ...current, ...patch });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h2 style={{ fontSize: '18px' }}>Saúde & Bem-estar</h2>
        <button
          className={`btn btn-sm ${showGoalEditor ? 'btn-primary' : ''}`}
          onClick={() => setShowGoalEditor((v) => !v)}
        >
          <SlidersHorizontal size={14} /> Metas Pessoais
        </button>
      </div>

      {showGoalEditor && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Configurar Metas Pessoais de Saúde</div>
          </div>
          <div className="grid-3">
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                Treino por semana (min)
              </label>
              <input
                type="number"
                className="input"
                min={0}
                value={goals.weeklyWorkoutMinutes}
                onChange={(e) =>
                  onUpdateHealthGoals({
                    ...goals,
                    weeklyWorkoutMinutes: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                Meta de sono (horas/dia)
              </label>
              <input
                type="number"
                step="0.5"
                min={3}
                max={14}
                className="input"
                value={goals.dailySleepHours}
                onChange={(e) =>
                  onUpdateHealthGoals({
                    ...goals,
                    dailySleepHours: Math.max(3, Number(e.target.value) || 7.5),
                  })
                }
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                Meta de água (L/dia)
              </label>
              <input
                type="number"
                step="0.25"
                min={0.5}
                max={10}
                className="input"
                value={goals.dailyWaterLiters}
                onChange={(e) =>
                  onUpdateHealthGoals({
                    ...goals,
                    dailyWaterLiters: Math.max(0.5, Number(e.target.value) || 2),
                  })
                }
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid-3">
        <div className="card">
          <div className="stat-label">Treino na Semana</div>
          <div className="stat-value">{totalWorkoutMin} min</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Meta: {goals.weeklyWorkoutMinutes} min ({workoutGoalPct}%) •{' '}
            {weekLogs.filter((l) => l.workoutMinutes > 0).length} dia(s)
          </div>
          <div className="progress-track" style={{ marginTop: '8px' }}>
            <div className="progress-fill" style={{ width: `${workoutGoalPct}%` }} />
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Média de Sono (Semana)</div>
          <div className="stat-value">
            {avgSleepNum !== null ? `${avgSleepNum.toFixed(1)} h` : '—'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Sua meta: {goals.dailySleepHours}h/dia
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Média de Água (Semana)</div>
          <div className="stat-value">
            {avgWaterNum !== null ? `${avgWaterNum.toFixed(1)} L` : '—'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Sua meta: {goals.dailyWaterLiters}L/dia
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Registro Diário — {formatDateLongPT(date)}</div>
          {hasLog ? (
            <button
              className="btn btn-sm btn-danger"
              onClick={() => onDeleteHealthLog(date)}
              title="Apagar registro deste dia"
            >
              <RotateCcw size={14} /> Resetar dia
            </button>
          ) : (
            <span className="badge">Sem registro</span>
          )}
        </div>

        <div className="grid-2">
          <div>
            <label
              style={{
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '6px',
              }}
            >
              <Activity size={14} /> Treino / Movimento
            </label>
            <input
              className="input"
              placeholder="Ex: Musculação, Corrida, Caminhada..."
              value={current.workout}
              onChange={(e) => update({ workout: e.target.value })}
            />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
              Duração do Treino (minutos)
            </label>
            <input
              type="number"
              className="input"
              min={0}
              value={current.workoutMinutes}
              onChange={(e) => update({ workoutMinutes: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label
              style={{
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '6px',
              }}
            >
              <Moon size={14} /> Horas de Sono: {current.sleepHours}h
            </label>
            <input
              type="range"
              min={3}
              max={12}
              step={0.5}
              value={current.sleepHours}
              onChange={(e) => update({ sleepHours: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label
              style={{
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '6px',
              }}
            >
              <Droplets size={14} /> Água (Litros): {current.waterLiters}L
            </label>
            <input
              type="range"
              min={0}
              max={5}
              step={0.25}
              value={current.waterLiters}
              onChange={(e) => update({ waterLiters: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ marginTop: '16px' }}>
          <label
            style={{
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginBottom: '8px',
            }}
          >
            <Smile size={14} /> Energia & Humor
          </label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {MOODS.map((m) => (
              <button
                key={m.value}
                className={`btn btn-sm ${current.mood === m.value ? 'btn-primary' : ''}`}
                onClick={() => update({ mood: m.value })}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tendências últimos 14 dias */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <BarChart3 size={16} color="var(--accent)" /> Tendências (Últimos 14 dias)
          </div>
          <div style={{ display: 'flex', gap: '8px', fontSize: '11.5px' }}>
            <span className="badge badge-accent">Sono</span>
            <span className="badge badge-success">Treino</span>
          </div>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(14, minmax(0, 1fr))',
            gap: '6px',
            alignItems: 'end',
            height: '110px',
            paddingTop: '10px',
          }}
        >
          {last14Days.map((d) => {
            const log = state.healthLogs[d];
            const sleepH = log ? Math.min(100, Math.round((log.sleepHours / 12) * 100)) : 4;
            const workH = log
              ? Math.min(100, Math.round((log.workoutMinutes / maxWorkout14) * 100))
              : 0;
            return (
              <div
                key={d}
                title={
                  log
                    ? `${formatDateShortPT(d)}: ${log.sleepHours}h sono, ${log.waterLiters}L água, ${log.workoutMinutes}m treino`
                    : `${formatDateShortPT(d)}: sem registro`
                }
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                  justifyContent: 'flex-end',
                  gap: '4px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '2px',
                    width: '100%',
                    height: '82px',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '42%',
                      height: `${sleepH}%`,
                      background: log ? 'var(--accent)' : 'var(--bg-muted)',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                  <div
                    style={{
                      width: '42%',
                      height: `${workH}%`,
                      background: 'var(--success)',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                </div>
                <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                  {d.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Resumo da Semana</div>
        </div>
        <div className="list-stack">
          {weekDates.map((d) => {
            const log = state.healthLogs[d];
            return (
              <div key={d} className="list-row">
                <span style={{ fontWeight: 600, fontSize: '13px' }}>{formatDateShortPT(d)}</span>
                {log ? (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {log.workout && (
                      <span className="badge badge-success">
                        {log.workout} ({log.workoutMinutes}m)
                      </span>
                    )}
                    <span className="badge">{log.sleepHours}h sono</span>
                    <span className="badge badge-accent">{log.waterLiters}L água</span>
                    <button
                      className="btn btn-sm btn-danger"
                      style={{ padding: '4px 6px' }}
                      onClick={() => onDeleteHealthLog(d)}
                      title={`Remover registro de ${formatDateShortPT(d)}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Sem registro
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
