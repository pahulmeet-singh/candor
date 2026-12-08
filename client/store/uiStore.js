import { create } from 'zustand';

// Global UI state that has nothing to do with the server: the mobile sidebar drawer and the post-login target.
export const useUiStore = create((set) => ({
  sidebarOpen: false,
  openSidebar: () => set({ sidebarOpen: true }),
  closeSidebar: () => set({ sidebarOpen: false }),
  // Where to go right after signing in (the page you were headed to, or /admin for admins). The sign-in page's
  // "already signed in" redirect reads it, so it cannot race the login mutation and send everyone to "/".
  afterLogin: null,
  setAfterLogin: (afterLogin) => set({ afterLogin }),
}));
