import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { NotificationItem } from '../../types';

interface NotificationState {
  items: NotificationItem[];
  unreadCount: number;
}

const initialState: NotificationState = {
  items: [],
  unreadCount: 0,
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    setNotifications(
      state,
      action: PayloadAction<{ items: NotificationItem[]; unreadCount: number }>
    ) {
      state.items = action.payload.items;
      state.unreadCount = action.payload.unreadCount;
    },
    markReadLocal(state, action: PayloadAction<string>) {
      const target = state.items.find((n) => n.id === action.payload);
      if (target && !target.isRead) {
        target.isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllReadLocal(state) {
      state.items.forEach((n) => {
        n.isRead = true;
      });
      state.unreadCount = 0;
    },
  },
});

export const { setNotifications, markReadLocal, markAllReadLocal } = notificationSlice.actions;
export default notificationSlice.reducer;
