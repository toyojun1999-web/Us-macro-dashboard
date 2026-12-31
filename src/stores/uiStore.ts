import { create } from 'zustand';

export type PageId =
  | 'overview'
  | 'macro'
  | 'assets'
  | 'equity'
  | 'news'
  | 'quant'
  | 'portfolio';

interface UiState {
  page: PageId;
  setPage: (page: PageId) => void;
}

export const useUiStore = create<UiState>((set) => ({
  page: 'overview',
  setPage: (page) => set({ page }),
}));
