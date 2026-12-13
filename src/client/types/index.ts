export type Gender = 'male' | 'female';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'waitlisted';
export type DuplicatePolicy = 'single_registration' | 'one_per_field';

export interface BrandingConfig {
  site_name_ar: string;
  site_name_en: string;
  tagline: string;
  site_description: string;
  logo_url: string;
}

export interface ThemeConfig {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
}

export interface PillarItem {
  title: string;
  description: string;
}

export interface ContentConfig {
  hero_title: string;
  hero_subtitle: string;
  about_title: string;
  about_description: string;
  about_pillars: PillarItem[];
  registration_success_title: string;
  registration_success_message: string;
}

export interface ContactConfig {
  contact_email: string;
  contact_phone: string;
  contact_address: string;
}

export interface RegistrationControlStatus {
  isOpen: boolean;
  manualOpen: boolean;
  reason: 'open' | 'manual_closed' | 'before_start' | 'after_end';
  closedMessage: string;
  opensAt: string;
  closesAt: string;
  duplicatePolicy: DuplicatePolicy;
}

export interface TrainingField {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  icon_name: string;
  image_url: string | null;
  is_active: number;
  sort_order: number;
  status?: 'available' | 'closed';
  registrations_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
  is_active?: number;
}

export interface BootstrapData {
  branding: BrandingConfig;
  theme: ThemeConfig;
  content: ContentConfig;
  contact: ContactConfig;
  registration: RegistrationControlStatus;
  fields: TrainingField[];
  faqs: FaqItem[];
}

export interface RegistrationReceipt {
  id: number;
  request_number: string;
  full_name: string;
  university: string;
  gender: Gender;
  major: string;
  phone: string;
  email: string | null;
  training_field_id: number;
  training_field_name: string;
  status: RegistrationStatus;
  created_at: string;
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'editor';
}

export interface AdminRegistrationItem {
  id: number;
  request_number: string;
  status: RegistrationStatus;
  admin_notes: string | null;
  ip_address?: string | null;
  created_at: string;
  updated_at: string;
  participant_id: number;
  training_field_id: number;
  full_name: string;
  university: string;
  gender: Gender;
  major: string;
  phone: string;
  email: string | null;
  bio: string | null;
  training_field_name: string;
  training_field_description?: string;
}

export interface DashboardData {
  stats: {
    totalRegistrations: number;
    todayRegistrations: number;
    weekRegistrations: number;
    pendingRegistrations: number;
    approvedRegistrations: number;
    totalFields: number;
    activeFields: number;
    unreadNotifications: number;
  };
  registrationControl: RegistrationControlStatus;
  charts: {
    registrationsByDay: Array<{ date: string; count: number }>;
    registrationsByField: Array<{ id: number; name: string; is_active: number; count: number }>;
    registrationsByGender: { male: number; female: number };
    topFields: Array<{ id: number; name: string; count: number; percentage: number }>;
  };
  recentRegistrations: Array<{
    id: number;
    request_number: string;
    status: RegistrationStatus;
    created_at: string;
    full_name: string;
    university: string;
    gender: Gender;
    phone: string;
    training_field_id: number;
    training_field_name: string;
  }>;
}

export interface AdminNotification {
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

export interface ActivityLogItem {
  id: number;
  admin_id: number | null;
  admin_name: string;
  action_type: string;
  entity_type: string;
  entity_id: number | null;
  description: string;
  ip_address: string | null;
  created_at: string;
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
