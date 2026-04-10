import { createAction, props } from '@ngrx/store';

export const setSidebarCollapsed = createAction(
  '[Layout] Set Sidebar Collapsed',
  props<{ collapsed: boolean }>()
);

export const toggleSidebar = createAction('[Layout] Toggle Sidebar');

export const setMobileView = createAction(
  '[Layout] Set Mobile View',
  props<{ isMobile: boolean }>()
);

export const setTabletView = createAction(
  '[Layout] Set Tablet View',
  props<{ isTablet: boolean }>()
);

export const setTheme = createAction(
  '[Layout] Set Theme',
  props<{ isDark: boolean }>()
);
