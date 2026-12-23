# NEST — Household Finance Management

A calm, modern, privacy-first household finance management web application built with the approved muted dusty-blue & soft-grey NEST visual identity and the exact original illustrated family avatars.

## Quick Start

Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari) — no Node.js server or build step required.

### Sample Demo Accounts (Password: `nest1234`)
- **Arjun Sharma (`arjun@nest-demo.local`)** — Household Administrator (full access)
- **Meera Sharma (`meera@nest-demo.local`)** — Spouse (custom section permissions; Investments restricted)
- **Vihaan Sharma (`vihaan@nest-demo.local`)** — Child / Limited view (Expenses, Budgets & Savings only)

You can also click **Create household** on the welcome screen to start a brand-new isolated household where you become the administrator.

## Visual Assets

All 12 illustrated portraits in `assets/avatars/` and the brand artwork in `assets/brand/` were extracted directly from the approved NEST reference design:
- `arjun.png`, `meera.png`, `vihaan.png`, `anaya.png`
- `avatar-f1.png` – `avatar-f4.png`, `avatar-m1.png` – `avatar-m4.png`
- `hero-nest.jpg`, `family-banner.jpg`, `nest-favicon.svg`

If you have higher-resolution standalone PNGs for any avatar, you can replace the matching file in `assets/avatars/` with no code changes.

## Key Modules
- **Homepage / Dashboard** — Calm navigation hub with privacy-first design (no exact totals or sensitive figures shown directly on the homepage)
- **Income** — Monthly recurring carry-forward schedules + one-time income; expected vs received strictly separated
- **Expenses** — Paid By & Expense For (single/multiple/household), separate payment methods, **smart matching suggestions** to link pending recurring payments & EMIs without duplicates
- **Budgets** — Overall, category, and optional member-wise budgets with 80% / 100% alerts
- **Loans** — Manual tracking, EMI history, explicit confirmation before marking paid (never auto-paid)
- **Recurring Payments** — Weekly/monthly/quarterly/yearly bills with variable amounts & link-to-existing-expense flow
- **Savings Goals** — Household & personal goals; contributions excluded from ordinary expenses
- **Investments** — Manual tracking separating Joint vs Individual holdings (no double-counting) and omitting members without holdings
- **Financial Overview** — 9 interactive SVG chart sections, 7 statistical KPIs, Month/Quarter/Year/Member/Category/Payment filters, period comparison, and clickable category drill-down
- **Reports & Downloads** — Multi-worksheet Excel export (`Summary`, `Income`, `Expenses`, `Budgets`, `Loans`, `Savings`, `Investments`) and print-ready PDF report
- **Family Members & Access/Permissions** — Tracking-only members supported, per-section permission toggles enforced at the data layer, audit log
- **Alerts & Reminders** — Live reminders, browser Notification API integration, and gentle Web Audio NEST chime sound

## Security Note
Because this machine has no local Node.js/PostgreSQL runtime installed, NEST runs locally in the browser using salted SHA-256 hashing and household-scoped storage keys for immediate usability. For production deployment with server-side authentication, encryption at rest, and strict multi-tenant database isolation, pair the frontend with the companion PostgreSQL Row-Level Security schema in [`docs/schema.sql`](docs/schema.sql).

