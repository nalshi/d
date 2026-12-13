import type {
  ActivityLogItem,
  AdminNotification,
  AdminRegistrationItem,
  AdminUser,
  DashboardData,
  DuplicatePolicy,
  FaqItem,
  PlatformSettingsMap,
  RegistrationControlStatus,
  RegistrationStatus,
  TrainingField,
} from '../types';
import { apiRequest } from './api';

export interface RegistrationsQueryParams {
  search?: string;
  field_id?: string;
  university?: string;
  gender?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
  export?: boolean;
}

export interface RegistrationsResponse {
  registrations: AdminRegistrationItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  universities: string[];
}

export const adminApi = {
  // Auth
  getMe: () =>
    apiRequest<{ authenticated: boolean; admin: AdminUser; csrfToken: string }>('/api/auth/me'),

  login: (identifier: string, password: string) =>
    apiRequest<{ admin: AdminUser; csrfToken: string; expiresAt: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  logout: () => apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ success: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Dashboard
  getDashboard: () => apiRequest<DashboardData>('/api/admin/dashboard'),

  // Registrations
  getRegistrations: (params: RegistrationsQueryParams = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.field_id) qs.set('field_id', params.field_id);
    if (params.university) qs.set('university', params.university);
    if (params.gender) qs.set('gender', params.gender);
    if (params.status) qs.set('status', params.status);
    if (params.date_from) qs.set('date_from', params.date_from);
    if (params.date_to) qs.set('date_to', params.date_to);
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    if (params.sort_dir) qs.set('sort_dir', params.sort_dir);
    if (params.page) qs.set('page', String(params.page));
    if (params.page_size) qs.set('page_size', String(params.page_size));
    if (params.export) qs.set('export', '1');
    const queryStr = qs.toString();
    return apiRequest<RegistrationsResponse>(
      `/api/admin/registrations${queryStr ? `?${queryStr}` : ''}`
    );
  },

  getRegistration: (id: number | string, markRead = false) =>
    apiRequest<{ registration: AdminRegistrationItem }>(
      `/api/admin/registrations/${id}${markRead ? '?mark_read=1' : ''}`
    ),

  updateRegistration: (
    id: number,
    payload: {
      full_name: string;
      university: string;
      gender: 'male' | 'female';
      major: string;
      phone: string;
      email: string;
      bio: string;
      training_field_id: number;
      status: RegistrationStatus;
      admin_notes: string;
    }
  ) =>
    apiRequest<{ registration: AdminRegistrationItem }>(`/api/admin/registrations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteRegistration: (id: number) =>
    apiRequest<{ success: boolean }>(`/api/admin/registrations/${id}`, { method: 'DELETE' }),

  // Training Fields
  getFields: () => apiRequest<{ fields: TrainingField[] }>('/api/admin/fields'),

  createField: (payload: {
    name: string;
    slug?: string;
    short_description: string;
    icon_name: string;
    image_url?: string;
    is_active: boolean;
    sort_order: number;
  }) =>
    apiRequest<{ field: TrainingField }>('/api/admin/fields', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateField: (
    id: number,
    payload: {
      name: string;
      slug?: string;
      short_description: string;
      icon_name: string;
      image_url?: string;
      is_active: boolean;
      sort_order: number;
    }
  ) =>
    apiRequest<{ field: TrainingField }>(`/api/admin/fields/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleField: (id: number) =>
    apiRequest<{ id: number; is_active: number }>(`/api/admin/fields/${id}/toggle`, {
      method: 'PATCH',
    }),

  deleteField: (id: number) =>
    apiRequest<{ success: boolean }>(`/api/admin/fields/${id}`, { method: 'DELETE' }),

  // Registration Control
  getRegistrationControl: () =>
    apiRequest<{ control: RegistrationControlStatus }>('/api/admin/registration-control'),

  updateRegistrationControl: (payload: {
    registration_open: boolean;
    registration_closed_message: string;
    registration_opens_at?: string;
    registration_closes_at?: string;
    duplicate_policy?: DuplicatePolicy;
  }) =>
    apiRequest<{ control: RegistrationControlStatus }>('/api/admin/registration-control', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Notifications
  getNotifications: (params?: { unread_only?: boolean; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.unread_only) qs.set('unread_only', '1');
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiRequest<{
      notifications: AdminNotification[];
      unreadCount: number;
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/api/admin/notifications${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  markNotificationRead: (id: number) =>
    apiRequest<{ success: boolean; unreadCount: number }>(`/api/admin/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ success: boolean; unreadCount: number }>('/api/admin/notifications/read-all', {
      method: 'PATCH',
    }),

  // Activity Logs
  getActivityLogs: (params?: { action_type?: string; search?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params?.action_type) qs.set('action_type', params.action_type);
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    return apiRequest<{
      logs: ActivityLogItem[];
      pagination: { page: number; pageSize: number; total: number; totalPages: number };
    }>(`/api/admin/activity-logs${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  // Settings & FAQs
  getSettings: () =>
    apiRequest<{ settings: PlatformSettingsMap; faqs: FaqItem[] }>('/api/admin/settings'),

  updateSettings: (payload: Partial<PlatformSettingsMap>) =>
    apiRequest<{ settings: PlatformSettingsMap }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createFaq: (payload: {
    question: string;
    answer: string;
    sort_order: number;
    is_active: boolean;
  }) =>
    apiRequest<{ faq: FaqItem }>('/api/admin/faqs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFaq: (
    id: number,
    payload: { question: string; answer: string; sort_order: number; is_active: boolean }
  ) =>
    apiRequest<{ faq: FaqItem }>(`/api/admin/faqs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteFaq: (id: number) =>
    apiRequest<{ success: boolean }>(`/api/admin/faqs/${id}`, { method: 'DELETE' }),

  // Browser / Device Push & Firebase Cloud Messaging (FCM v1)
  getPushStatus: () =>
    apiRequest<{
      vapidPublicKey: string;
      subscribedDevicesCount: number;
      migrationsReady?: {
        webPush: boolean;
        fcm: boolean;
      };
      fcm: {
        enabled: boolean;
        webConfigured: boolean;
        serverConfigured: boolean;
        source: 'env' | 'database' | 'none';
        maskedClientEmail: string;
        subscribedTokensCount: number;
        config: {
          apiKey: string;
          authDomain: string;
          projectId: string;
          messagingSenderId: string;
          appId: string;
          vapidKey: string;
        };
      };
    }>('/api/admin/push/status'),

  saveFirebaseConfig: (payload: {
    apiKey: string;
    authDomain?: string;
    projectId: string;
    messagingSenderId: string;
    appId: string;
    vapidKey: string;
    serviceAccountJson?: string;
    clientEmail?: string;
    privateKey?: string;
  }) =>
    apiRequest<{
      success: boolean;
      fcm: {
        enabled: boolean;
        webConfigured: boolean;
        serverConfigured: boolean;
        source: 'env' | 'database' | 'none';
        maskedClientEmail: string;
        config: {
          apiKey: string;
          authDomain: string;
          projectId: string;
          messagingSenderId: string;
          appId: string;
          vapidKey: string;
        };
      };
    }>('/api/admin/push/firebase-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  clearFirebaseConfig: () =>
    apiRequest<{ success: boolean }>('/api/admin/push/firebase-config', {
      method: 'DELETE',
    }),

  subscribeFcmToken: (payload: {
    token: string;
    deviceLabel?: string;
    platform?: 'web' | 'android' | 'ios';
  }) =>
    apiRequest<{ success: boolean }>('/api/admin/push/fcm/subscribe', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  unsubscribeFcmToken: (token?: string) =>
    apiRequest<{ success: boolean }>('/api/admin/push/fcm/unsubscribe', {
      method: 'POST',
      body: JSON.stringify(token ? { token } : {}),
    }),

  subscribePush: (subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }) =>
    apiRequest<{ success: boolean }>('/api/admin/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),

  unsubscribePush: (endpoint?: string) =>
    apiRequest<{ success: boolean }>('/api/admin/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify(endpoint ? { endpoint } : {}),
    }),

  sendTestPush: () =>
    apiRequest<{
      sent: number;
      failed: number;
      removed: number;
      fcmSent?: number;
      fcmFailed?: number;
      webPushSent?: number;
      webPushFailed?: number;
      errorDetail?: string | null;
    }>('/api/admin/push/test', {
      method: 'POST',
    }),
};
