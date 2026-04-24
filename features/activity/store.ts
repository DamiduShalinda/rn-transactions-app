import { create } from 'zustand';

import type { ExpenseFilterInput } from '@/db';

type ActivityState = {
  filters: ExpenseFilterInput;
  setFilters: (next: Partial<ExpenseFilterInput>) => void;
  resetFilters: () => void;
};

const defaultFilters: ExpenseFilterInput = {
  quick: 'all',
  paymentStatus: 'all',
  type: 'all',
  budgetIds: [],
  categoryIds: [],
  spaceIds: [],
};

export const useActivityFilterStore = create<ActivityState>((set) => ({
  filters: defaultFilters,
  setFilters: (next) => set((state) => ({ filters: { ...state.filters, ...next } })),
  resetFilters: () => set({ filters: defaultFilters }),
}));
