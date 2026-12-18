import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FlaskConical,
  KeyRound,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, LocaleCode, PlannerState, UserPreferences } from '../types/planner';
import { exportPlannerBackup, parseAndValidateBackupJson } from '../utils/storage';
import { parseFirebaseConfigInput, type FirebaseWebConfig } from '../utils/firebase';
import type { CloudSyncStatus } from '../hooks/useCloudSync';
import type { ValidationResult } from '../utils/validation';

interface CloudSyncProps {
  isConfigured: boolean;
  isEnvConfigured: boolean;
  projectId?: string;
  userEmail?: string | null;
  status: CloudSyncStatus;
  error: string | null;
  lastSyncedAt: string | null;
  onSaveConfig: (cfg: FirebaseWebConfig) => void;
  onClearConfig: () => void;
  onSignIn: (email: string, password: string) => void;
  onSignUp: (email: string, password: string) => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

interface SettingsViewProps {
  state: PlannerState;
  onUpdateYearTheme: (themeText: string) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onToggleTheme: () => void;
  onSaveClientId: (clientId: string) => void;
  onSyncGoogle: (clientId?: string) => void;
  onDisconnectGoogle: () => void;
  googleAutoSyncActive: boolean;
  googleLoading: boolean;
  googleError: string | null;
  cloudSync: CloudSyncProps;
  onImportBackup: (newState: PlannerState) => void;
  preSyncSnapshotAt: string | null;
  onRestorePreSyncSnapshot: () => boolean;
  onLoadDemo: () => void;
  onResetAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  onUpdateYearTheme,
  onUpdatePreferences,
  onToggleTheme,
  onSaveClientId,
  onSyncGoogle,
  onDisconnectGoogle,
  googleAutoSyncActive,
  googleLoading,
  googleError,
  cloudSync,
  onImportBackup,
  preSyncSnapshotAt,
  onRestorePreSyncSnapshot,
  onLoadDemo,
  onResetAll,
}) => {
  const [clientIdDraft, setClientIdDraft] = useState<string | null>(null);
  const [yearThemeDraft, setYearThemeDraft] = useState<string | null>(null);
  const [fbConfigText, setFbConfigText] = useState('');
  const [fbEmail, setFbEmail] = useState('');
  const [fbPassword, setFbPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'success' | 'danger'; text: string } | null>(
    null
  );
  const [pendingImport, setPendingImport] = useState<ValidationResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const clientIdInput = clientIdDraft ?? state.googleConfig.clientId;
  const yearThemeInput = yearThemeDraft ?? state.yearTheme;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reseta o input para permitir selecionar o mesmo arquivo novamente
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = parseAndValidateBackupJson(String(reader.result));
      if (!result.valid || !result.state) {
        setPendingImport(null);
        setStatusMsg({
          kind: 'danger',
          text: result.errors[0] || 'Arquivo JSON inválido para o Life Planner.',
        });
        return;
      }
      setStatusMsg(null);
      setPendingImport(result);
    };
    reader.onerror = () => {
      setStatusMsg({ kind: 'danger', text: 'Não foi possível ler o arquivo selecionado.' });
    };
    reader.readAsText(file);
  };

  const confirmImport = () => {
    if (!pendingImport?.state) return;
    onImportBackup(pendingImport.state);
    setPendingImport(null);
    setClientIdDraft(null);
    setYearThemeDraft(null);
    setStatusMsg({ kind: 'success', text: 'Backup validado e restaurado com sucesso!' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="grid-2">
        {/* Personalização e Preferências */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Personalização & Preferências</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label
                htmlFor="settings-year-theme"
                style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
              >
                Lema / Foco Pessoal
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="settings-year-theme"
                  className="input"
                  value={yearThemeInput}
                  onChange={(e) => setYearThemeDraft(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    onUpdateYearTheme(yearThemeInput.trim() || 'Constância, Clareza e Evolução');
                    setYearThemeDraft(null);
                    setStatusMsg({ kind: 'success', text: 'Lema atualizado!' });
                  }}
                >
                  Salvar
                </button>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label
                  htmlFor="settings-currency"
                  style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                >
                  Moeda
                </label>
                <select
                  id="settings-currency"
                  className="select"
                  value={state.preferences.currency}
                  onChange={(e) =>
                    onUpdatePreferences({ currency: e.target.value as CurrencyCode })
                  }
                >
                  <option value="EUR">Euro (€)</option>
                  <option value="BRL">Real (R$)</option>
                  <option value="USD">Dólar ($)</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="settings-locale"
                  style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
                >
                  Formato (Locale)
                </label>
                <select
                  id="settings-locale"
                  className="select"
                  value={state.preferences.locale}
                  onChange={(e) =>
                    onUpdatePreferences({ locale: e.target.value as LocaleCode })
                  }
                >
                  <option value="pt-PT">Português (Portugal)</option>
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
            </div>

            <div className="list-row">
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Estilo Visual</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Alternar entre Fichário Moderno e o design Clássico original
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  className={`btn btn-sm ${(state.preferences.designStyle ?? 'binder') === 'binder' ? 'btn-primary' : ''}`}
                  onClick={() => onUpdatePreferences({ designStyle: 'binder' })}
                >
                  Fichário
                </button>
                <button
                  className={`btn btn-sm ${state.preferences.designStyle === 'classic' ? 'btn-primary' : ''}`}
                  onClick={() => onUpdatePreferences({ designStyle: 'classic' })}
                >
                  Clássico
                </button>
              </div>
            </div>

            <div className="list-row">
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Aparência</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Alternar entre modo claro e escuro
                </div>
              </div>
              <button className="btn" onClick={onToggleTheme}>
                {state.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                {state.theme === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
              </button>
            </div>
          </div>
        </div>

        {/* Backup e Dados */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Backup & Segurança dos Dados</div>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: 0, lineHeight: 1.5 }}>
            Seus dados ficam salvos localmente neste navegador (schema v2). Exporte backups
            regulares em JSON para portabilidade e segurança.
          </p>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => exportPlannerBackup(state)}>
              <Download size={15} /> Exportar Backup (.json)
            </button>
            <button className="btn" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} /> Importar Backup
            </button>
            {preSyncSnapshotAt && (
              <button
                className="btn"
                onClick={() => {
                  if (
                    window.confirm(
                      'Restaurar o estado local salvo automaticamente antes da última sincronização/importação?'
                    )
                  ) {
                    const ok = onRestorePreSyncSnapshot();
                    setStatusMsg(
                      ok
                        ? { kind: 'success', text: 'Snapshot anterior restaurado com sucesso!' }
                        : { kind: 'danger', text: 'Snapshot não encontrado.' }
                    );
                  }
                }}
              >
                <RotateCcw size={15} /> Restaurar Snapshot Anterior
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>

          {/* Prévia e confirmação de importação */}
          {pendingImport?.summary && (
            <div
              style={{
                marginTop: '14px',
                padding: '14px',
                borderRadius: '10px',
                border: '1px solid var(--accent)',
                background: 'var(--accent-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                Confirmar restauração de backup (Schema v{pendingImport.summary.schemaVersion})
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text)', lineHeight: 1.5 }}>
                Este arquivo vai substituir seus dados atuais por:{' '}
                <strong>{pendingImport.summary.tasksCount}</strong> tarefas,{' '}
                <strong>{pendingImport.summary.habitsCount}</strong> hábitos,{' '}
                <strong>{pendingImport.summary.goalsCount}</strong> metas,{' '}
                <strong>{pendingImport.summary.transactionsCount}</strong> lançamentos financeiros,{' '}
                <strong>{pendingImport.summary.healthLogsCount}</strong> registros de saúde,{' '}
                <strong>{pendingImport.summary.projectsCount}</strong> projetos e{' '}
                <strong>{pendingImport.summary.readingsCount}</strong> leituras.
              </div>
              {pendingImport.warnings.length > 0 && (
                <div style={{ fontSize: '12px', color: 'var(--warning)' }}>
                  Avisos: {pendingImport.warnings.length} item(ns) com formato parcial foram
                  ajustados automaticamente.
                </div>
              )}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={confirmImport}>
                  <CheckCircle2 size={14} /> Confirmar e Restaurar
                </button>
                <button className="btn btn-sm" onClick={() => setPendingImport(null)}>
                  <X size={14} /> Cancelar
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`badge ${statusMsg.kind === 'success' ? 'badge-success' : 'badge-danger'}`}
              style={{ marginTop: '12px', padding: '8px 12px', borderRadius: '10px' }}
            >
              {statusMsg.text}
            </div>
          )}

          <div
            style={{
              marginTop: '18px',
              paddingTop: '14px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            <button
              className="btn btn-sm"
              onClick={() => {
                if (
                  window.confirm(
                    'Carregar dados de exemplo (Modo Demo)? Seus dados atuais serão substituídos (um snapshot prévio ficará salvo).'
                  )
                ) {
                  onLoadDemo();
                  setClientIdDraft(null);
                  setYearThemeDraft(null);
                  setStatusMsg({ kind: 'success', text: 'Modo Demo carregado.' });
                }
              }}
            >
              <FlaskConical size={14} /> Carregar Modo Demo
            </button>

            <button
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (
                  window.confirm(
                    'Tem certeza? Isso apagará todos os dados atuais e começará com o planner limpo.'
                  )
                ) {
                  onResetAll();
                  setClientIdDraft(null);
                  setYearThemeDraft(null);
                  setStatusMsg({ kind: 'success', text: 'Dados limpos com sucesso.' });
                }
              }}
            >
              <AlertTriangle size={14} /> Limpar tudo (Começar limpo)
            </button>
          </div>
        </div>
      </div>

      {/* Integração Google Calendar + Gmail */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <KeyRound size={16} color="var(--accent)" /> Integração Google Calendar & Gmail
          </div>
          {googleAutoSyncActive ? (
            <span className="badge badge-success">
              Sincronização automática ativa
              {state.googleConfig.userEmail ? ` • ${state.googleConfig.userEmail}` : ''}
            </span>
          ) : (
            <span className="badge">Desconectado</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label
              htmlFor="settings-google-client-id"
              style={{ fontSize: '12px', fontWeight: 600, display: 'block', marginBottom: '6px' }}
            >
              Google OAuth 2.0 Client ID
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                id="settings-google-client-id"
                className="input"
                style={{ flex: 1, minWidth: '260px' }}
                placeholder="Ex: 1234567890-abcdefg.apps.googleusercontent.com"
                value={clientIdInput}
                onChange={(e) => setClientIdDraft(e.target.value)}
              />
              <button
                className="btn btn-primary"
                onClick={() => {
                  onSaveClientId(clientIdInput.trim());
                  setClientIdDraft(null);
                  setStatusMsg({ kind: 'success', text: 'Client ID salvo!' });
                }}
              >
                Salvar Client ID
              </button>
              <button
                className="btn"
                onClick={() => {
                  onSyncGoogle(clientIdInput.trim());
                  setClientIdDraft(null);
                }}
                disabled={googleLoading || !clientIdInput.trim()}
              >
                <RefreshCw size={14} />
                {googleLoading
                  ? 'Conectando...'
                  : googleAutoSyncActive
                  ? 'Sincronizar Agora'
                  : 'Conectar & Ativar Auto-Sync'}
              </button>
              {googleAutoSyncActive && (
                <button
                  className="btn btn-danger"
                  onClick={() => {
                    onDisconnectGoogle();
                    setStatusMsg({
                      kind: 'success',
                      text: 'Google desconectado. Sincronização automática desativada.',
                    });
                  }}
                  disabled={googleLoading}
                >
                  <LogOut size={14} /> Desconectar
                </button>
              )}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>
              Acesso somente leitura direto do seu navegador ao Google. O token de sessão fica
              apenas em memória da aba (<code>sessionStorage</code>) e o cache local atualiza a cada
              5 min enquanto conectado.
            </div>
          </div>

          {googleError && (
            <div className="badge badge-danger" style={{ padding: '10px', borderRadius: '10px' }}>
              {googleError}
            </div>
          )}

          <div
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '14px',
              fontSize: '13px',
              lineHeight: 1.6,
            }}
          >
            <strong>Como obter seu Client ID gratuito (leva ~5 min):</strong>
            <ol style={{ margin: '6px 0 0', paddingLeft: '18px', color: 'var(--text-secondary)' }}>
              <li>
                Acesse <strong>console.cloud.google.com</strong> e crie um projeto (ex: <em>Life Planner</em>).
              </li>
              <li>
                No menu <strong>APIs e Serviços &gt; Biblioteca</strong>, ative a{' '}
                <strong>Google Calendar API</strong> e a <strong>Gmail API</strong>.
              </li>
              <li>
                Em <strong>Tela de permissão OAuth</strong>, escolha <strong>Externo</strong>,
                preencha o nome do app e adicione seu e-mail em <strong>Usuários de teste</strong>.
              </li>
              <li>
                Em <strong>Credenciais &gt; Criar credenciais &gt; ID do cliente OAuth</strong>,
                escolha <strong>Aplicativo da Web</strong> e adicione{' '}
                <code>{window.location.origin}</code> em <em>Origens JavaScript autorizadas</em>.
              </li>
              <li>Copie o Client ID gerado, cole acima e clique em <strong>Conectar & Ativar Auto-Sync</strong>.</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Sincronização em Nuvem — PC + Celular (Firebase) */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            {cloudSync.userEmail ? (
              <Cloud size={16} color="var(--success)" />
            ) : (
              <CloudOff size={16} color="var(--accent)" />
            )}{' '}
            Sincronização em Nuvem — PC + Celular (Firebase)
          </div>
          {cloudSync.userEmail ? (
            <span className="badge badge-success">
              {cloudSync.status === 'syncing'
                ? 'Sincronizando...'
                : cloudSync.status === 'conflict'
                ? 'Conflito pendente'
                : 'Sincronizado'}{' '}
              • {cloudSync.userEmail}
            </span>
          ) : cloudSync.isConfigured ? (
            <span className="badge badge-accent">Configurado ({cloudSync.projectId})</span>
          ) : (
            <span className="badge">Não configurado</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {!cloudSync.isConfigured ? (
            <>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Cole abaixo o bloco <code>firebaseConfig</code> do seu aplicativo Web no{' '}
                <strong>Firebase Console</strong> (ou configure via arquivo <code>.env.local</code>)
                para sincronizar automaticamente entre computador e celular.
              </p>
              <textarea
                className="textarea"
                rows={5}
                placeholder={'{\n  "apiKey": "...",\n  "authDomain": "...",\n  "projectId": "...",\n  "appId": "..."\n}'}
                value={fbConfigText}
                onChange={(e) => setFbConfigText(e.target.value)}
              />
              <div>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    const parsed = parseFirebaseConfigInput(fbConfigText);
                    if (!parsed) {
                      setStatusMsg({
                        kind: 'danger',
                        text: 'Configuração Firebase inválida. Verifique se apiKey, authDomain, projectId e appId estão presentes.',
                      });
                      return;
                    }
                    cloudSync.onSaveConfig(parsed);
                    setFbConfigText('');
                    setStatusMsg({
                      kind: 'success',
                      text: `Firebase configurado (${parsed.projectId})! Agora crie sua conta ou faça login abaixo.`,
                    });
                  }}
                >
                  Salvar Configuração Firebase
                </button>
              </div>
            </>
          ) : !cloudSync.userEmail ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="grid-2">
                <input
                  type="email"
                  className="input"
                  placeholder="Seu e-mail"
                  value={fbEmail}
                  onChange={(e) => setFbEmail(e.target.value)}
                />
                <input
                  type="password"
                  className="input"
                  placeholder="Sua senha (mín. 6 caracteres)"
                  value={fbPassword}
                  onChange={(e) => setFbPassword(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary"
                  disabled={cloudSync.status === 'syncing' || !fbEmail.trim() || fbPassword.length < 6}
                  onClick={() => cloudSync.onSignIn(fbEmail, fbPassword)}
                >
                  Entrar
                </button>
                <button
                  className="btn"
                  disabled={cloudSync.status === 'syncing' || !fbEmail.trim() || fbPassword.length < 6}
                  onClick={() => cloudSync.onSignUp(fbEmail, fbPassword)}
                >
                  Criar Conta (1ª vez)
                </button>
                {!cloudSync.isEnvConfigured && (
                  <button className="btn btn-danger btn-sm" onClick={cloudSync.onClearConfig}>
                    Trocar configuração Firebase
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                className="btn btn-primary btn-sm"
                disabled={cloudSync.status === 'syncing'}
                onClick={cloudSync.onSyncNow}
              >
                <RefreshCw size={14} /> Sincronizar Agora
              </button>
              <button className="btn btn-danger btn-sm" onClick={cloudSync.onSignOut}>
                <LogOut size={14} /> Sair da Nuvem
              </button>
              {cloudSync.lastSyncedAt && (
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Última sincronização:{' '}
                  {new Date(cloudSync.lastSyncedAt).toLocaleString(state.preferences.locale)}
                </span>
              )}
            </div>
          )}

          {cloudSync.error && (
            <div className="badge badge-danger" style={{ padding: '10px', borderRadius: '10px' }}>
              {cloudSync.error}
            </div>
          )}

          <div
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '14px',
              fontSize: '13px',
              lineHeight: 1.6,
            }}
          >
            <strong>Resumo rápido de ativação no Firebase Console:</strong>
            <ol style={{ margin: '6px 0 0', paddingLeft: '18px', color: 'var(--text-secondary)' }}>
              <li>
                Acesse <strong>console.firebase.google.com</strong> e adicione o Firebase ao seu
                projeto <em>Life Planner</em> (ou crie um novo).
              </li>
              <li>
                Ative <strong>Authentication → Sign-in method → E-mail/senha</strong>.
              </li>
              <li>
                Ative <strong>Firestore Database → Criar banco de dados</strong> (região Europa, ex: <code>eur3</code>) e publique as regras do arquivo <code>firestore.rules</code> do projeto.
              </li>
              <li>
                Em <strong>Configurações do Projeto → Seus aplicativos → Web (&lt;/&gt;)</strong>,
                copie o objeto <code>firebaseConfig</code> e cole acima (ou no arquivo <code>.env.local</code> antes de publicar no <strong>Firebase Hosting</strong>).
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
