export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SESSION_SECRET?: string;
  APP_ENV?: string;
  FIREBASE_API_KEY?: string;
  FIREBASE_AUTH_DOMAIN?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_MESSAGING_SENDER_ID?: string;
  FIREBASE_APP_ID?: string;
  FIREBASE_VAPID_KEY?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  FIREBASE_SERVICE_ACCOUNT_JSON?: string;
}

export type AdminRole = 'super_admin' | 'admin' | 'editor';
export type Gender = 'male' | 'female';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'waitlisted';
export type DuplicatePolicy = 'single_registration' | 'one_per_field';

export interface AdminRow {
  id: number;
  username: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: AdminRole;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthenticatedAdmin {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: AdminRole;
}

export interface AdminSessionRow {
  id: string;
  admin_id: number;
  token_hash: string;
  csrf_token: string;
  ip_address: string | null;
  user_agent: string | null;
  expires_at: string;
  created_at: string;
}

export interface TrainingFieldRow {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  icon_name: string;
  image_url: string | null;
  is_active: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ParticipantRow {
  id: number;
  full_name: string;
  university: string;
  gender: Gender;
  major: string;
  phone: string;
  email: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegistrationRow {
  id: number;
  request_number: string;
  participant_id: number;
  training_field_id: number;
  status: RegistrationStatus;
  admin_notes: string | null;
  ip_address: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationRow {
  id: number;
  registration_id: number;
  title: string;
  message: string;
  participant_name: string;
  training_field_name: string;
  is_read: number;
  read_at: string | null;
  created_at: string;
}

export interface ActivityLogRow {
  id: number;
  admin_id: number | null;
  admin_name: string;
  action_type: string;
  entity_type: string;
  entity_id: number | null;
  description: string;
  metadata_json: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface FaqRow {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface PillarItem {
  title: string;
  description: string;
}

export interface PlatformSettingsMap {
  site_name_ar: string;
  site_name_en: string;
  tagline: string;
  site_description: string;
  logo_url: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  hero_title: string;
  hero_subtitle: string;
  about_title: string;
  about_description: string;
  about_pillars: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  registration_open: string;
  registration_closed_message: string;
  registration_opens_at: string;
  registration_closes_at: string;
  duplicate_policy: DuplicatePolicy;
  registration_success_title: string;
  registration_success_message: string;
}

export interface EffectiveRegistrationStatus {
  isOpen: boolean;
  manualOpen: boolean;
  reason: 'open' | 'manual_closed' | 'before_start' | 'after_end';
  closedMessage: string;
  opensAt: string;
  closesAt: string;
  duplicatePolicy: DuplicatePolicy;
}

export type AppVariables = {
  admin: AuthenticatedAdmin | null;
  session: AdminSessionRow | null;
};
