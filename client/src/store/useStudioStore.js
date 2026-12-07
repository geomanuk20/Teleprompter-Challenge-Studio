import { create } from 'zustand';
import { api } from '../services/api';

export const useStudioStore = create((set, get) => ({
  scripts: [],
  activeScriptId: '',
  loading: true,

  setScripts: (scripts) => set({ scripts }),
  setActiveScriptId: (activeScriptId) => set({ activeScriptId }),

  reorderScripts: (newOrder) => set({ scripts: newOrder }),

  loadScripts: async () => {
    try {
      const scriptList = await api.getScripts();
      const currentActive = get().activeScriptId;
      const nextActive =
        currentActive && scriptList.some((s) => s._id === currentActive)
          ? currentActive
          : scriptList[0]?._id || '';
      set({ scripts: scriptList, activeScriptId: nextActive, loading: false });
    } catch (err) {
      console.error('Failed to load studio data:', err);
      set({ loading: false });
    }
  },
}));
