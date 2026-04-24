# Pocket Budget - Complete App Documentation

## 1. Product Overview

Pocket Budget is a local-first personal finance app for couples, built with Expo + React Native.
It supports:

- day-to-day expense tracking
- loan tracking and repayment recording
- shared expense split accounting
- theme, currency, and text-size preferences
- custom categories
- local + Google Drive backup/restore

Core design principles:

- offline-first local storage (SQLite)
- fast transaction entry
- couple-aware accounting (`mine`, `hers`, `shared`)
- simple, direct workflows with minimal setup

## 2. Tech Stack

- **Framework**: Expo + React Native
- **Routing**: Expo Router (file-based)
- **Storage**: Expo SQLite
- **ORM**: Drizzle ORM (`drizzle-orm/expo-sqlite`)
- **State strategy**:
  - persistent state in SQLite
  - reactive reads with `useLiveQuery`
  - local UI state via React hooks
- **Date/Time Picker**: `@react-native-community/datetimepicker`
- **Haptics**: `expo-haptics`
- **Backup transport**:
  - local JSON import/export/share
  - optional Google OAuth + Drive app-data storage

## 3. App Architecture

### 3.1 Navigation Structure

- Root stack in [app/_layout.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/_layout.tsx)
- Tab navigator in [app/(tabs)/_layout.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/(tabs)/_layout.tsx)

Primary tabs:

- Home: [app/(tabs)/index.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/(tabs)/index.tsx)
- History: [app/(tabs)/explore.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/(tabs)/explore.tsx)
- Settings: [app/(tabs)/settings.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/(tabs)/settings.tsx)

Stack/detail screens:

- Add Transaction: [app/add-transaction.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/add-transaction.tsx)
- Transaction Detail: [app/transactions/[id].tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/transactions/[id].tsx)
- Balances: [app/balances.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/balances.tsx)
- Settings - People: [app/settings-people.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/settings-people.tsx)
- Settings - Currency: [app/settings-currency.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/settings-currency.tsx)
- Settings - Text Size: [app/settings-text-size.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/settings-text-size.tsx)
- Library - Categories: [app/library-categories.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/library-categories.tsx)
- Library - Backups: [app/library-backups.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/library-backups.tsx)
- Template Modal screen: [app/modal.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/modal.tsx)

### 3.2 Theming + Preferences Context

- Theme palette and tokens: [constants/budget.ts](/Users/damidushalinda/Projects/rn-transactions-app/constants/budget.ts)
- Theme/text/currency enums + helpers: [constants/theme.ts](/Users/damidushalinda/Projects/rn-transactions-app/constants/theme.ts)
- Runtime theme hook: [hooks/use-budget-theme.ts](/Users/damidushalinda/Projects/rn-transactions-app/hooks/use-budget-theme.ts)
- Preferences provider: [components/app-preferences-provider.tsx](/Users/damidushalinda/Projects/rn-transactions-app/components/app-preferences-provider.tsx)

## 4. Full Feature Set

## 4.1 Transaction Management

### Create transaction

From Add Transaction screen:

- amount entry
- scope: `mine`, `hers`, `shared`
- type behavior driven by payment status (`paid` => expense, `unpaid` => loan)
- who created entry
- recorded-on-behalf-of person
- date presets: `today`, `yesterday`, `custom`
- category chips (default + custom)
- title and notes

For **shared** transactions:

- payer mode: me / partner / both
- contribution splits
- share mode: equal / custom
- validation that contribution/share sums match total

Implementation:

- UI form: [components/transaction-form.tsx](/Users/damidushalinda/Projects/rn-transactions-app/components/transaction-form.tsx)
- mutation: `createTransactionV2()` in [db/index.ts](/Users/damidushalinda/Projects/rn-transactions-app/db/index.ts)

### Read/list transactions

- recent list on Home (`recentExpensesQuery`)
- month list on Home (`expensesForMonthQuery`)
- full history list on History (`allExpensesQuery`)
- grouped by day in History (`groupExpensesByDay`)

### Delete transaction

- available from Transaction Detail
- deletes transaction plus related repayments/contributions/shares

### Loan lifecycle

Loan transaction support includes:

- unpaid/paid status
- settlement status (`open`, `partial`, `settled`, `none`)
- repayment recording
- automatic settlement recalculation
- manual toggle paid/unpaid for loans

### Transaction breakdown

For a transaction detail view, app computes:

- repayments list + totals
- contribution list + totals
- share list + totals
- remaining loan balance

## 4.2 Couple/Shared Accounting

People model:

- `person_self` and `person_partner` seeded automatically
- names editable in Settings > People

Shared accounting uses:

- contribution records (`transaction_contributions`)
- share records (`transaction_shares`)
- loan repayment records (`loan_repayments`)

Balances screen provides:

- she owes me
- I owe her
- net balance

Balance computation includes:

- all shared transaction contribution/share deltas
- outstanding loan exposure by owner

## 4.3 Dashboard and Insights

Home screen provides:

- month total (scope-filtered)
- scope chips (`all`, `mine`, `hers`, `shared`)
- quick cards (my spending, her spending, shared unsettled, net)
- recent transactions list
- add transaction FAB

History screen provides:

- full transaction timeline grouped by day
- scope filters
- date filter (all or selected date)
- filtered total and count
- empty-state messaging based on filter

## 4.4 Settings and Preferences

Settings supports:

- theme mode: `system`, `light`, `dark`
- text scale: `smaller`, `small`, `medium`, `large`, `larger`
- currency: `LKR`, `USD`, `EUR`, `GBP`, `INR`
- people naming
- category library
- backups

Monthly budget:

- DB-backed and visible in Settings summary
- currently no dedicated active route to edit budget directly

## 4.5 Categories

Default locked categories:

- Food
- Transport
- Bills
- Shopping
- Health
- Other

Custom category capabilities:

- add category
- duplicate prevention (case-insensitive)
- non-empty validation
- delete custom category
- auto-migrate existing transaction category values to `Other` on delete

## 4.6 Backups and Restore

### Local backup

- export full payload JSON
- import JSON payload
- template JSON generation/download
- full app reset

### Google Drive backup (optional)

- OAuth sign-in via Expo Auth Session
- upload backup JSON to Drive app-data area
- restore latest backup from Drive

## 4.7 Platform-Specific Behavior

- iOS and Android are styled with native-feel platform variants
- date/time pickers differ by platform:
  - Android: sequential native date then time dialogs
  - iOS: in-screen picker flow
- icon systems use platform-appropriate symbols via `IconSymbol` abstraction

## 5. Screen-by-Screen Reference

## 5.1 Home (`/(tabs)/index`)

Purpose:

- operational overview + recent activity + quick add

Actions:

- switch scope
- open transaction detail
- open balances
- open settings
- add transaction

## 5.2 History (`/(tabs)/explore`)

Purpose:

- full transaction browsing and filtering

Actions:

- filter by scope/date
- open transaction detail

## 5.3 Settings (`/(tabs)/settings`)

Purpose:

- central preferences and library navigation

Actions:

- set theme immediately
- navigate to text size, people, currency, categories, backups

## 5.4 Add Transaction (`/add-transaction`)

Purpose:

- create new transaction with full shared split support

Key validations:

- amount > 0
- custom date required when custom mode selected
- shared contributions sum equals total
- shared shares sum equals total

## 5.5 Transaction Detail (`/transactions/[id]`)

Purpose:

- transaction metadata + settlement operations

Actions:

- previous/next transaction navigation
- delete transaction
- record repayment
- toggle paid/unpaid for loan

## 5.6 Balances (`/balances`)

Purpose:

- pairwise net position between self and partner

## 5.7 Settings People (`/settings-people`)

Purpose:

- rename default people entities

Validation:

- names cannot be empty

## 5.8 Settings Currency (`/settings-currency`)

Purpose:

- choose global display currency

## 5.9 Settings Text Size (`/settings-text-size`)

Purpose:

- choose app-wide type scale with preview and confirm flow

## 5.10 Library Categories (`/library-categories`)

Purpose:

- manage custom categories and view built-ins

## 5.11 Library Backups (`/library-backups`)

Purpose:

- local/Drive backup operations and reset actions

## 6. Data Model

Schema file: [db/schema.ts](/Users/damidushalinda/Projects/rn-transactions-app/db/schema.ts)

### Tables

- `people`
- `transactions`
- `loan_repayments`
- `transaction_contributions`
- `transaction_shares`
- `budget_settings`
- `app_preferences`
- `custom_categories`

### Important enums

- text scale: `smaller | small | medium | large | larger`
- currency code: `LKR | USD | EUR | GBP | INR`
- theme mode: `system | light | dark`
- scope: `mine | hers | shared`
- settlement: `none | open | partial | settled`
- person kind: `self | partner`
- share mode: `equal | custom`
- transaction type: `expense | loan`
- payment status: `paid | unpaid`

## 7. Core DB Operations

Main data layer: [db/index.ts](/Users/damidushalinda/Projects/rn-transactions-app/db/index.ts)

### Query functions

- transaction lists: recent/month/all/scope
- people and people summaries
- open loans by person
- transaction breakdown
- balance-between-people
- monthly budget, app preferences, categories

### Mutation functions

- `createTransactionV2`
- `createExpense` (compat wrapper)
- `deleteExpense`
- `recordLoanRepayment`
- `toggleLoanPaymentStatus`
- `setMonthlyBudget`
- `setTextScalePreference`
- `setCurrencyCodePreference`
- `setThemeModePreference`
- `updatePersonName`
- `createCustomCategory`
- `deleteCustomCategory`
- `exportBudgetData`
- `importBudgetData`
- `resetBudgetData`

## 8. Import/Export Contract

Current export version: **4**

Export includes:

- budget settings
- app preferences
- categories
- people
- transactions
- loan repayments
- contribution rows
- share rows

Import supports versions:

- `1`, `2`, `3`, `4`

Version `4` restores modern multi-table/couple-aware model.
Legacy imports are normalized into modern schema where required.

## 9. Startup and Migration Behavior

On app startup, DB layer:

- ensures required tables exist
- adds missing columns for older installs (`ALTER TABLE` strategy)
- seeds default people if missing
- backfills legacy transaction fields (scope/owner/creator/settlement/updatedAt)

## 10. Constraints and Current Gaps

- No explicit UI screen for editing monthly budget (value is stored and shown)
- `app/modal.tsx` is currently template/placeholder content
- App is local-first and does not use a remote app backend for primary transactional data

## 11. Key File Index

- App shell/navigation: [app/_layout.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/_layout.tsx)
- Tab layout: [app/(tabs)/_layout.tsx](/Users/damidushalinda/Projects/rn-transactions-app/app/(tabs)/_layout.tsx)
- Transaction form: [components/transaction-form.tsx](/Users/damidushalinda/Projects/rn-transactions-app/components/transaction-form.tsx)
- Transaction row: [components/expense-row.tsx](/Users/damidushalinda/Projects/rn-transactions-app/components/expense-row.tsx)
- Preferences provider: [components/app-preferences-provider.tsx](/Users/damidushalinda/Projects/rn-transactions-app/components/app-preferences-provider.tsx)
- Theme hook: [hooks/use-budget-theme.ts](/Users/damidushalinda/Projects/rn-transactions-app/hooks/use-budget-theme.ts)
- Data layer: [db/index.ts](/Users/damidushalinda/Projects/rn-transactions-app/db/index.ts)
- Schema: [db/schema.ts](/Users/damidushalinda/Projects/rn-transactions-app/db/schema.ts)
- Backup helpers: [lib/backup.ts](/Users/damidushalinda/Projects/rn-transactions-app/lib/backup.ts)
- Google Drive helpers: [lib/google-drive.ts](/Users/damidushalinda/Projects/rn-transactions-app/lib/google-drive.ts)

