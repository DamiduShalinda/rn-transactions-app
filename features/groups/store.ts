import { create } from 'zustand';

type GroupsState = {
  selectedGroupId: string | null;
  setSelectedGroupId: (groupId: string | null) => void;
};

export const useGroupsStore = create<GroupsState>((set) => ({
  selectedGroupId: null,
  setSelectedGroupId: (groupId) => set({ selectedGroupId: groupId }),
}));
