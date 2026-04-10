import { createFeatureSelector, createSelector } from '@ngrx/store';
import { LayoutState } from './layout.reducer';

export const selectLayoutState = createFeatureSelector<LayoutState>('layout');

export const selectSidebarCollapsed = createSelector(
  selectLayoutState,
  state => state.sidebarCollapsed
);

export const selectIsMobile = createSelector(
  selectLayoutState,
  state => state.isMobile
);

export const selectIsTablet = createSelector(
  selectLayoutState,
  state => state.isTablet
);

export const selectIsDarkTheme = createSelector(
  selectLayoutState,
  state => state.isDarkTheme
);

export const selectIsDesktop = createSelector(
  selectIsMobile,
  selectIsTablet,
  (isMobile, isTablet) => !isMobile && !isTablet
);
