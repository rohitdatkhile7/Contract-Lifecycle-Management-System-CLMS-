import { axiosClient } from './axiosClient';

export const authApi = {
  login: async (payload: { email: string; password: string; organizationSlug?: string }) => {
    const res = await axiosClient.post('/auth/login', payload);
    return res.data.data;
  },
  registerOrganization: async (payload: {
    organizationName: string;
    industry?: string;
    defaultCurrency: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => {
    const res = await axiosClient.post('/auth/register-organization', payload);
    return res.data.data;
  },
  forgotPassword: async (payload: { email: string }) => {
    const res = await axiosClient.post('/auth/forgot-password', payload);
    return res.data.data;
  },
  resetPassword: async (payload: { token: string; newPassword: string }) => {
    const res = await axiosClient.post('/auth/reset-password', payload);
    return res.data;
  },
  logout: async () => {
    await axiosClient.post('/auth/logout');
  },
  me: async () => {
    const res = await axiosClient.get('/auth/me');
    return res.data.data;
  },
};
