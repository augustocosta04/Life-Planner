import React, { useState } from 'react';
import {
  Activity,
  BarChart2,
  BookOpen,
  Calendar,
  CheckCircle2,
  Compass,
  Download,
  Film,
  Gift,
  GraduationCap,
  Printer,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import type { PlannerState, WheelQuarterScores } from '../types/planner';
import { formatCurrency, getYearFromISO, MONTHS_PT } from '../utils/dates2027';

interface ReportsViewProps {
  state: PlannerState;
}

function downloadMarkdown(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function wheelAverage(scores: WheelQuarterScores | undefined): number | null {
  if (!scores) return null;
  const vals = Object.values(scores);
  if (vals.length === 0) return null;
  return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
}

export const ReportsView: React.FC<ReportsViewProps> = ({ state }) => {
  const activeYear = getYearFromISO(state.selectedDate);
  const initialMonth = Math.max(0, Math.min(11, Number(state.selectedDate.slice(5, 7)) - 1));
  const [subTab, setSubTab] = useState<'monthly' | 'annual'>('annual');
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);

  const { currency, locale } = state.preferences;
  const yearPrefix = String(activeYear);
  const monthPrefix = `${activeYear}-${String(selectedMonth + 1).padStart(2, '0')}`;

  // --- DADOS MENSAIS ---
  const monthTasks = state.tasks.filter((t) => !t.archived && t.date.startsWith(monthPrefix));
  const monthTasksDone = monthTasks.filter((t) => t.done).length;

  const monthHabitCounts = state.habits
    .map((h) => ({
      id: h.id,
      name: h.name,
      color: h.color,
      count: Object.entries(h.logs).filter(([d, v]) => v && d.startsWith(monthPrefix)).length,
    }))
    .sort((a, b) => b.count - a.count);
  const monthHabitTotal = monthHabitCounts.reduce((acc, h) => acc + h.count, 0);

  const monthTxs = state.transactions.filter((t) => t.date.startsWith(monthPrefix));
  const monthIncome = monthTxs
    .filter((t) => t.type === 'income')
    .reduce((a, b) => a + b.amount, 0);
  const monthExpense = monthTxs
    .filter((t) => t.type === 'expense')
    .reduce((a, b) => a + b.amount, 0);
  const monthBalance = monthIncome - monthExpense;

  const monthExpenseByCat: Record<string, number> = {};
  monthTxs
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      monthExpenseByCat[t.category] = (monthExpenseByCat[t.category] || 0) + t.amount;
    });
  const topMonthCategories = Object.entries(monthExpenseByCat)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const monthHealthLogs = Object.entries(state.healthLogs)
    .filter(([d]) => d.startsWith(monthPrefix))
    .map(([, l]) => l);
  const monthWorkoutMin = monthHealthLogs.reduce((a, l) => a + (l.workoutMinutes || 0), 0);
  const monthAvgSleep =
    monthHealthLogs.length > 0
      ? (monthHealthLogs.reduce((a, l) => a + l.sleepHours, 0) / monthHealthLogs.length).toFixed(1)
      : '—';
  const monthAvgWater =
    monthHealthLogs.length > 0
      ? (monthHealthLogs.reduce((a, l) => a + l.waterLiters, 0) / monthHealthLogs.length).toFixed(1)
      : '—';
  const monthReview = state.monthlyReviews[monthPrefix];

  // --- DADOS ANUAIS ---
  const yearTasks = state.tasks.filter((t) => t.date.startsWith(yearPrefix));
  const yearTasksDone = yearTasks.filter((t) => t.done).length;
  const yearTaskPct =
    yearTasks.length > 0 ? Math.round((yearTasksDone / yearTasks.length) * 100) : 0;

  const yearHabitRanking = state.habits
    .map((h) => ({
      id: h.id,
      name: h.name,
      color: h.color,
      count: Object.entries(h.logs).filter(([d, v]) => v && d.startsWith(yearPrefix)).length,
    }))
    .sort((a, b) => b.count - a.count);
  const yearHabitTotal = yearHabitRanking.reduce((acc, h) => acc + h.count, 0);
  const topHabit = yearHabitRanking[0];

  const yearGoals = state.goals.filter((g) => g.year === activeYear);
  const yearGoalsDone = yearGoals.filter((g) => g.done).length;
  const yearGoalsAvg =
    yearGoals.length > 0
      ? Math.round(yearGoals.reduce((acc, g) => acc + g.progress, 0) / yearGoals.length)
      : 0;

  const yearTxs = state.transactions.filter((t) => t.date.startsWith(yearPrefix));
  const yearIncome = yearTxs.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
  const yearExpense = yearTxs.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const yearBalance = yearIncome - yearExpense;

  const yearHealthLogs = Object.entries(state.healthLogs)
    .filter(([d]) => d.startsWith(yearPrefix))
    .map(([, l]) => l);
  const yearWorkoutHours = (
    yearHealthLogs.reduce((a, l) => a + (l.workoutMinutes || 0), 0) / 60
  ).toFixed(1);
  const yearAvgSleep =
    yearHealthLogs.length > 0
      ? (yearHealthLogs.reduce((a, l) => a + l.sleepHours, 0) / yearHealthLogs.length).toFixed(1)
      : '—';
  const yearAvgWater =
    yearHealthLogs.length > 0
      ? (yearHealthLogs.reduce((a, l) => a + l.waterLiters, 0) / yearHealthLogs.length).toFixed(1)
      : '—';

  const coursesDone = state.studyCourses.filter((c) => c.status === 'done');
  const ectsDone = coursesDone.reduce((a, c) => a + c.ects, 0);
  const readingsDone = state.readings.filter((r) => r.status === 'done');
  const projectsDone = state.projects.filter((p) => p.status === 'done');
  const wishlistBoughtYear = state.wishlist.filter(
    (w) => w.status === 'bought' && (!w.boughtDate || w.boughtDate.startsWith(yearPrefix))
  );
  const mediaDone = state.mediaItems.filter((m) => m.status === 'done');
  const moviesDone = mediaDone.filter((m) => m.kind === 'Filme');
  const seriesDone = mediaDone.filter((m) => m.kind === 'Série');
  const topMovies = moviesDone
    .filter((m) => typeof m.rating === 'number')
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 5);
  const topSeries = seriesDone
    .filter((m) => typeof m.rating === 'number')
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 5);
  const formatSeasonLabel = (season?: string) => {
    const trimmed = season?.trim();
    if (!trimmed) return '';
    return /^\d+$/.test(trimmed) ? `Temp. ${trimmed}` : trimmed;
  };

  const wheelMonths = MONTHS_PT.map((monthName, idx) => {
    const key = `${activeYear}-${String(idx + 1).padStart(2, '0')}`;
    const avg = wheelAverage(state.wheelScores[key]);
    return avg !== null ? { monthName, shortName: monthName.slice(0, 3), avg } : null;
  }).filter(
    (item): item is { monthName: string; shortName: string; avg: number } => item !== null
  );

  const yearMemories = MONTHS_PT.map((monthName, idx) => {
    const key = `${activeYear}-${String(idx + 1).padStart(2, '0')}`;
    const rev = state.monthlyReviews[key];
    return rev?.highlightMemory?.trim()
      ? { monthName, memory: rev.highlightMemory.trim(), rating: rev.rating }
      : null;
  }).filter((item): item is { monthName: string; memory: string; rating: number } => item !== null);

  const handleExportMarkdown = () => {
    if (subTab === 'monthly') {
      const md = [
        `# Relatório Mensal — ${MONTHS_PT[selectedMonth]} ${activeYear}`,
        ``,
        `## Produtividade & Hábitos`,
        `- **Tarefas concluídas:** ${monthTasksDone}/${monthTasks.length}`,
        `- **Check-ins de hábitos:** ${monthHabitTotal}`,
        ...monthHabitCounts.map((h) => `  - ${h.name}: ${h.count}x`),
        ``,
        `## Finanças`,
        `- **Receitas:** ${formatCurrency(monthIncome, currency, locale)}`,
        `- **Despesas:** ${formatCurrency(monthExpense, currency, locale)}`,
        `- **Saldo:** ${formatCurrency(monthBalance, currency, locale)}`,
        ...topMonthCategories.map(
          ([cat, val]) => `  - ${cat}: ${formatCurrency(val, currency, locale)}`
        ),
        ``,
        `## Saúde`,
        `- **Treino total:** ${monthWorkoutMin} min (${monthHealthLogs.length} dias registrados)`,
        `- **Média de sono:** ${monthAvgSleep} h`,
        `- **Média de água:** ${monthAvgWater} L`,
        ``,
        `## Revisão do Mês`,
        `- **Nota:** ${monthReview ? `${monthReview.rating}/10` : 'Não preenchida'}`,
        `- **Conquistas:** ${monthReview?.wins || '—'}`,
        `- **Memória destaque:** ${monthReview?.highlightMemory || '—'}`,
      ].join('\n');
      downloadMarkdown(`relatorio-${monthPrefix}.md`, md);
      return;
    }

    const md = [
      `# Retrospectiva ${activeYear} — Life Planner`,
      `> ${state.yearTheme}`,
      ``,
      `## Resumo Geral`,
      `- **Tarefas concluídas:** ${yearTasksDone}/${yearTasks.length} (${yearTaskPct}%)`,
      `- **Check-ins de hábitos:** ${yearHabitTotal}${topHabit ? ` (Destaque: ${topHabit.name} — ${topHabit.count}x)` : ''}`,
      `- **Metas de ${activeYear}:** ${yearGoalsDone}/${yearGoals.length} concluídas (progresso médio ${yearGoalsAvg}%)`,
      `- **Projetos concluídos:** ${projectsDone.length}`,
      `- **Faculdade:** ${coursesDone.length} cadeiras concluídas (${ectsDone} ECTS)`,
      `- **Livros & Cursos finalizados:** ${readingsDone.length}`,
      ``,
      `## Finanças (${activeYear})`,
      `- **Receitas totais:** ${formatCurrency(yearIncome, currency, locale)}`,
      `- **Despesas totais:** ${formatCurrency(yearExpense, currency, locale)}`,
      `- **Saldo anual:** ${formatCurrency(yearBalance, currency, locale)}`,
      `- **Conquistas da Wishlist:** ${wishlistBoughtYear.length}`,
      ``,
      `## Saúde (${activeYear})`,
      `- **Horas de treino registradas:** ${yearWorkoutHours} h (${yearHealthLogs.length} dias registrados)`,
      `- **Média de sono:** ${yearAvgSleep} h`,
      `- **Média de água:** ${yearAvgWater} L`,
      ``,
      `## Roda da Vida (${activeYear})`,
      ...(wheelMonths.length > 0
        ? wheelMonths.map((w) => `- **${w.monthName}:** ${w.avg}/10`)
        : ['- Nenhum check-in registrado neste ano.']),
      ``,
      `## Memórias de ${activeYear}`,
      ...(yearMemories.length > 0
        ? yearMemories.map((m) => `- **${m.monthName}** (${m.rating}/10): ${m.memory}`)
        : ['- Nenhuma memória registrada nas revisões mensais.']),
      ``,
      `## Filmes & Séries Vistos (${moviesDone.length} filmes, ${seriesDone.length} séries)`,
      `### Filmes Favoritos`,
      ...(topMovies.length > 0
        ? topMovies.map((m) => `- ${m.title} — ${String(m.rating).replace('.', ',')}/10`)
        : ['- Nenhum filme avaliado.']),
      ``,
      `### Séries Favoritas`,
      ...(topSeries.length > 0
        ? topSeries.map((m) => {
            const sLabel = formatSeasonLabel(m.season);
            return `- ${m.title}${sLabel ? ` (${sLabel})` : ''} — ${String(m.rating).replace('.', ',')}/10`;
          })
        : ['- Nenhuma série avaliada.']),
    ].join('\n');
    downloadMarkdown(`retrospectiva-${activeYear}.md`, md);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Barra de controle */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className={`btn btn-sm ${subTab === 'annual' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('annual')}
          >
            <Sparkles size={14} /> Retrospectiva {activeYear}
          </button>
          <button
            className={`btn btn-sm ${subTab === 'monthly' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('monthly')}
          >
            <BarChart2 size={14} /> Relatório Mensal
          </button>
          {subTab === 'monthly' && (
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
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-primary" onClick={handleExportMarkdown}>
            <Download size={14} /> Exportar Markdown (.md)
          </button>
          <button className="btn btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* VISÃO MENSAL */}
      {subTab === 'monthly' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="grid-4">
            <div className="card">
              <div className="stat-label">Tarefas em {MONTHS_PT[selectedMonth]}</div>
              <div className="stat-value">
                {monthTasksDone}/{monthTasks.length}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Check-ins de Hábitos</div>
              <div className="stat-value">{monthHabitTotal}</div>
            </div>
            <div className="card">
              <div className="stat-label">Saldo do Mês</div>
              <div
                className="stat-value"
                style={{ color: monthBalance >= 0 ? 'var(--success)' : 'var(--danger)' }}
              >
                {formatCurrency(monthBalance, currency, locale)}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Treino no Mês</div>
              <div className="stat-value">{monthWorkoutMin} min</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <CheckCircle2 size={16} color="var(--accent)" /> Consistência de Hábitos
                </div>
              </div>
              <div className="list-stack">
                {monthHabitCounts.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Nenhum hábito cadastrado.
                  </div>
                ) : (
                  monthHabitCounts.map((h) => (
                    <div key={h.id} className="list-row">
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{h.name}</span>
                      <span className="badge badge-accent">{h.count} dias</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Wallet size={16} color="var(--accent)" /> Finanças de {MONTHS_PT[selectedMonth]}
                </div>
              </div>
              <div className="list-stack">
                <div className="list-row">
                  <span style={{ fontSize: '13px' }}>Receitas</span>
                  <strong style={{ color: 'var(--success)' }}>
                    {formatCurrency(monthIncome, currency, locale)}
                  </strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px' }}>Despesas</span>
                  <strong style={{ color: 'var(--danger)' }}>
                    {formatCurrency(monthExpense, currency, locale)}
                  </strong>
                </div>
                {topMonthCategories.map(([cat, val]) => (
                  <div key={cat} className="list-row">
                    <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      Top gasto: {cat}
                    </span>
                    <span style={{ fontSize: '12.5px', fontWeight: 600 }}>
                      {formatCurrency(val, currency, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Activity size={16} color="var(--accent)" /> Saúde no Mês
                </div>
              </div>
              <div className="list-stack">
                <div className="list-row">
                  <span style={{ fontSize: '13px' }}>Dias registrados</span>
                  <strong>{monthHealthLogs.length}</strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px' }}>Média de sono</span>
                  <strong>{monthAvgSleep} h</strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px' }}>Média de água</span>
                  <strong>{monthAvgWater} L</strong>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Calendar size={16} color="var(--accent)" /> Revisão & Memória
                </div>
                {monthReview && <span className="badge badge-accent">{monthReview.rating}/10</span>}
              </div>
              {monthReview ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                  <div>
                    <strong>Conquistas:</strong> {monthReview.wins || '—'}
                  </div>
                  <div>
                    <strong>Memória destaque:</strong> {monthReview.highlightMemory || '—'}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Revisão mensal ainda não preenchida na aba <strong>Metas & Revisão</strong>.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VISÃO RETROSPECTIVA ANUAL */}
      {subTab === 'annual' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {(state.preferences.designStyle ?? 'binder') === 'binder' ? (
            <div className="binder-index-card">
              <div className="binder-index-strip">
                <span>DOSSIÊ ANUAL // {activeYear}</span>
                <span>{yearTaskPct}% TAREFAS CONCLUÍDAS</span>
              </div>
              <div className="binder-index-body">
                <div>
                  <h2 style={{ fontSize: '22px', fontWeight: 800 }}>Seu Ano de {activeYear}</h2>
                  <p
                    style={{
                      margin: '4px 0 0',
                      fontSize: '13.5px',
                      color: 'var(--text-secondary)',
                      fontStyle: 'italic',
                    }}
                  >
                    &ldquo;{state.yearTheme}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="card"
              style={{
                background: 'linear-gradient(135deg, rgba(79,70,229,0.12), rgba(14,165,233,0.10))',
                borderColor: 'rgba(99,102,241,0.28)',
              }}
            >
              <div className="badge badge-accent" style={{ marginBottom: '6px' }}>
                <Sparkles size={12} /> Retrospectiva Anual
              </div>
              <h2 style={{ fontSize: '20px', fontWeight: 800 }}>Seu Ano de {activeYear}</h2>
              <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                {state.yearTheme}
              </p>
            </div>
          )}

          <div className="grid-4">
            <div className="card">
              <div className="stat-label">Tarefas Concluídas</div>
              <div className="stat-value">{yearTasksDone}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                de {yearTasks.length} ({yearTaskPct}%)
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Check-ins de Hábitos</div>
              <div className="stat-value">{yearHabitTotal}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                {topHabit ? `Top: ${topHabit.name} (${topHabit.count}x)` : 'Sem registros'}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Saldo Anual</div>
              <div
                className="stat-value"
                style={{ color: yearBalance >= 0 ? 'var(--success)' : 'var(--danger)' }}
              >
                {formatCurrency(yearBalance, currency, locale)}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                +{formatCurrency(yearIncome, currency, locale)} / -
                {formatCurrency(yearExpense, currency, locale)}
              </div>
            </div>
            <div className="card">
              <div className="stat-label">Horas de Treino</div>
              <div className="stat-value">{yearWorkoutHours} h</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Sono médio: {yearAvgSleep}h • Água: {yearAvgWater}L
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Target size={16} color="var(--accent)" /> Metas, Faculdade & Projetos
                </div>
              </div>
              <div className="list-stack">
                <div className="list-row">
                  <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Target size={14} /> Metas concluídas em {activeYear}
                  </span>
                  <strong>
                    {yearGoalsDone}/{yearGoals.length} (média {yearGoalsAvg}%)
                  </strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <GraduationCap size={14} /> Cadeiras concluídas
                  </span>
                  <strong>
                    {coursesDone.length} ({ectsDone} ECTS)
                  </strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <BookOpen size={14} /> Livros & Cursos finalizados
                  </span>
                  <strong>{readingsDone.length}</strong>
                </div>
                <div className="list-row">
                  <span style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Gift size={14} /> Conquistas da Wishlist
                  </span>
                  <strong>{wishlistBoughtYear.length}</strong>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Compass size={16} color="var(--accent)" /> Evolução da Roda da Vida ({activeYear})
                </div>
              </div>
              {wheelMonths.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Nenhum check-in da Roda da Vida registrado em {activeYear} ainda.
                </div>
              ) : (
                <div className="grid-2">
                  {wheelMonths.map((w) => (
                    <div key={w.monthName} className="list-row">
                      <span style={{ fontWeight: 700, fontSize: '13px' }}>{w.monthName}</span>
                      <span className="badge badge-accent">{w.avg} / 10</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Sparkles size={16} color="var(--accent)" /> Mural de Memórias ({activeYear})
                </div>
              </div>
              <div className="list-stack">
                {yearMemories.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Preencha o campo <em>Memória / Destaque</em> nas revisões mensais para montar
                    seu mural do ano automaticamente.
                  </div>
                ) : (
                  yearMemories.map((m) => (
                    <div key={m.monthName} className="list-row" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent-text)' }}>
                          {m.monthName}
                        </div>
                        <div style={{ fontSize: '13px', marginTop: '2px' }}>{m.memory}</div>
                      </div>
                      <span className="badge">{m.rating}/10</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div className="card-title">
                  <Film size={16} color="var(--accent)" /> Filmes & Séries Favoritos
                </div>
                <span className="badge">
                  {moviesDone.length} filme(s) • {seriesDone.length} série(s)
                </span>
              </div>
              <div className="list-stack">
                {topMovies.length === 0 && topSeries.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    Avalie os filmes e séries que você assistiu na aba <strong>Lazer & Wishlist</strong>.
                  </div>
                ) : (
                  <>
                    {topMovies.length > 0 && (
                      <>
                        <div
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: 'var(--text-secondary)',
                            paddingTop: '4px',
                          }}
                        >
                          Filmes
                        </div>
                        {topMovies.map((m) => (
                          <div key={m.id} className="list-row">
                            <span style={{ fontSize: '13px', fontWeight: 600 }}>{m.title}</span>
                            <span className="badge badge-accent">
                              {String(m.rating).replace('.', ',')}/10
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                    {topSeries.length > 0 && (
                      <>
                        <div
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            color: 'var(--text-secondary)',
                            paddingTop: topMovies.length > 0 ? '10px' : '4px',
                          }}
                        >
                          Séries
                        </div>
                        {topSeries.map((m) => {
                          const sLabel = formatSeasonLabel(m.season);
                          return (
                            <div key={m.id} className="list-row">
                              <span style={{ fontSize: '13px', fontWeight: 600 }}>
                                {m.title}
                                {sLabel ? (
                                  <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
                                    {' '}
                                    • {sLabel}
                                  </span>
                                ) : null}
                              </span>
                              <span className="badge badge-accent">
                                {String(m.rating).replace('.', ',')}/10
                              </span>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
