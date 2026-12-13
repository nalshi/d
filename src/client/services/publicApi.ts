import type {
  BootstrapData,
  RegistrationControlStatus,
  RegistrationReceipt,
  TrainingField,
} from '../types';
import { apiRequest } from './api';

export interface SubmitRegistrationPayload {
  training_field_id: number;
  full_name: string;
  university: string;
  gender: 'male' | 'female';
  major: string;
  phone: string;
  email?: string;
  bio?: string;
}

export interface SubmitRegistrationResponse {
  success: boolean;
  success_title: string;
  success_message: string;
  registration: RegistrationReceipt;
}

export interface TrackOrderResponse {
  registration: {
    request_number: string;
    status: string;
    created_at: string;
    updated_at: string;
    full_name: string;
    university: string;
    major: string;
    training_field_name: string;
  };
}

export const publicApi = {
  getBootstrap: () => apiRequest<BootstrapData>('/api/public/bootstrap'),

  getFields: () =>
    apiRequest<{ registration: RegistrationControlStatus; fields: TrainingField[] }>(
      '/api/public/fields'
    ),

  getField: (idOrSlug: string | number) =>
    apiRequest<{
      field: TrainingField;
      fieldActive: boolean;
      registration: RegistrationControlStatus;
    }>(`/api/public/fields/${encodeURIComponent(String(idOrSlug))}`),

  submitRegistration: (payload: SubmitRegistrationPayload) =>
    apiRequest<SubmitRegistrationResponse>('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trackOrder: (request_number: string, phone: string) =>
    apiRequest<TrackOrderResponse>('/api/public/track', {
      method: 'POST',
      body: JSON.stringify({ request_number, phone }),
    }),
};
