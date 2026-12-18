import { create } from "zustand";
export type WorkspaceTab = "overview" | "content" | "artwork" | "preview" | "export";
type UiState = { sidebarOpen: boolean; currentTab: WorkspaceTab; setSidebarOpen(value: boolean): void; setCurrentTab(tab: WorkspaceTab): void };
export const useUi = create<UiState>((set) => ({ sidebarOpen: false, currentTab: "overview", setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }), setCurrentTab: (currentTab) => set({ currentTab }) }));
