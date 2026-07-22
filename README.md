# Ledger — Budget Planner

A monochrome, statement-styled budget planner. Track income and expenses,
categorize spending, set monthly budget limits, and get auto-generated
insights — all running locally in the browser with no backend required.

## Run it locally

No install, no build step:

1. Unzip this folder.
2. Double-click `index.html` (or right-click → Open with → your browser).

That's it. Data is saved to your browser's `localStorage`, so it persists
between visits on the same device/browser.

Optional: to serve it over a local address instead of `file://`:

```bash
cd budget-planner
python3 -m http.server 8080
# then open http://localhost:8080
```

## Features

- **Income & expense tracking** — add, edit, and delete entries with amount,
  description, category, and date.
- **Categorization** — 9 expense categories (Food & Dining, Rent & Housing,
  Transport, Utilities, Entertainment, Shopping, Health, Education, Other)
  and 5 income categories, each with a distinct monochrome pattern swatch.
- **Monthly register** — filter by All / Income / Expense, browse any month
  with the ‹ › navigator.
- **Spending-by-category chart** — proportional bars, patterned instead of
  colored, so the breakdown reads clearly in black & white.
- **Budgets** — set a monthly limit per expense category; progress bars flag
  categories that are near or over budget.
- **Smart insights** — auto-generated, plain-language observations:
  top spending category, savings rate, month-over-month spending trend,
  budget overage warnings, and largest single expense.
- **CSV export** — download the current month's register.
- **Reset** — clear all stored data in one click.
- Fully responsive, keyboard-focus visible, no external runtime dependencies
  (fonts load from Google Fonts; everything else is vanilla HTML/CSS/JS).

Sample data is seeded on first run so the dashboard isn't empty — delete it
via **Reset data** in the footer whenever you're ready to log your own numbers.

## Deploying (for the assignment's "Live Deployed URL")

This is a static site — three files, no build step — so any static host works.
Vercel is the fastest path:

1. Push this folder to a new GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **New Project** → import that repo.
3. Framework preset: **Other** (no build command needed). Deploy.
4. Vercel gives you a live `*.vercel.app` URL — that's your submission link.

(No Supabase/database is required for this version — all data lives in the
browser. If your assignment requires server-side/shared storage instead of
localStorage, say so and it can be wired up to Supabase.)

## Files

```
budget-planner/
├── index.html   — markup & structure
├── style.css    — monochrome design system
├── script.js    — state, rendering, insights logic
└── README.md    — this file
```
