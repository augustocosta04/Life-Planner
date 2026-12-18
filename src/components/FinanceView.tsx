import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Gift,
  Plus,
  Repeat,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  FinanceConfig,
  FinanceTransaction,
  ModuleId,
  PlannerState,
  RecurringFinanceItem,
} from '../types/planner';
import {
  formatCurrency,
  getCurrencySymbol,
  getYearFromISO,
  MONTHS_PT,
} from '../utils/dates2027';

interface FinanceViewProps {
  state: PlannerState;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateFinanceConfig: (cfg: FinanceConfig) => void;
  onAddRecurring: (item: Omit<RecurringFinanceItem, 'id'>) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onApplyRecurringForMonth: (monthPrefix: string) => number;
  onNavigate: (mod: ModuleId) => void;
}

const CATEGORIES = [
  'Moradia',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Lazer',
  'Educação',
  'Assinaturas',
  'Wishlist',
  'Salário',
  'Freelance',
  'Investimentos',
  'Outros',
];

export const FinanceView: React.FC<FinanceViewProps> = ({
  state,
  onAddTransaction,
  onDeleteTransaction,
  onUpdateFinanceConfig,
  onAddRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onApplyRecurringForMonth,
  onNavigate,
}) => {
  const activeYear = getYearFromISO(state.selectedDate);
  const { currency, locale } = state.preferences;
  const currencySymbol = getCurrencySymbol(currency);
  const initialMonth = Number(state.selectedDate.slice(5, 7)) - 1;
  const [selectedMonth, setSelectedMonth] = useState(initialMonth >= 0 ? initialMonth : 0);

  // Lançamento avulso
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('Alimentação');
  const [date, setDate] = useState(state.selectedDate);

  // Recorrente / Assinatura
  const [recDesc, setRecDesc] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recType, setRecType] = useState<'income' | 'expense'>('expense');
  const [recCategory, setRecCategory] = useState('Assinaturas');
  const [recDay, setRecDay] = useState(5);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  const monthPrefix = `${activeYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthTxs = state.transactions
    .filter((t) => t.date.startsWith(monthPrefix))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalIncome = monthTxs
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = monthTxs
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const balance = totalIncome - totalExpense;
  const budgetPct =
    state.financeConfig.monthlyBudget > 0
      ? Math.min(100, Math.round((totalExpense / state.financeConfig.monthlyBudget) * 100))
      : 0;

  const byCategory: Record<string, number> = {};
  monthTxs
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });

  // Comparativo dos últimos 6 meses até o mês selecionado
  const last6Months = Array.from({ length: 6 }, (_, idx) => {
    const offset = 5 - idx;
    const dt = new Date(Date.UTC(activeYear, selectedMonth - offset, 1));
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const txs = state.transactions.filter((t) => t.date.startsWith(prefix));
    const inc = txs.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
    const exp = txs.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
    return {
      prefix,
      label: `${MONTHS_PT[m].slice(0, 3)}/${String(y).slice(-2)}`,
      income: inc,
      expense: exp,
    };
  });
  const maxMonthVal = Math.max(
    1,
    ...last6Months.flatMap((m) => [m.income, m.expense])
  );

  // Wishlist summary
  const wantedWishlist = state.wishlist.filter((w) => w.status === 'wanted');
  const wishlistTotal = wantedWishlist.reduce((acc, w) => acc + w.estimatedCost, 0);

  const pendingRecurringCount = state.recurringFinance.filter(
    (r) => r.active && r.lastAppliedMonth !== monthPrefix
  ).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount.replace(',', '.'));
    if (!description.trim() || isNaN(num) || num <= 0) return;
    onAddTransaction({
      date,
      description: description.trim(),
      amount: num,
      type,
      category,
    });
    setDescription('');
    setAmount('');
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(recAmount.replace(',', '.'));
    if (!recDesc.trim() || isNaN(num) || num <= 0) return;
    onAddRecurring({
      description: recDesc.trim(),
      amount: num,
      type: recType,
      category: recCategory,
      dayOfMonth: Math.min(31, Math.max(1, Number(recDay) || 1)),
      active: true,
    });
    setRecDesc('');
    setRecAmount('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Filtro de Mês */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <h2 style={{ fontSize: '18px' }}>
          Finanças — {MONTHS_PT[selectedMonth]} {activeYear}
        </h2>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {wantedWishlist.length > 0 && (
            <button className="btn btn-sm" onClick={() => onNavigate('leisure')}>
              <Gift size={14} color="var(--accent)" /> Wishlist ({wantedWishlist.length}) •{' '}
              {formatCurrency(wishlistTotal, currency, locale)}
            </button>
          )}
          <select
            className="select"
            style={{ width: 'auto' }}
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(Number(e.target.value));
              setApplyFeedback(null);
            }}
          >
            {MONTHS_PT.map((m, idx) => (
              <option key={m} value={idx}>
                {m} {activeYear}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid-4">
        <div className="card">
          <div className="stat-label">Receitas do Mês</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>
            {formatCurrency(totalIncome, currency, locale)}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Despesas do Mês</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>
            {formatCurrency(totalExpense, currency, locale)}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Saldo do Mês</div>
          <div
            className="stat-value"
            style={{ color: balance >= 0 ? 'var(--success)' : 'var(--danger)' }}
          >
            {formatCurrency(balance, currency, locale)}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Uso do Orçamento ({budgetPct}%)</div>
          <div className="stat-value" style={{ fontSize: '18px' }}>
            {formatCurrency(state.financeConfig.monthlyBudget, currency, locale)}
          </div>
          <div className="progress-track" style={{ marginTop: '8px' }}>
            <div className="progress-fill" style={{ width: `${budgetPct}%` }} />
          </div>
        </div>
      </div>

      {/* Formulário Novo Lançamento */}
      <form
        onSubmit={handleAdd}
        className="card"
        style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <input
          type="date"
          className="input"
          style={{ flex: '0 1 150px' }}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: '2 1 200px' }}
          placeholder="Descrição (ex: Mercado, Freelance)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <input
          className="input"
          style={{ flex: '0 1 120px' }}
          placeholder={`Valor (${currencySymbol})`}
          type="number"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <select
          className="select"
          style={{ flex: '0 1 125px' }}
          value={type}
          onChange={(e) => setType(e.target.value as 'income' | 'expense')}
        >
          <option value="expense">Despesa</option>
          <option value="income">Receita</option>
        </select>
        <select
          className="select"
          style={{ flex: '0 1 140px' }}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Lançar
        </button>
      </form>

      <div className="grid-2">
        {/* Lista de Lançamentos */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Lançamentos de {MONTHS_PT[selectedMonth]}</div>
          </div>
          <div className="list-stack">
            {monthTxs.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Nenhum lançamento registrado neste mês.
              </div>
            ) : (
              monthTxs.map((tx) => (
                <div key={tx.id} className="list-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {tx.type === 'income' ? (
                      <ArrowUpCircle size={18} color="var(--success)" />
                    ) : (
                      <ArrowDownCircle size={18} color="var(--danger)" />
                    )}
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{tx.description}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        {tx.date} • {tx.category}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '13.5px',
                        color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency, locale)}
                    </span>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteTransaction(tx.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Categorias + Orçamento */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Despesas por Categoria</div>
            </div>
            <div className="list-stack">
              {Object.entries(byCategory).length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Sem despesas neste mês.
                </div>
              ) : (
                Object.entries(byCategory)
                  .sort((a, b) => b[1] - a[1])
                  .map(([cat, val]) => (
                    <div key={cat} className="list-row">
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{cat}</span>
                      <span style={{ fontSize: '13px', fontWeight: 700 }}>
                        {formatCurrency(val, currency, locale)}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <Wallet size={16} /> Orçamento & Reserva
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Teto de Gastos Mensal ({currencySymbol})
                </label>
                <input
                  type="number"
                  className="input"
                  value={state.financeConfig.monthlyBudget}
                  onChange={(e) =>
                    onUpdateFinanceConfig({
                      ...state.financeConfig,
                      monthlyBudget: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Meta de Reserva ({currencySymbol})
                </label>
                <input
                  type="number"
                  className="input"
                  value={state.financeConfig.savingsGoal}
                  onChange={(e) =>
                    onUpdateFinanceConfig({
                      ...state.financeConfig,
                      savingsGoal: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Total já acumulado ({currencySymbol})
                </label>
                <input
                  type="number"
                  className="input"
                  value={state.financeConfig.currentSaved}
                  onChange={(e) =>
                    onUpdateFinanceConfig({
                      ...state.financeConfig,
                      currentSaved: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recorrentes & Assinaturas */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Repeat size={16} color="var(--accent)" /> Recorrentes & Assinaturas
          </div>
          {pendingRecurringCount > 0 && (
            <button
              className="btn btn-sm btn-primary"
              onClick={() => {
                const count = onApplyRecurringForMonth(monthPrefix);
                setApplyFeedback(
                  count > 0
                    ? `${count} lançamento(s) recorrente(s) aplicado(s) em ${MONTHS_PT[selectedMonth]}.`
                    : 'Todos os recorrentes ativos já foram aplicados neste mês.'
                );
              }}
            >
              Aplicar {pendingRecurringCount} pendente(s) em {MONTHS_PT[selectedMonth]}
            </button>
          )}
        </div>

        <form
          onSubmit={handleAddRecurring}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}
        >
          <input
            className="input"
            style={{ flex: '2 1 180px' }}
            placeholder="Ex: Renda, Spotify, Ginásio, Bolsa..."
            value={recDesc}
            onChange={(e) => setRecDesc(e.target.value)}
          />
          <input
            type="number"
            step="0.01"
            className="input"
            style={{ flex: '0 1 110px' }}
            placeholder={`Valor (${currencySymbol})`}
            value={recAmount}
            onChange={(e) => setRecAmount(e.target.value)}
          />
          <input
            type="number"
            min={1}
            max={31}
            className="input"
            style={{ flex: '0 1 82px' }}
            title="Dia do mês"
            value={recDay}
            onChange={(e) => setRecDay(Number(e.target.value))}
          />
          <select
            className="select"
            style={{ flex: '0 1 115px' }}
            value={recType}
            onChange={(e) => setRecType(e.target.value as 'income' | 'expense')}
          >
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </select>
          <select
            className="select"
            style={{ flex: '0 1 130px' }}
            value={recCategory}
            onChange={(e) => setRecCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Recorrente
          </button>
        </form>

        {applyFeedback && (
          <div className="badge badge-success" style={{ marginBottom: '10px', padding: '7px 10px' }}>
            {applyFeedback}
          </div>
        )}

        <div className="list-stack">
          {state.recurringFinance.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Cadastre despesas fixas, assinaturas ou receitas mensais para lançar com 1 clique todo
              mês.
            </div>
          ) : (
            state.recurringFinance.map((r) => {
              const appliedThisMonth = r.lastAppliedMonth === monthPrefix;
              return (
                <div key={r.id} className="list-row" style={{ opacity: r.active ? 1 : 0.55 }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 600 }}>
                      {r.description}{' '}
                      {appliedThisMonth && (
                        <span className="badge badge-success" style={{ marginLeft: '6px' }}>
                          Lançado em {MONTHS_PT[selectedMonth].slice(0, 3)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      Dia {r.dayOfMonth} • {r.category} •{' '}
                      {r.type === 'income' ? 'Receita' : 'Despesa'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: '13px',
                        color: r.type === 'income' ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {formatCurrency(r.amount, currency, locale)}
                    </span>
                    <button className="btn btn-sm" onClick={() => onToggleRecurring(r.id)}>
                      {r.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => onDeleteRecurring(r.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Comparativo dos últimos 6 meses */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <BarChart3 size={16} color="var(--accent)" /> Comparativo Mensal (Últimos 6 meses)
          </div>
          <div style={{ display: 'flex', gap: '8px', fontSize: '11.5px' }}>
            <span className="badge badge-success">Receitas</span>
            <span className="badge badge-danger">Despesas</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {last6Months.map((m) => (
            <div key={m.prefix} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ width: '56px', fontSize: '12px', fontWeight: 600 }}>{m.label}</span>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div className="progress-track" style={{ height: '7px' }}>
                  <div
                    style={{
                      height: '100%',
                      borderRadius: '999px',
                      background: 'var(--success)',
                      width: `${Math.round((m.income / maxMonthVal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="progress-track" style={{ height: '7px' }}>
                  <div
                    style={{
                      height: '100%',
                      borderRadius: '999px',
                      background: 'var(--danger)',
                      width: `${Math.round((m.expense / maxMonthVal) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <div style={{ minWidth: '110px', textAlign: 'right', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                <div>+{formatCurrency(m.income, currency, locale)}</div>
                <div>-{formatCurrency(m.expense, currency, locale)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
