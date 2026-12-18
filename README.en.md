# Life Planner

🌐 **English** | [Ler em Português](README.md)

An **offline-first**, **multi-year** personal web application to organize routines, studies, finances, health, projects, leisure, and goals in one place — featuring PC-to-mobile cloud synchronization via **Firebase**, read-only **Google Calendar & Gmail** integration, **PWA** support, and two live-switchable visual themes (**Modern Binder** and **Classic**).

---

## Key Features

- **Dashboard 2.0:** Daily Index Card with year progress, **Top 3 Priorities**, overdue tasks with 1-click rescheduling, **Upcoming & Inbox**, today's habits, active goals, ongoing projects, subtle alerts, and customizable widget visibility.
- **Planning (Weekly View + General List):** Weekly calendar (52 ISO weeks), Inbox, weekly notes, quick inline editing, visible priorities (`HIGH`, `MEDIUM`, `LOW`) with automatic sorting, and dynamically calculated Portuguese national holidays for any year (including movable holidays).
- **Habits & Routines:** Weekly habit grid grouped by time of day (morning/afternoon/night), weekly targets, and yearly totals.
- **Goals with Flexible Deadlines & Monthly Reviews:** Goals with optional target dates (no forced quarters), percentage progress tracking, and monthly reviews with a memories wall.
- **Studies, University & Projects:** Semester course tracking (ECTS credits, weighted assessments, and automatic task creation in Planning), projects linked to goals and tasks, and a books/courses shelf.
- **Personal Finance:** Categorized income and expenses, 1-click monthly recurring transactions/subscriptions, monthly budget & savings goal tracking, and a 6-month comparison chart (`EUR`, `BRL`, and `USD` support).
- **Health & Wellness:** Daily logging for workouts, duration, sleep, hydration, and mood, configurable personal targets, and 14-day trend charts.
- **Leisure & Wishlist (Linked to Finance):** Wishlist items that can be logged directly as expenses in Finance with 1 click, plus a **Movies & Series** tracker with type distinction, **season** tracking for series, and a **10-star half-star (`0.5`–`10`) rating picker**.
- **Wheel of Life & Reports:** Optional monthly check-ins rendered as an SVG radar chart, plus **Reports & Annual Retrospective** with **Markdown (`.md`)** export and clean **PDF** print styling.
- **Global Search & Quick Capture (`Ctrl+K`):** Instant search across the entire planner, quick task/transaction creation from any screen, and an **Undo** toast on deletions.

---

## Tech Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 8, `lucide-react`, CSS with Light/Dark modes and live switcher between **Modern Binder** (`Bricolage Grotesque` + `Plus Jakarta Sans` + `JetBrains Mono`) and **Classic**.
- **Persistence & Reliability:**
  - Local persistence in `localStorage` using a versioned envelope (`schemaVersion: 2`), full structural validation (`src/utils/validation.ts`), automatic `v1 → v2` migration with pre-migration snapshots, `400ms` debounced saves, and automatic flush on `pagehide` / `visibilitychange`.
  - JSON backup export/import with content preview and confirmation before overwriting.
- **PC + Mobile Cloud Sync:** Firebase Auth (Email/Password) + Cloud Firestore using `runTransaction` for atomic writes and cross-device conflict detection (preventing silent overwrites), plus Firebase Hosting for `https://` PWA access.
- **Google Integrations:** Google Identity Services (client-side read-only OAuth 2.0) for **Google Calendar API** and **Gmail API**.
- **Code Quality & Testing:** `oxlint` and `vitest` covering validation/migration, date/DST/holiday calculations, task sorting, and cloud sync conflict resolution logic.

---

## Running Locally

### Prerequisites
- Node.js 20+ and npm

### Setup
```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment variables for Firebase and Google OAuth
cp .env.example .env.local
# Fill in VITE_FIREBASE_* and VITE_GOOGLE_CLIENT_ID in .env.local

# 3. Start the development server
npm run dev
```

*(Without `.env.local`, the app runs normally in local/offline mode and also lets you paste `firebaseConfig` and the Google OAuth Client ID directly under **Config & Google**.)*

### Available Scripts
- `npm run dev` — starts the Vite development server
- `npm run lint` — runs `oxlint` across the codebase
- `npm test` — runs the Vitest unit test suite
- `npm run build` — type-checks (`tsc -b`) and builds the production bundle to `dist/`

---

## Deploying to Firebase Hosting

1. Create a project in the [Firebase Console](https://console.firebase.google.com/), enable **Authentication (Email/Password)** and **Firestore Database**.
2. Deploy the security rules in `firestore.rules` (restricts read/write access strictly to the authenticated user's own `uid`).
3. Configure `.env.local` and deploy:
```bash
npm run build
npx firebase-tools deploy
```
