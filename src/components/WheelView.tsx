import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { PlannerState, WheelQuarterScores } from '../types/planner';
import { getYearFromISO, MONTHS_PT } from '../utils/dates2027';
import { createDefaultWheelScores } from '../utils/validation';

interface WheelViewProps {
  state: PlannerState;
  onUpdateWheel: (wheelKey: string, scores: WheelQuarterScores) => void;
  onDeleteWheel: (wheelKey: string) => void;
}

const AREAS: Array<{ key: keyof WheelQuarterScores; label: string }> = [
  { key: 'Saude', label: 'Saúde' },
  { key: 'Carreira', label: 'Carreira' },
  { key: 'Financas', label: 'Finanças' },
  { key: 'Relacionamentos', label: 'Relacionamentos' },
  { key: 'Estudos', label: 'Estudos' },
  { key: 'Lazer', label: 'Lazer' },
  { key: 'Espiritualidade', label: 'Espiritualidade' },
  { key: 'Ambiente', label: 'Ambiente' },
];

export const WheelView: React.FC<WheelViewProps> = ({
  state,
  onUpdateWheel,
  onDeleteWheel,
}) => {
  const activeYear = getYearFromISO(state.selectedDate);
  const initialMonth = Math.max(0, Math.min(11, Number(state.selectedDate.slice(5, 7)) - 1));
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth);

  const wheelKey = `${activeYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const hasCheckin = Boolean(state.wheelScores[wheelKey]);
  const scores = state.wheelScores[wheelKey] ?? createDefaultWheelScores();

  const recordedMonths = MONTHS_PT.map((name, idx) => {
    const key = `${activeYear}-${String(idx + 1).padStart(2, '0')}`;
    const entry = state.wheelScores[key];
    if (!entry) return null;
    const mean = (
      AREAS.reduce((acc, a) => acc + entry[a.key], 0) / AREAS.length
    ).toFixed(1);
    return { idx, shortName: name.slice(0, 3), mean };
  }).filter((item): item is { idx: number; shortName: string; mean: string } => item !== null);

  const cx = 160;
  const cy = 160;
  const maxR = 115;

  const points = AREAS.map((area, i) => {
    const angle = (Math.PI * 2 * i) / AREAS.length - Math.PI / 2;
    const val = scores[area.key] / 10;
    const x = cx + Math.cos(angle) * maxR * val;
    const y = cy + Math.sin(angle) * maxR * val;
    return `${x},${y}`;
  }).join(' ');

  const avg = (
    AREAS.reduce((acc, a) => acc + scores[a.key], 0) / AREAS.length
  ).toFixed(1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '18px' }}>
            Roda da Vida — {MONTHS_PT[selectedMonth]} {activeYear}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
            Faça check-in nos meses em que quiser acompanhar seu equilíbrio (0 a 10). Média:{' '}
            <strong>{avg}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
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
          {hasCheckin ? (
            <button
              className="btn btn-sm btn-danger"
              onClick={() => onDeleteWheel(wheelKey)}
              title="Remover check-in deste mês"
            >
              <RotateCcw size={13} /> Limpar mês
            </button>
          ) : (
            <span className="badge">Sem check-in salvo</span>
          )}
        </div>
      </div>

      {recordedMonths.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            Check-ins em {activeYear}:
          </span>
          {recordedMonths.map((rm) => (
            <button
              key={rm.idx}
              className={`btn btn-sm ${selectedMonth === rm.idx ? 'btn-primary' : ''}`}
              onClick={() => setSelectedMonth(rm.idx)}
            >
              {rm.shortName} ({rm.mean})
            </button>
          ))}
        </div>
      )}

      <div className="grid-2">
        <div className="card" style={{ display: 'grid', placeItems: 'center' }}>
          <svg
            width="320"
            height="320"
            viewBox="0 0 320 320"
            style={{ maxWidth: '100%', height: 'auto' }}
          >
            {[2, 4, 6, 8, 10].map((ring) => (
              <circle
                key={ring}
                cx={cx}
                cy={cy}
                r={(maxR * ring) / 10}
                fill="none"
                stroke="var(--border)"
                strokeWidth="1"
              />
            ))}
            {AREAS.map((area, i) => {
              const angle = (Math.PI * 2 * i) / AREAS.length - Math.PI / 2;
              const x2 = cx + Math.cos(angle) * maxR;
              const y2 = cy + Math.sin(angle) * maxR;
              const lx = cx + Math.cos(angle) * (maxR + 24);
              const ly = cy + Math.sin(angle) * (maxR + 24);
              return (
                <g key={area.key}>
                  <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--border)" strokeWidth="1" />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10.5"
                    fill="var(--text-secondary)"
                    fontWeight="600"
                  >
                    {area.label}
                  </text>
                </g>
              );
            })}
            <polygon
              points={points}
              fill="rgba(99, 102, 241, 0.28)"
              stroke="var(--accent)"
              strokeWidth="2.5"
            />
          </svg>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              Notas de {MONTHS_PT[selectedMonth]} {activeYear}
            </div>
            {hasCheckin && <span className="badge badge-success">Salvo</span>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {AREAS.map((area) => (
              <div key={area.key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600 }}>
                  <span>{area.label}</span>
                  <span>{scores[area.key]}/10</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={scores[area.key]}
                  onChange={(e) =>
                    onUpdateWheel(wheelKey, {
                      ...scores,
                      [area.key]: Number(e.target.value),
                    })
                  }
                  style={{ width: '100%' }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
