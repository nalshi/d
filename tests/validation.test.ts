import { describe, expect, it } from 'vitest';
import {
  normalizeYemenPhone,
  publicRegistrationSchema,
} from '../src/worker/validation/schemas';
import {
  extractYemenLocalPhone,
  isValidYemenLocalPhone,
  validateRegistrationForm,
} from '../src/client/utils/validation';

describe('Yemen Phone Normalization & Validation', () => {
  it('normalizes local 9-digit numbers starting with 7', () => {
    expect(normalizeYemenPhone('771234567')).toBe('+967771234567');
    expect(normalizeYemenPhone('+967 771 234 567')).toBe('+967771234567');
    expect(normalizeYemenPhone('00967731234567')).toBe('+967731234567');
    expect(normalizeYemenPhone('0711234567')).toBe('+967711234567');
  });

  it('converts Eastern Arabic numerals before normalizing', () => {
    expect(normalizeYemenPhone('٧٧١٢٣٤٥٦٧')).toBe('+967771234567');
    expect(extractYemenLocalPhone('+967 ٧٧١٢٣٤٥٦٧')).toBe('771234567');
    expect(isValidYemenLocalPhone('٧٧١٢٣٤٥٦٧')).toBe(true);
  });

  it('rejects invalid phone numbers', () => {
    expect(normalizeYemenPhone('12345')).toBeNull();
    expect(normalizeYemenPhone('881234567')).toBeNull();
    expect(normalizeYemenPhone('77123456')).toBeNull();
    expect(normalizeYemenPhone('7712345678')).toBeNull();
  });
});

describe('Registration Schema & Client Validator', () => {
  it('accepts valid full registration with optional email and bio omitted', () => {
    const res = publicRegistrationSchema.safeParse({
      training_field_id: 1,
      full_name: 'أحمد محمد علي',
      university: 'جامعة صنعاء',
      gender: 'male',
      major: 'تقنية المعلومات',
      phone: '+967771234567',
    });
    expect(res.success).toBe(true);
  });

  it('rejects two-word names and invalid emails', () => {
    const backendRes = publicRegistrationSchema.safeParse({
      training_field_id: 1,
      full_name: 'أحمد علي',
      university: 'جامعة عدن',
      gender: 'male',
      major: 'البرمجة',
      phone: '771234567',
      email: 'not-an-email',
    });
    expect(backendRes.success).toBe(false);

    const clientErrors = validateRegistrationForm({
      full_name: 'أحمد علي',
      university: '',
      gender: '',
      major: 'البرمجة',
      phone: '123',
      email: 'bad-email',
      bio: '',
    });
    expect(clientErrors.full_name).toBeDefined();
    expect(clientErrors.university).toBeDefined();
    expect(clientErrors.gender).toBeDefined();
    expect(clientErrors.phone).toBeDefined();
    expect(clientErrors.email).toBeDefined();
  });
});
