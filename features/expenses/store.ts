import { create } from 'zustand';

type AddExpenseState = {
  isOpen: boolean;
  lastCategoryId: string | null;
  currentBudgetId: string | null;
  open: () => void;
  close: () => void;
  rememberDefaults: (input: { categoryId?: string | null; budgetId?: string | null }) => void;
};

export const useAddExpenseStore = create<AddExpenseState>((set) => ({
  isOpen: false,
  lastCategoryId: null,
  currentBudgetId: null,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  rememberDefaults: ({ categoryId, budgetId }) =>
    set((state) => ({
      lastCategoryId: categoryId ?? state.lastCategoryId,
      currentBudgetId: budgetId ?? state.currentBudgetId,
    })),
}));
