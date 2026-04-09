# Pocket Budget App Documentation

## Overview

This app is a React Native personal finance tracker built with Expo Router. It stores all primary data locally in SQLite through Drizzle ORM and focuses on fast transaction capture, basic loan tracking, user preferences, and backup/restore flows.

## Feature Summary

### 1. Transaction tracking

- Add transactions from a dedicated full-screen form.
- Record amount, category, date, and payment status.
- Infer transaction type from payment status:
  - `paid` -> `expense`
  - `unpaid` -> `loan`
- Default the transaction title to the chosen category when the title is left empty.

### 2. Home dashboard

- Shows current-month spending total.
- Shows counts for paid and unpaid items.
- Shows unpaid total and pending count.
- Lists the most recent transactions.
- Provides quick entry into settings and add-transaction flow.

### 3. History view

- Displays all transactions grouped by day.
- Supports filtering by a selected calendar date.
- Shows total amount and transaction count for the active filter.
- Navigates into a transaction detail screen.

### 4. Transaction details

- Shows full amount, category, date/time, and transaction metadata.
- Supports next/previous navigation between transactions.
- Allows deleting a transaction.
- Allows toggling loan payment status between `paid` and `unpaid`.

### 5. Category library

- Ships with six locked default categories:
  - `Food`
  - `Transport`
  - `Bills`
  - `Shopping`
  - `Health`
  - `Other`
- Supports creating custom categories.
- Prevents empty and duplicate custom categories.
- When a custom category is deleted, matching transactions are reassigned to `Other`.

### 6. Appearance and preferences

- Theme mode preference:
  - `system`
  - `light`
  - `dark`
- Text-size preference:
  - `smaller`
  - `small`
  - `medium`
  - `large`
  - `larger`
- Currency preference:
  - `LKR`
  - `USD`
  - `EUR`
  - `GBP`
  - `INR`

### 7. Backup and restore

- Export full app data as JSON.
- Import JSON backups back into the local database.
- Download a template JSON file for manual editing or test data.
- Reset all local data from the backups screen.
- Optional Google Drive integration:
  - Sign in with Google
  - Upload backup JSON to the user’s Drive app data folder
  - Restore the latest stored Drive backup

### 8. Budget support

- The database includes monthly budget storage and import/export support.
- The settings screen displays the saved monthly budget when present.
- A reusable budget target sheet component exists.
- There is currently no active route in `app/` that lets users create or edit the monthly budget from the UI.

## Screen Map

### Root navigation

- `app/_layout.tsx`
  - Wraps the app with:
    - React Navigation theme provider
    - app preferences context
    - bottom-sheet provider
    - gesture handler root
- Uses a stack navigator with the tab group as the anchor.

### Tabs

- `app/(tabs)/index.tsx`
  - Home dashboard
- `app/(tabs)/explore.tsx`
  - Transaction history
- `app/(tabs)/settings.tsx`
  - Settings landing page

### Additional routes

- `app/add-transaction.tsx`
  - Transaction creation screen
- `app/transactions/[id].tsx`
  - Transaction detail screen
- `app/settings-currency.tsx`
  - Currency selection
- `app/settings-text-size.tsx`
  - Text size selection
- `app/library-categories.tsx`
  - Category management
- `app/library-backups.tsx`
  - Export/import/reset and Google Drive backup

## Implementation Details

### Routing and navigation

- File-based routing is provided by `expo-router`.
- Tabs are configured in `app/(tabs)/_layout.tsx`.
- Detail and creation flows use stack screens defined in `app/_layout.tsx`.
- Transaction detail uses the dynamic route `transactions/[id]`.

### State model

The app relies on a mixed model:

- Persistent state:
  - SQLite tables via Drizzle
- Derived live UI state:
  - `useLiveQuery` from `drizzle-orm/expo-sqlite`
- Local transient UI state:
  - React `useState`
  - `useMemo`

This keeps persisted data reactive without introducing a separate client-state library.

### Database layer

Database bootstrapping lives in `db/index.ts`.

Key implementation points:

- Opens SQLite using `openDatabaseSync('transactions.db', { enableChangeListener: true })`
- Builds a Drizzle client on top of the Expo SQLite connection
- Ensures schema at runtime with `CREATE TABLE IF NOT EXISTS`
- Performs lightweight column checks and `ALTER TABLE` migrations for older installs

#### Tables

`transactions`

- `id`
- `title`
- `amount_cents`
- `type`
- `payment_status`
- `category`
- `spent_at`

`budget_settings`

- `id`
- `monthly_budget_cents`
- `updated_at`

`app_preferences`

- `id`
- `text_scale`
- `currency_code`
- `theme_mode`
- `updated_at`

`custom_categories`

- `id`
- `name`
- `created_at`

### Queries and mutations

`db/index.ts` contains the app’s core read/write operations:

- queries
  - recent expenses
  - monthly expenses
  - all expenses
  - monthly budget
  - app preferences
  - custom categories
- mutations
  - create transaction
  - delete transaction
  - toggle loan payment status
  - set monthly budget
  - set text scale
  - set currency
  - set theme mode
  - create custom category
  - delete custom category
  - export data
  - import data
  - reset data

### Preferences architecture

`components/app-preferences-provider.tsx` exposes a small context API for:

- `textScale`
- `currencyCode`
- `themeMode`
- setters for each

The provider reads preferences from the database using `useLiveQuery`, so preference changes immediately propagate across the app without additional synchronization logic.

### Theming

Theme tokens and palette definitions live in:

- `constants/budget.ts`
- `constants/theme.ts`

Runtime theme selection flow:

1. Read the persisted theme mode from `app_preferences`.
2. Combine it with the device color scheme when mode is `system`.
3. Build a React Navigation theme in `app/_layout.tsx`.
4. Use `useBudgetTheme()` in screens/components for palette access.

### Typography scaling

- Text-size preference is persisted in `app_preferences`.
- `scaleValue()` in `constants/theme.ts` applies multiplier-based scaling.
- Components such as `components/transaction-form.tsx` and `app/library-categories.tsx` use the stored scale to resize text and input controls.

### Currency formatting

- Currency preference is stored as an enum-like text field in `app_preferences`.
- Currency formatting helpers live in:
  - `lib/budget.ts`
  - `hooks/use-currency-formatter.ts`
- Screens display totals and amounts using the selected currency code.

### Transaction form behavior

`components/transaction-form.tsx` handles:

- decimal amount entry
- category chip selection
- payment status selection
- date presets:
  - today
  - yesterday
  - custom
- platform-specific date/time pickers:
  - Android: native date picker followed by time picker
  - iOS: inline spinner-based flow

Important behavior:

- Only the first eight categories are shown in the form.
- If the selected category is not in that visible subset, the form falls back to the first visible category.

### Home and history calculations

Utility helpers in `lib/budget.ts` support:

- monthly date-range calculation
- grouping transactions by day
- currency parsing and formatting
- budget-relevant transaction filtering

The current Home screen calculates totals directly from the month query results. In the current implementation, the visible month total includes all transactions returned by the month query, including unpaid items.

### Backup format

Exports use versioned JSON payloads.

Current version: `3`

Payload includes:

- export timestamp
- monthly budget
- app preferences
- category list
- transactions

Import handling supports legacy payload versions `1`, `2`, and `3`.

### Local backup flow

`lib/backup.ts` provides utilities to:

- share a JSON file
- pick a JSON file from device storage
- parse imported JSON
- generate a template payload

This is used by `app/library-backups.tsx`.

### Google Drive integration

`app/library-backups.tsx` and `lib/google-drive.ts` implement Google Drive backup.

Implementation notes:

- Uses `expo-auth-session/providers/google` for OAuth
- Reads client IDs from Expo config `extra`
- Requests the Drive `appDataFolder` scope
- Uploads JSON backups to the hidden Drive app-data space
- Downloads the most recent matching backup file for restore

### Haptics and interaction polish

The app uses `expo-haptics` for key actions such as:

- successful save
- selection changes
- reset/backup completion feedback

### Component patterns

Reusable UI pieces include:

- `components/expense-row.tsx`
- `components/transaction-form.tsx`
- `components/bottom-sheet.tsx`
- `components/themed-text.tsx`
- `components/app-preferences-provider.tsx`

These centralize transaction row rendering, theme-aware text, shared modal behavior, and preference access.

## Current Limitations and Gaps

- Monthly budget editing support exists in the data layer and component library, but no active UI route currently saves a budget.
- The transaction form only exposes the first eight categories even if more custom categories exist.
- Google Drive restore selects the first file returned by the Drive query; it does not explicitly sort by `modifiedTime` before choosing a backup.
- The repository `README.md` is still mostly the default Expo starter README, so this document is the primary project-specific reference.

## Key Files

- `app/`
  - route-level UI and navigation
- `components/`
  - reusable UI and shared providers
- `db/schema.ts`
  - table definitions and app data types
- `db/index.ts`
  - database setup, queries, and mutations
- `lib/backup.ts`
  - local import/export helpers
- `lib/google-drive.ts`
  - Drive-specific backup logic
- `lib/budget.ts`
  - date, amount, grouping, and budget helpers
- `constants/`
  - categories, palettes, labels, and scaling factors

