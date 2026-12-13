import { Hono } from 'hono';
import type { AppVariables, Env, FaqRow, TrainingFieldRow } from '../types';
import { getClientIp } from '../auth/session';
import { generateCandidateRequestNumber } from '../services/requestNumber';
import { computeRegistrationStatus, getPlatformSettings, parsePillars } from '../services/settings';
import { broadcastFcmToAdmins } from '../services/fcmPush';
import { broadcastPushNotificationToAdmins } from '../services/webPush';
import {
  normalizeYemenPhone,
  publicRegistrationSchema,
  trackOrderSchema,
} from '../validation/schemas';

export const publicRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

publicRoutes.get('/bootstrap', async (c) => {
  const settings = await getPlatformSettings(c.env.DB);
  const registrationStatus = computeRegistrationStatus(settings);

  const [fieldsRes, faqsRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, slug, name, short_description, icon_name, image_url, is_active, sort_order
       FROM training_fields
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`
    ).all<TrainingFieldRow>(),
    c.env.DB.prepare(
      `SELECT id, question, answer, sort_order
       FROM faqs
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`
    ).all<FaqRow>(),
  ]);

  return c.json({
    branding: {
      site_name_ar: settings.site_name_ar,
      site_name_en: settings.site_name_en,
      tagline: settings.tagline,
      site_description: settings.site_description,
      logo_url: settings.logo_url,
    },
    theme: {
      primary_color: settings.primary_color,
      secondary_color: settings.secondary_color,
      accent_color: settings.accent_color,
    },
    content: {
      hero_title: settings.hero_title,
      hero_subtitle: settings.hero_subtitle,
      about_title: settings.about_title,
      about_description: settings.about_description,
      about_pillars: parsePillars(settings.about_pillars),
      registration_success_title: settings.registration_success_title,
      registration_success_message: settings.registration_success_message,
    },
    contact: {
      contact_email: settings.contact_email,
      contact_phone: settings.contact_phone,
      contact_address: settings.contact_address,
    },
    registration: registrationStatus,
    fields: fieldsRes.results.map((field) => ({
      ...field,
      status: registrationStatus.isOpen ? 'available' : 'closed',
    })),
    faqs: faqsRes.results,
  });
});

publicRoutes.get('/fields', async (c) => {
  const settings = await getPlatformSettings(c.env.DB);
  const registrationStatus = computeRegistrationStatus(settings);

  const { results } = await c.env.DB.prepare(
    `SELECT id, slug, name, short_description, icon_name, image_url, is_active, sort_order
     FROM training_fields
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  ).all<TrainingFieldRow>();

  return c.json({
    registration: registrationStatus,
    fields: results.map((f) => ({
      ...f,
      status: registrationStatus.isOpen ? 'available' : 'closed',
    })),
  });
});

publicRoutes.get('/fields/:idOrSlug', async (c) => {
  const idOrSlug = c.req.param('idOrSlug').trim();
  const isNumeric = /^\d+$/.test(idOrSlug);

  const field = await c.env.DB.prepare(
    `SELECT id, slug, name, short_description, icon_name, image_url, is_active, sort_order
     FROM training_fields
     WHERE ${isNumeric ? 'id = ?' : 'slug = ?'}`
  )
    .bind(isNumeric ? Number(idOrSlug) : idOrSlug)
    .first<TrainingFieldRow>();

  if (!field) {
    return c.json({ error: 'المجال التدريبي غير موجود' }, 404);
  }

  const settings = await getPlatformSettings(c.env.DB);
  const registrationStatus = computeRegistrationStatus(settings);
  const fieldActive = field.is_active === 1;

  return c.json({
    field: {
      ...field,
      status: fieldActive && registrationStatus.isOpen ? 'available' : 'closed',
    },
    fieldActive,
    registration: registrationStatus,
  });
});

publicRoutes.post('/registrations', async (c) => {
  const settings = await getPlatformSettings(c.env.DB);
  const registrationStatus = computeRegistrationStatus(settings);

  if (!registrationStatus.isOpen) {
    return c.json(
      {
        error: registrationStatus.closedMessage,
        code: 'REGISTRATION_CLOSED',
        reason: registrationStatus.reason,
      },
      403
    );
  }

  const clientIp = getClientIp(c);
  // Anti-spam check: cap rapid automated submissions per IP in 15-minute window
  const recentIpRes = await c.env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM registrations
     WHERE ip_address = ? AND created_at >= datetime('now', '-15 minutes')`
  )
    .bind(clientIp)
    .first<{ cnt: number }>();

  if ((recentIpRes?.cnt ?? 0) >= 30) {
    return c.json(
      {
        error: 'تم استلام عدد كبير من الطلبات من نفس الشبكة خلال وقت قصير. يرجى المحاولة لاحقاً.',
        code: 'RATE_LIMITED',
      },
      429
    );
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات المرسلة غير صالحة' }, 400);
  }

  const parsed = publicRegistrationSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return c.json(
      {
        error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من البيانات المدخلة',
        fieldErrors,
      },
      400
    );
  }

  const data = parsed.data;
  const normalizedPhone = normalizeYemenPhone(data.phone);
  if (!normalizedPhone) {
    return c.json(
      {
        error: 'يرجى إدخال رقم هاتف يمني صحيح يبدأ بـ 7 مكون من 9 أرقام',
        fieldErrors: { phone: 'رقم الهاتف غير صحيح' },
      },
      400
    );
  }

  const field = await c.env.DB.prepare(
    'SELECT id, name, is_active FROM training_fields WHERE id = ?'
  )
    .bind(data.training_field_id)
    .first<{ id: number; name: string; is_active: number }>();

  if (!field || field.is_active !== 1) {
    return c.json(
      {
        error: 'المجال التدريبي المختار غير متاح حالياً للتسجيل.',
        code: 'FIELD_UNAVAILABLE',
      },
      403
    );
  }

  // Check duplicate participant / registration policy
  const existingParticipant = await c.env.DB.prepare(
    'SELECT id FROM participants WHERE phone = ?'
  )
    .bind(normalizedPhone)
    .first<{ id: number }>();

  let participantId: number;
  let createdNewParticipant = false;

  if (existingParticipant) {
    if (registrationStatus.duplicatePolicy === 'single_registration') {
      const existingReg = await c.env.DB.prepare(
        'SELECT request_number FROM registrations WHERE participant_id = ? ORDER BY id DESC LIMIT 1'
      )
        .bind(existingParticipant.id)
        .first<{ request_number: string }>();

      if (existingReg) {
        return c.json(
          {
            error: `عذراً، رقم الهاتف مسجل مسبقاً في المنصة برقم طلب (${existingReg.request_number}). لا يسمح بالتسجيل المكرر وفق سياسة المنصة.`,
            code: 'DUPLICATE_REGISTRATION',
            existing_request_number: existingReg.request_number,
          },
          409
        );
      }
    } else {
      const sameFieldReg = await c.env.DB.prepare(
        `SELECT request_number FROM registrations
         WHERE participant_id = ? AND training_field_id = ?`
      )
        .bind(existingParticipant.id, field.id)
        .first<{ request_number: string }>();

      if (sameFieldReg) {
        return c.json(
          {
            error: `رقم الهاتف مسجل مسبقاً في مجال "${field.name}" برقم طلب (${sameFieldReg.request_number}).`,
            code: 'DUPLICATE_FIELD_REGISTRATION',
            existing_request_number: sameFieldReg.request_number,
          },
          409
        );
      }
    }

    participantId = existingParticipant.id;
    await c.env.DB.prepare(
      `UPDATE participants
       SET full_name = ?, university = ?, gender = ?, major = ?, email = ?, bio = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        data.full_name,
        data.university,
        data.gender,
        data.major,
        data.email || null,
        data.bio || null,
        participantId
      )
      .run();
  } else {
    try {
      const pRes = await c.env.DB.prepare(
        `INSERT INTO participants (full_name, university, gender, major, phone, email, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          data.full_name,
          data.university,
          data.gender,
          data.major,
          normalizedPhone,
          data.email || null,
          data.bio || null
        )
        .run();

      participantId = Number(pRes.meta.last_row_id);
      createdNewParticipant = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        return c.json(
          {
            error: 'عذراً، رقم الهاتف مسجل مسبقاً في المنصة.',
            code: 'DUPLICATE_REGISTRATION',
          },
          409
        );
      }
      throw err;
    }
  }

  let registrationId: number | null = null;
  let requestNumber = '';

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = await generateCandidateRequestNumber(c.env.DB, attempt);
    try {
      const regRes = await c.env.DB.prepare(
        `INSERT INTO registrations (request_number, participant_id, training_field_id, status, ip_address)
         VALUES (?, ?, ?, 'pending', ?)`
      )
        .bind(candidate, participantId, field.id, clientIp)
        .run();

      registrationId = Number(regRes.meta.last_row_id);
      requestNumber = candidate;
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE') && msg.includes('request_number')) {
        continue;
      }
      if (createdNewParticipant) {
        await c.env.DB.prepare('DELETE FROM participants WHERE id = ?').bind(participantId).run();
      }
      if (msg.includes('UNIQUE')) {
        return c.json(
          {
            error: 'عذراً، رقم الهاتف مسجل مسبقاً في هذا المجال.',
            code: 'DUPLICATE_REGISTRATION',
          },
          409
        );
      }
      throw err;
    }
  }

  if (!registrationId || !requestNumber) {
    if (createdNewParticipant) {
      await c.env.DB.prepare('DELETE FROM participants WHERE id = ?').bind(participantId).run();
    }
    return c.json({ error: 'تعذر إنشاء رقم طلب فريد، يرجى المحاولة مرة أخرى' }, 500);
  }

  // Create real-time admin notification
  await c.env.DB.prepare(
    `INSERT INTO notifications (registration_id, title, message, participant_name, training_field_name)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(
      registrationId,
      'طلب تسجيل جديد',
      `تقدم ${data.full_name} للتسجيل في مجال ${field.name}`,
      data.full_name,
      field.name
    )
    .run();

  const createdRow = await c.env.DB.prepare(
    'SELECT created_at FROM registrations WHERE id = ?'
  )
    .bind(registrationId)
    .first<{ created_at: string }>();

  const origin = new URL(c.req.url).origin;
  const pushPayload = {
    title: 'طلب تسجيل جديد — المنصة العالمية',
    body: `${data.full_name} — ${field.name} (${requestNumber})`,
    url: `/admin/registrations/${registrationId}`,
    tag: `gp-reg-${registrationId}`,
  };

  const pushPromise = Promise.allSettled([
    broadcastFcmToAdmins(
      c.env.DB,
      c.env,
      { ...pushPayload, registrationId },
      { origin }
    ),
    broadcastPushNotificationToAdmins(c.env.DB, pushPayload),
  ]);

  try {
    c.executionCtx.waitUntil(pushPromise);
  } catch {
    void pushPromise;
  }

  return c.json(
    {
      success: true,
      success_title: settings.registration_success_title,
      success_message: settings.registration_success_message,
      registration: {
        id: registrationId,
        request_number: requestNumber,
        full_name: data.full_name,
        university: data.university,
        gender: data.gender,
        major: data.major,
        phone: normalizedPhone,
        email: data.email || null,
        training_field_id: field.id,
        training_field_name: field.name,
        status: 'pending',
        created_at: createdRow?.created_at ?? new Date().toISOString(),
      },
    },
    201
  );
});

publicRoutes.post('/track', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات المرسلة غير صالحة' }, 400);
  }

  const parsed = trackOrderSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى إدخال رقم الطلب ورقم الهاتف بشكل صحيح' },
      400
    );
  }

  const normalizedPhone = normalizeYemenPhone(parsed.data.phone);
  if (!normalizedPhone) {
    return c.json({ error: 'رقم الهاتف غير صالح' }, 400);
  }

  const record = await c.env.DB.prepare(
    `SELECT
       r.request_number, r.status, r.created_at, r.updated_at,
       p.full_name, p.university, p.major,
       tf.name AS training_field_name
     FROM registrations r
     INNER JOIN participants p ON p.id = r.participant_id
     INNER JOIN training_fields tf ON tf.id = r.training_field_id
     WHERE UPPER(r.request_number) = ? AND p.phone = ?`
  )
    .bind(parsed.data.request_number, normalizedPhone)
    .first<{
      request_number: string;
      status: string;
      created_at: string;
      updated_at: string;
      full_name: string;
      university: string;
      major: string;
      training_field_name: string;
    }>();

  if (!record) {
    return c.json(
      { error: 'لم يتم العثور على طلب مطابق لرقم الطلب ورقم الهاتف المدخلين.' },
      404
    );
  }

  return c.json({ registration: record });
});
