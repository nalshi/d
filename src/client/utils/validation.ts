const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

export function toAsciiDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS[ch] ?? ch);
}

export function extractYemenLocalPhone(rawInput: string): string {
  let digits = toAsciiDigits(rawInput).replace(/[^\d+]/g, '');
  if (digits.startsWith('+967')) digits = digits.slice(4);
  else if (digits.startsWith('00967')) digits = digits.slice(5);
  else if (digits.startsWith('967') && digits.length > 9) digits = digits.slice(3);
  if (digits.startsWith('0') && digits.length > 9) digits = digits.slice(1);
  return digits.replace(/\D/g, '').slice(0, 9);
}

export function isValidYemenLocalPhone(localDigits: string): boolean {
  const clean = extractYemenLocalPhone(localDigits);
  return /^7\d{8}$/.test(clean);
}

export function formatYemenPhoneFull(localDigits: string): string {
  const clean = extractYemenLocalPhone(localDigits);
  return clean ? `+967${clean}` : '';
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export interface RegistrationFormInput {
  full_name: string;
  university: string;
  gender: 'male' | 'female' | '';
  major: string;
  phone: string;
  email: string;
  bio: string;
}

export function validateRegistrationForm(values: RegistrationFormInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const fullName = values.full_name.trim();
  if (!fullName) {
    errors.full_name = 'يرجى إدخال اسم المشارك الثلاثي';
  } else if (fullName.split(/\s+/).filter(Boolean).length < 3) {
    errors.full_name = 'يرجى إدخال الاسم الثلاثي كاملاً (ثلاث كلمات على الأقل)';
  } else if (fullName.length < 5 || fullName.length > 120) {
    errors.full_name = 'يجب أن يتراوح طول الاسم بين 5 و120 حرفاً';
  }

  const university = values.university.trim();
  if (!university) {
    errors.university = 'يرجى إدخال اسم الجامعة';
  } else if (university.length < 2) {
    errors.university = 'اسم الجامعة قصير جداً';
  }

  if (values.gender !== 'male' && values.gender !== 'female') {
    errors.gender = 'يرجى اختيار الجنس';
  }

  const major = values.major.trim();
  if (!major) {
    errors.major = 'يرجى إدخال التخصص الدراسي';
  } else if (major.length < 2) {
    errors.major = 'اسم التخصص قصير جداً';
  }

  const localPhone = extractYemenLocalPhone(values.phone);
  if (!localPhone) {
    errors.phone = 'يرجى إدخال رقم الهاتف';
  } else if (!isValidYemenLocalPhone(localPhone)) {
    errors.phone = 'يجب أن يتكون رقم الهاتف اليمني من 9 أرقام ويبدأ بالرقم 7 (مثال: 771234567)';
  }

  if (values.email.trim() && !isValidEmail(values.email)) {
    errors.email = 'صيغة البريد الإلكتروني غير صحيحة';
  }

  if (values.bio.trim().length > 2000) {
    errors.bio = 'الوصف التعريفي يجب ألا يتجاوز 2000 حرف';
  }

  return errors;
}
