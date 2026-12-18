import React, { useState } from 'react';
import { Sparkles, Check, FlaskConical } from 'lucide-react';
import type { CurrencyCode, LocaleCode } from '../types/planner';

interface OnboardingModalProps {
  onStartEmpty: (opts: {
    currency: CurrencyCode;
    locale: LocaleCode;
    yearTheme: string;
  }) => void;
  onStartDemo: (opts: {
    currency: CurrencyCode;
    locale: LocaleCode;
    yearTheme: string;
  }) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onStartEmpty,
  onStartDemo,
}) => {
  const [yearTheme, setYearTheme] = useState('Constância, Clareza e Evolução');
  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [locale, setLocale] = useState<LocaleCode>('pt-PT');

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(11, 15, 25, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
        zIndex: 100,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '520px',
          padding: '26px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div>
          <div className="badge badge-accent" style={{ marginBottom: '8px' }}>
            <Sparkles size={12} /> Bem-vindo ao seu Life Planner
          </div>
          <h2 id="onboarding-title" style={{ fontSize: '22px', fontWeight: 800 }}>
            Configuração inicial
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Seus dados ficam salvos localmente no seu navegador com backup em JSON a qualquer
            momento. Personalize o básico antes de começar:
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label
              htmlFor="ob-theme"
              style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
            >
              Seu lema / foco atual
            </label>
            <input
              id="ob-theme"
              className="input"
              value={yearTheme}
              onChange={(e) => setYearTheme(e.target.value)}
              placeholder="Ex: Constância, Clareza e Evolução"
            />
          </div>

          <div className="grid-2">
            <div>
              <label
                htmlFor="ob-currency"
                style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
              >
                Moeda padrão
              </label>
              <select
                id="ob-currency"
                className="select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                <option value="EUR">Euro (€)</option>
                <option value="BRL">Real (R$)</option>
                <option value="USD">Dólar ($)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ob-locale"
                style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
              >
                Formato de datas e números
              </label>
              <select
                id="ob-locale"
                className="select"
                value={locale}
                onChange={(e) => setLocale(e.target.value as LocaleCode)}
              >
                <option value="pt-PT">Português (Portugal)</option>
                <option value="pt-BR">Português (Brasil)</option>
                <option value="en-US">English (US)</option>
              </select>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
          <button
            className="btn btn-primary"
            style={{ padding: '11px 16px', fontSize: '14px' }}
            onClick={() => onStartEmpty({ currency, locale, yearTheme })}
          >
            <Check size={16} /> Começar limpo com meus dados reais
          </button>

          <button
            className="btn"
            style={{ padding: '10px 16px' }}
            onClick={() => onStartDemo({ currency, locale, yearTheme })}
          >
            <FlaskConical size={15} /> Explorar primeiro com dados de exemplo (Modo Demo)
          </button>
        </div>
      </div>
    </div>
  );
};
