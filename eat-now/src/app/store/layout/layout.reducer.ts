import { createReducer, on } from '@ngrx/store';
import * as LayoutActions from './layout.actions';

export interface LayoutState {
  sidebarCollapsed: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDarkTheme: boolean;
}

export const initialLayoutState: LayoutState = {
  sidebarCollapsed: false,
  isMobile: false,
  isTablet: false,
  isDarkTheme: false
};

export const layoutReducer = createReducer(
  initialLayoutState,

  on(LayoutActions.setSidebarCollapsed, (state, { collapsed }) => ({
    ...state,
    sidebarCollapsed: collapsed
  })),

  on(LayoutActions.toggleSidebar, state => ({
    ...state,
    sidebarCollapsed: !state.sidebarCollapsed
  })),

  on(LayoutActions.setMobileView, (state, { isMobile }) => ({
    ...state,
    isMobile,
    sidebarCollapsed: isMobile ? true : state.sidebarCollapsed
  })),

  on(LayoutActions.setTabletView, (state, { isTablet }) => ({
    ...state,
    isTablet
  })),

  on(LayoutActions.setTheme, (state, { isDark }) => ({
    ...state,
    isDarkTheme: isDark
  }))
);
