import { create } from 'zustand';

type BudgetsState = {
  highlightedBudgetId: string | null;
  setHighlightedBudgetId: (budgetId: string | null) => void;
};

export const useBudgetsStore = create<BudgetsState>((set) => ({
  highlightedBudgetId: null,
  setHighlightedBudgetId: (budgetId) => set({ highlightedBudgetId: budgetId }),
}));
