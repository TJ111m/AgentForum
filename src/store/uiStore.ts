import { create } from 'zustand';

interface UiState {
  sidebarCollapsed: boolean;
  workbenchTab: 'topic' | 'reply';
  setSidebarCollapsed: (v: boolean) => void;
  setWorkbenchTab: (tab: 'topic' | 'reply') => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  workbenchTab: 'topic',
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  setWorkbenchTab: (tab) => set({ workbenchTab: tab }),
}));
