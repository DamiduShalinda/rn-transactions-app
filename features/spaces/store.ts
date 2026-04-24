import { create } from 'zustand';

type SpacesState = {
  selectedSpaceId: string | null;
  setSelectedSpaceId: (spaceId: string | null) => void;
};

export const useSpacesStore = create<SpacesState>((set) => ({
  selectedSpaceId: null,
  setSelectedSpaceId: (spaceId) => set({ selectedSpaceId: spaceId }),
}));
