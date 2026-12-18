# Life Planner

🌐 [Read in English](README.en.md) | **Português**

Aplicação web pessoal **offline-first** e **multi-ano** para organizar rotina, estudos, finanças, saúde, projetos, lazer e metas em um único lugar — com sincronização em nuvem entre PC e celular via **Firebase**, integração somente leitura com **Google Calendar & Gmail**, suporte a **PWA** e dois estilos visuais alternáveis (**Fichário Moderno** e **Clássico**).

---

## Principais Funcionalidades

- **Dashboard 2.0:** Ficha Diária com progresso do ano, **Top 3 Prioridades**, tarefas atrasadas com reagendamento em 1 clique, **Próximas & Inbox**, hábitos de hoje, metas ativas, projetos em andamento, alertas discretos e personalização de blocos.
- **Planejamento (Visão Semana + Lista Geral):** calendário semanal (52 semanas ISO), Inbox, notas semanais, edição rápida inline, prioridades (`ALTA`, `MÉDIA`, `BAIXA`) com ordenação automática e feriados nacionais de Portugal calculados dinamicamente para qualquer ano (incluindo feriados móveis).
- **Hábitos & Rotinas:** grade semanal por período (manhã/tarde/noite), meta semanal e acumulado anual.
- **Metas com Prazo Livre & Revisão Mensal:** metas com data-alvo opcional (sem trimestres obrigatórios), progresso percentual e revisão mensal com mural de memórias.
- **Estudos, Faculdade & Projetos:** gestão de cadeiras/disciplinas do semestre (ECTS, avaliações com peso e média ponderada gerando tarefas automaticamente no Planejamento), projetos vinculados a metas e tarefas, e estante de livros/cursos.
- **Finanças Pessoais:** receitas e despesas por categoria, lançamentos recorrentes/assinaturas aplicáveis com 1 clique por mês, orçamento mensal, reserva e comparativo dos últimos 6 meses (suporte a `EUR`, `BRL` e `USD`).
- **Saúde & Bem-estar:** registro diário de treino, duração, sono, hidratação e humor, metas pessoais configuráveis e tendências dos últimos 14 dias.
- **Lazer & Wishlist (Integrada às Finanças):** lista de desejos que lança a compra direto em Finanças com 1 clique, e catálogo de **Filmes & Séries** com diferenciação de tipo, controle de **temporada** em séries e avaliação de **10 estrelas de 0,5 em 0,5**.
- **Roda da Vida & Relatórios:** check-in mensal opcional em gráfico radar SVG e tela de **Relatórios & Retrospectiva Anual** com exportação em **Markdown (`.md`)** e impressão limpa em **PDF**.
- **Busca Global & Captura Rápida (`Ctrl+K`):** pesquisa instantânea em todo o planner e criação rápida de tarefas ou lançamentos financeiros de qualquer tela, além de barra **Desfazer (Undo)** ao excluir itens.

---

## Stack & Arquitetura

- **Frontend:** React 19, TypeScript, Vite 8, `lucide-react`, CSS com temas Claro/Escuro e seletor ao vivo entre **Fichário Moderno** (`Bricolage Grotesque` + `Plus Jakarta Sans` + `JetBrains Mono`) e **Clássico**.
- **Persistência & Confiabilidade:**
  - Armazenamento local em `localStorage` com envelope versionado (`schemaVersion: 2`), validação estrutural completa (`src/utils/validation.ts`), migração automática `v1 → v2` com snapshots de segurança, debounce de `400ms` e *flush* automático em `pagehide` / `visibilitychange`.
  - Exportação e importação de backups em `.json` com prévia de conteúdo e confirmação antes de sobrescrever.
- **Sincronização PC + Celular:** Firebase Auth (E-mail/Senha) + Cloud Firestore usando `runTransaction` para escrita atômica e detecção de conflitos entre dispositivos (sem sobrescrita silenciosa), além de Firebase Hosting para acesso PWA em `https://`.
- **Integrações Google:** Google Identity Services (OAuth 2.0 client-side somente leitura) para **Google Calendar API** e **Gmail API**.
- **Qualidade & Testes:** `oxlint` e `vitest` cobrindo validação/migração, cálculos de datas/DST/feriados, ordenação de tarefas e lógica de decisão de conflitos no sync.

---

## Como Rodar Localmente

### Pré-requisitos
- Node.js 20+ e npm

### Passo a passo
```bash
# 1. Instalar dependências
npm install

# 2. (Opcional) Configurar variáveis de ambiente para Firebase e Google OAuth
cp .env.example .env.local
# Preencha VITE_FIREBASE_* e VITE_GOOGLE_CLIENT_ID no .env.local

# 3. Iniciar servidor de desenvolvimento
npm run dev
```

*(Sem o `.env.local`, o aplicativo funciona normalmente em modo local/offline e também permite colar o `firebaseConfig` e o Google OAuth Client ID diretamente na aba **Config & Google**.)*

### Scripts Disponíveis
- `npm run dev` — inicia o ambiente de desenvolvimento Vite
- `npm run lint` — executa o `oxlint` em todo o projeto
- `npm test` — executa a suíte de testes unitários com Vitest
- `npm run build` — verifica tipos (`tsc -b`) e gera o bundle de produção em `dist/`

---

## Deploy no Firebase Hosting

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/), ative **Authentication (E-mail/senha)** e **Firestore Database**.
2. Publique as regras de segurança em `firestore.rules` (restringe leitura e escrita apenas ao próprio `uid` autenticado).
3. Configure `.env.local` e publique com:
```bash
npm run build
npx firebase-tools deploy
```
