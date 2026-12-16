import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Organization, UserSummary } from '../../types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserSummary | null;
  organization: Organization | null;
  initialized: boolean;
}

const initialState: AuthState = {
  accessToken: localStorage.getItem('clms_access_token'),
  refreshToken: localStorage.getItem('clms_refresh_token'),
  user: null,
  organization: null,
  initialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken: string;
        user: UserSummary;
        organization: Organization;
      }>
    ) {
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      state.organization = action.payload.organization;
      state.initialized = true;
      localStorage.setItem('clms_access_token', action.payload.accessToken);
      localStorage.setItem('clms_refresh_token', action.payload.refreshToken);
    },
    setSessionUser(
      state,
      action: PayloadAction<{ user: UserSummary; organization: Organization }>
    ) {
      state.user = action.payload.user;
      state.organization = action.payload.organization;
      state.initialized = true;
    },
    setOrganization(state, action: PayloadAction<Organization>) {
      state.organization = action.payload;
    },
    markInitialized(state) {
      state.initialized = true;
    },
    clearAuth(state) {
      state.accessToken = null;
      state.refreshToken = null;
      state.user = null;
      state.organization = null;
      state.initialized = true;
      localStorage.removeItem('clms_access_token');
      localStorage.removeItem('clms_refresh_token');
    },
  },
});

export const {
  setCredentials,
  setSessionUser,
  setOrganization,
  markInitialized,
  clearAuth,
} = authSlice.actions;

export default authSlice.reducer;
