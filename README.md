# TodoList

[![E2E Tests](https://github.com/RadekCap/todolist/actions/workflows/e2e-tests.yml/badge.svg)](https://github.com/RadekCap/todolist/actions/workflows/e2e-tests.yml)
[![Unit Tests](https://github.com/RadekCap/todolist/actions/workflows/unit-tests.yml/badge.svg)](https://github.com/RadekCap/todolist/actions/workflows/unit-tests.yml)
[![CSS Selector Check](https://github.com/RadekCap/todolist/actions/workflows/css-selector-check.yml/badge.svg)](https://github.com/RadekCap/todolist/actions/workflows/css-selector-check.yml)
[![Deploy to GitHub Pages](https://github.com/RadekCap/todolist/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/RadekCap/todolist/actions/workflows/deploy-pages.yml)

A full-featured, single-page GTD (Getting Things Done) application with end-to-end encryption, cloud sync, and zero build step — built entirely with vanilla HTML, CSS, and JavaScript.

**Live at:** https://radekcap.github.io/todolist/

## Features

- **GTD Workflow** — Inbox, Next Action, Scheduled, Waiting For, Someday/Maybe, and Done views
- **Projects & Areas** — Organize tasks into projects, group projects into areas of responsibility
- **Project Templates** — Save reusable project blueprints and create new projects from them in one click
- **Recurring Tasks** — Daily, weekly, monthly, and custom recurrence rules
- **Todo Checklists** — Encrypted, one-level checklist items on ordinary and recurring todos
- **End-to-End Encryption** — AES-256-GCM encryption with PBKDF2 key derivation — your data is encrypted before it leaves the browser
- **User Authentication** — Secure email/password auth via Supabase
- **Cross-device Sync** — Real-time cloud sync across all your devices
- **Due Dates** — Smart date labels, overdue indicators, and date-grouped views
- **Scheduled Calendar** — Switch between the date-grouped list and a month calendar for dated tasks
- **Categories, Contexts & Priorities** — Filter and organize with custom tags
- **Search** — Full-text search across all todos
- **Multi-format Export** — Export to Text, JSON, CSV, or XML
- **Keyboard Shortcuts** — `N` for new todo, `1-6` for GTD views, `Shift+1-9` for areas
- **Drag & Drop** — Reorder projects, assign todos to projects, reorder template items
- **Three Themes** — Glass, Dark, and Clear with comfortable/compact density modes
- **Session Lock** — Lock the app without signing out, unlock with your password
- **Responsive Design** — Works on desktop, tablet, and mobile

## Tech Stack

- **Frontend:** Vanilla HTML, CSS, JavaScript (ES6 modules) — no build step, no framework
- **Backend:** Supabase (PostgreSQL + Auth + Row Level Security)
- **Hosting:** GitHub Pages
- **CI/CD:** GitHub Actions (E2E tests, unit tests, CSS validation, auto-deploy)

## Test Suite

This project maintains a comprehensive test suite spanning unit and end-to-end tests.

| Layer | Tests | Files | Scope |
|-------|-------|-------|----------|
| **Unit** (Vitest) | 1,193 | 28 | Services, utilities, UI, and core modules |
| **E2E** (Playwright) | 425 | 68 | Auth, todos, projects, navigation, settings, recurrence, and more |
| **Total** | **1,618** | **96** | |

- Counts checked on 2026-11-30 with `npm run test:unit` and `npx playwright test --list`
- Unit tests run with the **v8 coverage provider** and cover all services, utilities, and core modules
- E2E tests run against a **local Supabase instance** in eight Chromium groups and one WebKit smoke group
- CSS selectors are validated against `index.html` on every commit via a pre-commit hook and CI

## Getting Started

1. Clone the repository
2. Run `npm install` (installs dev dependencies and pre-commit hook)
3. Open `index.html` in a browser
4. The app connects to Supabase cloud — no local database setup required

The checklist feature requires `migrations/018_todo_checklist_items.sql` in the connected Supabase database. Until it is applied, the rest of the app remains available and checklist controls stay hidden.

## Architecture

```
app.js (TodoApp)         ← Orchestrator: DOM refs, event listeners, modal management
    ↓
src/ui/                  ← Rendering: builds DOM, handles display logic
    ↓
src/services/            ← Business logic: Supabase CRUD, filtering, encryption
    ↓
src/core/                ← Foundation: Supabase client, reactive Store, EventBus
src/utils/               ← Shared helpers: security, crypto, dates, recurrence
```

No build step — all code runs as static ES6 modules served directly by GitHub Pages.

## License

Licensed under the [MIT License](LICENSE).
