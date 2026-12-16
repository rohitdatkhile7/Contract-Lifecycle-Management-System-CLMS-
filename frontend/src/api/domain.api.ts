import { axiosClient } from './axiosClient';
import {
  AuditLogEntry,
  Contract,
  ContractCustomField,
  ContractDocument,
  ContractStatus,
  ContractType,
  Counterparty,
  DashboardOverview,
  Department,
  NotificationItem,
  Organization,
  PaginationMeta,
  Permission,
  Role,
  UserSummary,
} from '../types';

export const dashboardApi = {
  getOverview: async (): Promise<DashboardOverview> => {
    const res = await axiosClient.get('/dashboard/overview');
    return res.data.data;
  },
};

export const contractsApi = {
  list: async (params: Record<string, any>): Promise<{ data: Contract[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get('/contracts', { params });
    return { data: res.data.data, meta: res.data.meta };
  },
  getById: async (id: string): Promise<Contract> => {
    const res = await axiosClient.get(`/contracts/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<Contract> => {
    const res = await axiosClient.post('/contracts', payload);
    return res.data.data;
  },
  update: async (id: string, payload: Record<string, any>): Promise<Contract> => {
    const res = await axiosClient.patch(`/contracts/${id}`, payload);
    return res.data.data;
  },
  transitionStatus: async (id: string, status: ContractStatus, reason?: string): Promise<Contract> => {
    const res = await axiosClient.patch(`/contracts/${id}/status`, { status, reason });
    return res.data.data;
  },
  archive: async (id: string, reason?: string): Promise<Contract> => {
    const res = await axiosClient.post(`/contracts/${id}/archive`, { reason });
    return res.data.data;
  },
  remove: async (id: string): Promise<void> => {
    await axiosClient.delete(`/contracts/${id}`);
  },
  activity: async (id: string): Promise<AuditLogEntry[]> => {
    const res = await axiosClient.get(`/contracts/${id}/activity`);
    return res.data.data;
  },
  listTypes: async (includeInactive = false): Promise<ContractType[]> => {
    const res = await axiosClient.get('/contract-types', { params: { includeInactive } });
    return res.data.data;
  },
  createType: async (payload: { name: string; code: string; description?: string }): Promise<ContractType> => {
    const res = await axiosClient.post('/contract-types', payload);
    return res.data.data;
  },
  listCustomFields: async (includeInactive = false): Promise<ContractCustomField[]> => {
    const res = await axiosClient.get('/contract-custom-fields', { params: { includeInactive } });
    return res.data.data;
  },
  createCustomField: async (payload: Partial<ContractCustomField>): Promise<ContractCustomField> => {
    const res = await axiosClient.post('/contract-custom-fields', payload);
    return res.data.data;
  },
};

export const documentsApi = {
  upload: async (
    contractId: string,
    formData: FormData,
    onUploadProgress?: (pct: number) => void
  ): Promise<ContractDocument> => {
    const res = await axiosClient.post(`/contracts/${contractId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onUploadProgress && evt.total) {
          onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return res.data.data;
  },
  replace: async (
    documentId: string,
    formData: FormData,
    onUploadProgress?: (pct: number) => void
  ): Promise<ContractDocument> => {
    const res = await axiosClient.post(`/documents/${documentId}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onUploadProgress && evt.total) {
          onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return res.data.data;
  },
  downloadBlob: async (documentId: string, versionId?: string): Promise<Blob> => {
    const res = await axiosClient.get(`/documents/${documentId}/download`, {
      params: versionId ? { versionId } : undefined,
      responseType: 'blob',
    });
    return res.data;
  },
  remove: async (documentId: string): Promise<void> => {
    await axiosClient.delete(`/documents/${documentId}`);
  },
};

export const counterpartiesApi = {
  list: async (params: Record<string, any>): Promise<{ data: Counterparty[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get('/counterparties', { params });
    return { data: res.data.data, meta: res.data.meta };
  },
  getById: async (id: string): Promise<Counterparty> => {
    const res = await axiosClient.get(`/counterparties/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<Counterparty> => {
    const res = await axiosClient.post('/counterparties', payload);
    return res.data.data;
  },
  update: async (id: string, payload: Record<string, any>): Promise<Counterparty> => {
    const res = await axiosClient.patch(`/counterparties/${id}`, payload);
    return res.data.data;
  },
  remove: async (id: string): Promise<void> => {
    await axiosClient.delete(`/counterparties/${id}`);
  },
};

export const departmentsApi = {
  list: async (includeInactive = false): Promise<Department[]> => {
    const res = await axiosClient.get('/departments', { params: { includeInactive } });
    return res.data.data;
  },
  create: async (payload: { name: string; code: string; description?: string }): Promise<Department> => {
    const res = await axiosClient.post('/departments', payload);
    return res.data.data;
  },
  update: async (id: string, payload: Record<string, any>): Promise<Department> => {
    const res = await axiosClient.patch(`/departments/${id}`, payload);
    return res.data.data;
  },
  deactivate: async (id: string): Promise<void> => {
    await axiosClient.delete(`/departments/${id}`);
  },
};

export const usersApi = {
  list: async (params: Record<string, any>): Promise<{ data: UserSummary[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get('/users', { params });
    return { data: res.data.data, meta: res.data.meta };
  },
  create: async (payload: Record<string, any>): Promise<UserSummary> => {
    const res = await axiosClient.post('/users', payload);
    return res.data.data;
  },
  update: async (id: string, payload: Record<string, any>): Promise<UserSummary> => {
    const res = await axiosClient.patch(`/users/${id}`, payload);
    return res.data.data;
  },
  updateStatus: async (id: string, isActive: boolean): Promise<UserSummary> => {
    const res = await axiosClient.patch(`/users/${id}/status`, { isActive });
    return res.data.data;
  },
  activity: async (id: string): Promise<{ data: AuditLogEntry[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get(`/users/${id}/activity`);
    return { data: res.data.data, meta: res.data.meta };
  },
  updateOwnProfile: async (payload: Record<string, any>): Promise<UserSummary> => {
    const res = await axiosClient.patch('/users/me/profile', payload);
    return res.data.data;
  },
  changeOwnPassword: async (payload: { currentPassword: string; newPassword: string }) => {
    const res = await axiosClient.patch('/users/me/password', payload);
    return res.data;
  },
};

export const rolesApi = {
  listPermissions: async (): Promise<Permission[]> => {
    const res = await axiosClient.get('/roles/permissions');
    return res.data.data;
  },
  listRoles: async (): Promise<Role[]> => {
    const res = await axiosClient.get('/roles');
    return res.data.data;
  },
  createRole: async (payload: { name: string; description?: string; permissionIds: string[] }): Promise<Role> => {
    const res = await axiosClient.post('/roles', payload);
    return res.data.data;
  },
  updateRole: async (id: string, payload: { name?: string; description?: string; permissionIds?: string[] }): Promise<Role> => {
    const res = await axiosClient.patch(`/roles/${id}`, payload);
    return res.data.data;
  },
  deleteRole: async (id: string): Promise<void> => {
    await axiosClient.delete(`/roles/${id}`);
  },
};

export const organizationsApi = {
  getCurrent: async (): Promise<Organization> => {
    const res = await axiosClient.get('/organizations/current');
    return res.data.data;
  },
  updateCurrent: async (payload: Record<string, any>): Promise<Organization> => {
    const res = await axiosClient.patch('/organizations/current', payload);
    return res.data.data;
  },
  updateSettings: async (payload: Record<string, any>) => {
    const res = await axiosClient.patch('/organizations/current/settings', payload);
    return res.data.data;
  },
};

export const notificationsApi = {
  list: async (params?: { page?: number; limit?: number; unreadOnly?: boolean }): Promise<{
    data: NotificationItem[];
    unreadCount: number;
    meta: PaginationMeta;
  }> => {
    const res = await axiosClient.get('/notifications', { params });
    return { data: res.data.data, unreadCount: res.data.unreadCount, meta: res.data.meta };
  },
  markAsRead: async (id: string) => {
    await axiosClient.patch(`/notifications/${id}/read`);
  },
  markAllAsRead: async () => {
    await axiosClient.patch('/notifications/read-all');
  },
  getPreferences: async () => {
    const res = await axiosClient.get('/notifications/preferences');
    return res.data.data;
  },
  updatePreferences: async (payload: Record<string, boolean>) => {
    const res = await axiosClient.patch('/notifications/preferences', payload);
    return res.data.data;
  },
  runExpirationCheck: async () => {
    const res = await axiosClient.post('/notifications/run-expiration-check');
    return res.data.data;
  },
};

export const auditApi = {
  list: async (params: Record<string, any>): Promise<{ data: AuditLogEntry[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get('/audit-logs', { params });
    return { data: res.data.data, meta: res.data.meta };
  },
};
