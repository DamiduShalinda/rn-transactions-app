# Screen and Bottom Sheet Workflows

Last updated: 2026-04-27

## 1. Navigation map (current app)

- Root stack: `app/_layout.tsx`
- Drawer shell: `app/(drawer)/_layout.tsx`
- Tab shell: `app/(drawer)/(tabs)/_layout.tsx`

Stack routes:
- `(drawer)`
- `settings-currency`
- `settings-text-size`
- `settings-people`
- `library-backups`
- `modal`

Tabs inside drawer:
- `index` (Home)
- `activity`
- `spaces`
- `budgets`
- hidden tab routes used via drawer pushes: `settings`, `categories`

Global sheet mounted once in tabs layout:
- `AddExpenseSheet` (`components/add-expense-sheet.tsx`)

## 2. Screen workflows

## 2.1 Home screen

File: `app/(drawer)/(tabs)/index.tsx`

Entry points:
- App launch default route
- Drawer -> Home

Workflow:
1. Loads today, month, recent expenses, all expenses, and budget allocations via live queries.
2. Calculates:
   - today spent
   - monthly used/remaining for `DEFAULT_BUDGET_ID`
   - top spending categories for today
3. Shows recent transactions list.
4. `+ Add Expense` button calls `useAddExpenseStore.open()`.

Data effects:
- Read-only on this screen.
- Expense creation happens in global `AddExpenseSheet`.

## 2.2 Activity screen

File: `app/(drawer)/(tabs)/activity.tsx`

Entry points:
- Tab bar Activity
- Budget card tap from Budgets (`/activity?budgetId=...`)

Workflow:
1. Loads expenses, allocations, budgets, categories, spaces.
2. If `budgetId` query param exists, pre-applies that budget filter.
3. Applies live filters from `useActivityFilterStore` using `filterExpenses()`.
4. Groups filtered data by date with `groupByDate()`.
5. Search input updates `filters.search` directly.
6. Quick chips (`All/Today/Week/Month`) update quick filter directly.
7. Filter button opens the filter bottom sheet with draft filters.
8. `Apply` commits draft filters; `Reset` resets to defaults.

Data effects:
- No DB writes.
- Writes only to Zustand activity filter state.

## 2.3 Spaces screen

File: `app/(drawer)/(tabs)/spaces.tsx`

Entry points:
- Tab bar Spaces

Workflow:
1. Loads spaces with live query.
2. Fetches async aggregates per space:
   - total spent (`getTotalSpentInSpace`)
   - member counts (`getSpaceMemberCountMap`)
3. Sorts spaces by spent amount (descending).
4. Tapping a space opens detail bottom sheet (`selectedSpaceId`).
5. `+ Create Space` opens `AddSpaceSheet`.

Data effects:
- Space creation happens in `AddSpaceSheet`.

## 2.4 Budgets screen

File: `app/(drawer)/(tabs)/budgets.tsx`

Entry points:
- Tab bar Budgets

Workflow:
1. Loads active budgets + expense allocations.
2. Computes spent/remaining/usage percent for each budget.
3. Displays status pill (`Low usage`, `On track`, `Near limit`, `Over budget`).
4. Budget card tap navigates to Activity filtered by that budget.
5. `+ Add Budget` opens `AddBudgetSheet`.

Data effects:
- Budget creation happens in `AddBudgetSheet`.

## 2.5 Settings screen

File: `app/(drawer)/(tabs)/settings.tsx`

Entry points:
- Drawer -> Settings

Workflow:
1. Renders settings menu list.
2. Pushes to stack routes:
   - Text size
   - Currency
   - People
   - Backups

Data effects:
- No direct writes; delegates to sub-screens.

## 2.6 Categories screen

File: `app/(drawer)/(tabs)/categories.tsx`

Entry points:
- Drawer -> Categories

Workflow:
1. Loads categories and usage map.
2. `Add Category` opens category form sheet in create mode.
3. Edit icon opens same sheet in edit mode.
4. Delete icon prompts confirmation.
5. Submit creates or updates category.

Data effects:
- `createCategory`, `updateCategory`, `deleteCategory`.
- Deleting category remaps existing expenses to `cat_other` in DB first.

## 2.7 Settings Currency screen

File: `app/settings-currency.tsx`

Workflow:
1. Loads current currency from `AppPreferencesProvider`.
2. Selecting option calls `setCurrencyCode()` and haptic feedback.
3. Values are persisted to `app_preferences`.

## 2.8 Settings Text Size screen

File: `app/settings-text-size.tsx`

Workflow:
1. Loads current text scale from preferences.
2. User picks pending value.
3. `Confirm text size` writes via `setTextScale()` and returns back.

## 2.9 Settings People screen

File: `app/settings-people.tsx`

Workflow:
1. Loads home-space members (`Me`, `Partner`) via `householdMembersQuery`.
2. Edits names in text inputs.
3. `Save` updates member names and returns.

Data effects:
- `setCurrentUserName`
- `setPartnerName`

## 2.10 Backups screen

File: `app/library-backups.tsx`

Workflow:
- Informational placeholder screen (no backup/import actions wired yet).

## 2.11 Modal screen

File: `app/modal.tsx`

Workflow:
- Template modal route with link back to home.

## 3. Bottom sheet workflows

## 3.1 Add Expense (global)

File: `components/add-expense-sheet.tsx`
Mounted in: `app/(drawer)/(tabs)/_layout.tsx`

Open triggers:
- Home screen `+ Add Expense` button (`useAddExpenseStore.open()`)

Workflow:
1. On open, form resets with remembered defaults (`lastCategoryId`, `currentBudgetId`).
2. Required input: amount + category.
3. Optional note can be expanded.
4. Optional `More options` section controls:
   - paid/unpaid
   - personal/shared
   - budget allocation
   - date
   - shared space + split strategy
5. Submit builds payload and calls `createExpense()`.
6. Shared expenses generate shares via `buildShares()`.
7. Saves defaults back to store and closes sheet.

DB writes:
- `expenses` row
- optional `expense_allocations`
- optional `expense_shares`

## 3.2 Activity filter sheet

File: `app/(drawer)/(tabs)/activity.tsx` (inline sheet)

Workflow:
1. Opens with cloned draft of current filters.
2. Date quick filters or custom date picker.
3. Category multi-select.
4. Expandable extra filters: budget, payment, type, space.
5. `Apply` commits draft into store.
6. `Reset` resets store to default filters.

Writes:
- Zustand only (`useActivityFilterStore`), no DB writes.

## 3.3 Space detail sheet

File: `app/(drawer)/(tabs)/spaces.tsx` (inline sheet)

Workflow:
- Opens when a space card is pressed.
- Shows selected space type, member count, total spent.
- Closes by dismiss or clearing `selectedSpaceId`.

Writes:
- None.

## 3.4 Add Space sheet + step sheets

File: `components/add-space-sheet.tsx`
Opened from: Spaces screen

Main sheet workflow:
1. Enter name.
2. Select type (`Trip`, `Home`, `Event`, `Personal`).
3. Optional settings:
   - Add members (opens members sub-sheet)
   - Set budget limit (opens budget sub-sheet)
4. `Save` calls `createSpace()`.

Sub-sheet: Members
- Input comma-separated names.
- Saves into form draft only until main `Save`.

Sub-sheet: Budget limit
- Input optional limit.
- Saves into form draft only until main `Save`.

DB writes on save:
- `spaces` insert
- optional `space_members` inserts
- optional auto-created `budgets` row (`<space name> Budget`)

## 3.5 Add Budget sheet + select-space sub-sheet

File: `components/add-budget-sheet.tsx`
Opened from: Budgets screen

Main sheet workflow:
1. Enter budget name.
2. Enter limit.
3. Choose target space via `Belongs to` row.
4. `Create Budget` validates limit and inserts budget.

Sub-sheet workflow:
- `Select Space` list
- Tap to select and return

DB writes:
- `createBudget()` -> inserts active monthly budget row.

## 3.6 Category add/edit sheet

File: `app/(drawer)/(tabs)/categories.tsx` (inline sheet)

Workflow:
1. Enter name.
2. Pick icon.
3. Pick color.
4. Submit:
   - create mode -> `createCategory`
   - edit mode -> `updateCategory`

Related delete flow (outside sheet):
- Confirm dialog -> `deleteCategory`

## 3.7 Reusable category manager sheet (currently unused)

File: `components/category-manager-sheet.tsx`

Status:
- Component exists but is not mounted by any screen route currently.
- Provides create-category-only flow.

## 4. Shared workflow state and infrastructure

## 4.1 Sheet infrastructure

File: `components/bottom-sheet.tsx`

Behavior:
- Wraps `@gorhom/bottom-sheet` modal.
- Controls present/dismiss from `isVisible` prop.
- Supports static snap points or `fitToContent` dynamic sizing.
- Uses themed backdrop and keyboard-safe behavior.

## 4.2 Local workflow stores

- `features/expenses/store.ts`
  - Controls global add-expense sheet visibility and remembers last category/budget.
- `features/activity/store.ts`
  - Stores active Activity filters.
- `features/spaces/store.ts`
  - Stores selected space id for details sheet and budget defaults.

## 4.3 Preference writes

Via `components/app-preferences-provider.tsx`:
- `setTextScalePreference`
- `setCurrencyCodePreference`
- `setThemeModePreference`

All persist to `app_preferences` and update live via `useLiveQuery`.

## 5. Quick end-to-end user journeys

## 5.1 Add an expense from Home

1. Home -> `+ Add Expense`
2. Fill amount/category (optional note + more options)
3. Save
4. Expense appears in Home recent list and Activity list
5. Budget/space totals update automatically from live queries

## 5.2 Create budget then inspect transactions

1. Budgets -> `+ Add Budget`
2. Provide name/limit/space -> create
3. Tap created budget card
4. Lands on Activity with budget filter pre-applied

## 5.3 Create space with members and budget

1. Spaces -> `+ Create Space`
2. Enter name/type
3. Add members sub-sheet
4. Set budget sub-sheet
5. Save
6. New space appears in Spaces list with computed spend/member metrics
