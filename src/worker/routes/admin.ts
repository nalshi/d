import { Hono } from 'hono';
import type {
  ActivityLogRow,
  AppVariables,
  Env,
  FaqRow,
  NotificationRow,
  TrainingFieldRow,
} from '../types';
import { requireAdmin, requireCsrf } from '../auth/middleware';
import { getClientIp } from '../auth/session';
import { recordActivity } from '../services/activityLog';
import { z } from 'zod';
import {
  computeRegistrationStatus,
  DEFAULT_SETTINGS,
  getPlatformSettings,
  SETTING_GROUPS,
} from '../services/settings';
import {
  broadcastFcmToAdmins,
  clearFcmConfigInDb,
  getFcmConfig,
  parseServiceAccountJson,
  saveFcmConfigToDb,
} from '../services/fcmPush';
import {
  getOrCreateVapidKeys,
  sendPushNotificationToSubscription,
  type PushSubscriptionRecord,
} from '../services/webPush';
import {
  adminRegistrationUpdateSchema,
  faqSchema,
  isSafeUrlOrEmpty,
  normalizeYemenPhone,
  registrationControlSchema,
  sanitizeCleanText,
  trainingFieldSchema,
} from '../validation/schemas';

export const adminRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

adminRoutes.use('*', requireAdmin);
adminRoutes.use('*', requireCsrf);

function makeSlug(name: string, providedSlug?: string): string {
  const base = (providedSlug || name)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  const asciiOnly = base.replace(/[^\x00-\x7F]/g, '').replace(/^-+|-+$/g, '');
  if (asciiOnly.length >= 2) {
    return asciiOnly;
  }
  return `field-${Date.now().toString(36)}`;
}

// ---------------------------------------------------------------------------
// 1. Dashboard Overview & Real-Time Analytics
// ---------------------------------------------------------------------------
adminRoutes.get('/dashboard', async (c) => {
  const settings = await getPlatformSettings(c.env.DB);
  const registrationControl = computeRegistrationStatus(settings);

  const [
    totalsRow,
    fieldsStatsRow,
    unreadRow,
    dailyRows,
    byFieldRows,
    byGenderRows,
    recentRows,
  ] = await Promise.all([
    c.env.DB.prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) AS today,
         SUM(CASE WHEN created_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS this_week,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved
       FROM registrations`
    ).first<{
      total: number;
      today: number | null;
      this_week: number | null;
      pending: number | null;
      approved: number | null;
    }>(),
    c.env.DB.prepare(
      `SELECT
         COUNT(*) AS total_fields,
         SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_fields
       FROM training_fields`
    ).first<{ total_fields: number; active_fields: number | null }>(),
    c.env.DB.prepare(
      'SELECT COUNT(*) AS unread FROM notifications WHERE is_read = 0'
    ).first<{ unread: number }>(),
    c.env.DB.prepare(
      `SELECT date(created_at) AS day, COUNT(*) AS count
       FROM registrations
       WHERE created_at >= date('now', '-13 days')
       GROUP BY date(created_at)
       ORDER BY day ASC`
    ).all<{ day: string; count: number }>(),
    c.env.DB.prepare(
      `SELECT
         tf.id, tf.name, tf.is_active,
         COUNT(r.id) AS count
       FROM training_fields tf
       LEFT JOIN registrations r ON r.training_field_id = tf.id
       GROUP BY tf.id
       ORDER BY count DESC, tf.sort_order ASC`
    ).all<{ id: number; name: string; is_active: number; count: number }>(),
    c.env.DB.prepare(
      `SELECT p.gender, COUNT(r.id) AS count
       FROM registrations r
       INNER JOIN participants p ON p.id = r.participant_id
       GROUP BY p.gender`
    ).all<{ gender: 'male' | 'female'; count: number }>(),
    c.env.DB.prepare(
      `SELECT
         r.id, r.request_number, r.status, r.created_at,
         p.full_name, p.university, p.gender, p.phone,
         tf.id AS training_field_id, tf.name AS training_field_name
       FROM registrations r
       INNER JOIN participants p ON p.id = r.participant_id
       INNER JOIN training_fields tf ON tf.id = r.training_field_id
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 6`
    ).all(),
  ]);

  // Build continuous 14-day timeline
  const dayCountMap = new Map<string, number>();
  for (const row of dailyRows.results) {
    dayCountMap.set(row.day, row.count);
  }

  const registrationsByDay: Array<{ date: string; count: number }> = [];
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    registrationsByDay.push({
      date: key,
      count: dayCountMap.get(key) ?? 0,
    });
  }

  const totalRegistrations = totalsRow?.total ?? 0;
  const genderMap = { male: 0, female: 0 };
  for (const g of byGenderRows.results) {
    if (g.gender === 'male' || g.gender === 'female') {
      genderMap[g.gender] = g.count;
    }
  }

  const topFields = byFieldRows.results.slice(0, 5).map((item) => ({
    ...item,
    percentage: totalRegistrations > 0 ? Math.round((item.count / totalRegistrations) * 100) : 0,
  }));

  return c.json({
    stats: {
      totalRegistrations,
      todayRegistrations: totalsRow?.today ?? 0,
      weekRegistrations: totalsRow?.this_week ?? 0,
      pendingRegistrations: totalsRow?.pending ?? 0,
      approvedRegistrations: totalsRow?.approved ?? 0,
      totalFields: fieldsStatsRow?.total_fields ?? 0,
      activeFields: fieldsStatsRow?.active_fields ?? 0,
      unreadNotifications: unreadRow?.unread ?? 0,
    },
    registrationControl,
    charts: {
      registrationsByDay,
      registrationsByField: byFieldRows.results,
      registrationsByGender: genderMap,
      topFields,
    },
    recentRegistrations: recentRows.results,
  });
});

// ---------------------------------------------------------------------------
// 2. Registrations & Participants Management
// ---------------------------------------------------------------------------
adminRoutes.get('/registrations', async (c) => {
  const search = (c.req.query('search') || '').trim();
  const fieldId = c.req.query('field_id') || '';
  const university = (c.req.query('university') || '').trim();
  const gender = c.req.query('gender') || '';
  const status = c.req.query('status') || '';
  const dateFrom = (c.req.query('date_from') || '').trim();
  const dateTo = (c.req.query('date_to') || '').trim();
  const sortByParam = c.req.query('sort_by') || 'created_at';
  const sortDirParam = c.req.query('sort_dir') === 'asc' ? 'ASC' : 'DESC';
  const isExport = c.req.query('export') === '1';

  const page = Math.max(1, Number(c.req.query('page') || 1) || 1);
  const pageSize = isExport
    ? 5000
    : Math.min(100, Math.max(5, Number(c.req.query('page_size') || 15) || 15));

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search) {
    const like = `%${search}%`;
    conditions.push(
      `(r.request_number LIKE ? OR p.full_name LIKE ? OR p.phone LIKE ? OR p.email LIKE ? OR p.university LIKE ? OR p.major LIKE ? OR tf.name LIKE ?)`
    );
    params.push(like, like, like, like, like, like, like);
  }

  if (fieldId && /^\d+$/.test(fieldId)) {
    conditions.push('r.training_field_id = ?');
    params.push(Number(fieldId));
  }

  if (university) {
    conditions.push('p.university = ?');
    params.push(university);
  }

  if (gender === 'male' || gender === 'female') {
    conditions.push('p.gender = ?');
    params.push(gender);
  }

  if (['pending', 'approved', 'rejected', 'waitlisted'].includes(status)) {
    conditions.push('r.status = ?');
    params.push(status);
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    conditions.push('date(r.created_at) >= date(?)');
    params.push(dateFrom);
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    conditions.push('date(r.created_at) <= date(?)');
    params.push(dateTo);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sortColumns: Record<string, string> = {
    created_at: 'r.created_at',
    request_number: 'r.request_number',
    full_name: 'p.full_name',
    university: 'p.university',
    field_name: 'tf.name',
    status: 'r.status',
  };
  const orderCol = sortColumns[sortByParam] || 'r.created_at';

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM registrations r
    INNER JOIN participants p ON p.id = r.participant_id
    INNER JOIN training_fields tf ON tf.id = r.training_field_id
    ${whereClause}
  `;
  const countRow = await c.env.DB.prepare(countQuery).bind(...params).first<{ total: number }>();
  const total = countRow?.total ?? 0;

  const offset = isExport ? 0 : (page - 1) * pageSize;

  const listQuery = `
    SELECT
      r.id, r.request_number, r.status, r.admin_notes, r.created_at, r.updated_at,
      r.participant_id, r.training_field_id,
      p.full_name, p.university, p.gender, p.major, p.phone, p.email, p.bio,
      tf.name AS training_field_name, tf.slug AS training_field_slug
    FROM registrations r
    INNER JOIN participants p ON p.id = r.participant_id
    INNER JOIN training_fields tf ON tf.id = r.training_field_id
    ${whereClause}
    ORDER BY ${orderCol} ${sortDirParam}, r.id DESC
    LIMIT ? OFFSET ?
  `;

  const [listRes, universitiesRes] = await Promise.all([
    c.env.DB.prepare(listQuery).bind(...params, pageSize, offset).all(),
    c.env.DB.prepare(
      'SELECT DISTINCT university FROM participants ORDER BY university ASC'
    ).all<{ university: string }>(),
  ]);

  return c.json({
    registrations: listRes.results,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    universities: universitiesRes.results.map((u) => u.university),
  });
});

adminRoutes.get('/registrations/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف التسجيل غير صالح' }, 400);
  }

  const record = await c.env.DB.prepare(
    `SELECT
       r.id, r.request_number, r.status, r.admin_notes, r.ip_address, r.created_at, r.updated_at,
       r.participant_id, r.training_field_id,
       p.full_name, p.university, p.gender, p.major, p.phone, p.email, p.bio,
       tf.name AS training_field_name, tf.short_description AS training_field_description
     FROM registrations r
     INNER JOIN participants p ON p.id = r.participant_id
     INNER JOIN training_fields tf ON tf.id = r.training_field_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first();

  if (!record) {
    return c.json({ error: 'طلب التسجيل غير موجود' }, 404);
  }

  if (c.req.query('mark_read') === '1') {
    await c.env.DB.prepare(
      "UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE registration_id = ? AND is_read = 0"
    )
      .bind(id)
      .run();
  }

  return c.json({ registration: record });
});

adminRoutes.put('/registrations/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف التسجيل غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT r.id, r.request_number, r.participant_id, r.training_field_id, p.phone, p.full_name
     FROM registrations r
     INNER JOIN participants p ON p.id = r.participant_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first<{
      id: number;
      request_number: string;
      participant_id: number;
      training_field_id: number;
      phone: string;
      full_name: string;
    }>();

  if (!existing) {
    return c.json({ error: 'طلب التسجيل غير موجود' }, 404);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = adminRegistrationUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من البيانات المدخلة' },
      400
    );
  }

  const data = parsed.data;
  const normalizedPhone = normalizeYemenPhone(data.phone);
  if (!normalizedPhone) {
    return c.json({ error: 'رقم الهاتف غير صالح' }, 400);
  }

  const fieldRow = await c.env.DB.prepare('SELECT id, name FROM training_fields WHERE id = ?')
    .bind(data.training_field_id)
    .first<{ id: number; name: string }>();

  if (!fieldRow) {
    return c.json({ error: 'المجال التدريبي المحدد غير موجود' }, 400);
  }

  // Ensure phone doesn't collide with a different participant
  if (normalizedPhone !== existing.phone) {
    const phoneConflict = await c.env.DB.prepare(
      'SELECT id FROM participants WHERE phone = ? AND id != ?'
    )
      .bind(normalizedPhone, existing.participant_id)
      .first<{ id: number }>();

    if (phoneConflict) {
      return c.json({ error: 'رقم الهاتف مستخدم بالفعل لمشارك آخر' }, 409);
    }
  }

  // Ensure participant doesn't already have another registration in the target field
  if (data.training_field_id !== existing.training_field_id) {
    const fieldConflict = await c.env.DB.prepare(
      'SELECT id FROM registrations WHERE participant_id = ? AND training_field_id = ? AND id != ?'
    )
      .bind(existing.participant_id, data.training_field_id, id)
      .first<{ id: number }>();

    if (fieldConflict) {
      return c.json({ error: 'المشارك مسجل مسبقاً في هذا المجال التدريبي' }, 409);
    }
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE participants
       SET full_name = ?, university = ?, gender = ?, major = ?, phone = ?, email = ?, bio = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      data.full_name,
      data.university,
      data.gender,
      data.major,
      normalizedPhone,
      data.email || null,
      data.bio || null,
      existing.participant_id
    ),
    c.env.DB.prepare(
      `UPDATE registrations
       SET training_field_id = ?, status = ?, admin_notes = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).bind(data.training_field_id, data.status, data.admin_notes || null, id),
  ]);

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'registration_updated',
    entityType: 'registration',
    entityId: id,
    description: `تعديل بيانات طلب المشارك ${data.full_name} (${existing.request_number})`,
    metadata: { request_number: existing.request_number, status: data.status, field: fieldRow.name },
    ipAddress: getClientIp(c),
  });

  const updated = await c.env.DB.prepare(
    `SELECT
       r.id, r.request_number, r.status, r.admin_notes, r.created_at, r.updated_at,
       r.participant_id, r.training_field_id,
       p.full_name, p.university, p.gender, p.major, p.phone, p.email, p.bio,
       tf.name AS training_field_name
     FROM registrations r
     INNER JOIN participants p ON p.id = r.participant_id
     INNER JOIN training_fields tf ON tf.id = r.training_field_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first();

  return c.json({ registration: updated });
});

adminRoutes.delete('/registrations/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف التسجيل غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare(
    `SELECT r.id, r.request_number, r.participant_id, p.full_name
     FROM registrations r
     INNER JOIN participants p ON p.id = r.participant_id
     WHERE r.id = ?`
  )
    .bind(id)
    .first<{ id: number; request_number: string; participant_id: number; full_name: string }>();

  if (!existing) {
    return c.json({ error: 'طلب التسجيل غير موجود' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM registrations WHERE id = ?').bind(id).run();

  // Remove orphan participant if no other registrations remain so phone can re-register if needed
  const remaining = await c.env.DB.prepare(
    'SELECT COUNT(*) AS cnt FROM registrations WHERE participant_id = ?'
  )
    .bind(existing.participant_id)
    .first<{ cnt: number }>();

  if ((remaining?.cnt ?? 0) === 0) {
    await c.env.DB.prepare('DELETE FROM participants WHERE id = ?')
      .bind(existing.participant_id)
      .run();
  }

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'registration_deleted',
    entityType: 'registration',
    entityId: id,
    description: `حذف طلب التسجيل ${existing.request_number} للمشارك ${existing.full_name}`,
    metadata: { request_number: existing.request_number, participant_name: existing.full_name },
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// 3. Training Fields Management
// ---------------------------------------------------------------------------
adminRoutes.get('/fields', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT
       tf.id, tf.slug, tf.name, tf.short_description, tf.icon_name, tf.image_url,
       tf.is_active, tf.sort_order, tf.created_at, tf.updated_at,
       COUNT(r.id) AS registrations_count
     FROM training_fields tf
     LEFT JOIN registrations r ON r.training_field_id = tf.id
     GROUP BY tf.id
     ORDER BY tf.sort_order ASC, tf.id ASC`
  ).all<TrainingFieldRow & { registrations_count: number }>();

  return c.json({ fields: results });
});

adminRoutes.post('/fields', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = trainingFieldSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من بيانات المجال' },
      400
    );
  }

  const data = parsed.data;
  const dupName = await c.env.DB.prepare('SELECT id FROM training_fields WHERE name = ?')
    .bind(data.name)
    .first<{ id: number }>();
  if (dupName) {
    return c.json({ error: 'يوجد مجال تدريبي بهذا الاسم مسبقاً' }, 409);
  }

  let slug = makeSlug(data.name, data.slug);
  const dupSlug = await c.env.DB.prepare('SELECT id FROM training_fields WHERE slug = ?')
    .bind(slug)
    .first<{ id: number }>();
  if (dupSlug) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const res = await c.env.DB.prepare(
    `INSERT INTO training_fields (slug, name, short_description, icon_name, image_url, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      data.name,
      data.short_description,
      data.icon_name,
      data.image_url || null,
      data.is_active ? 1 : 0,
      data.sort_order
    )
    .run();

  const fieldId = Number(res.meta.last_row_id);

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'field_created',
    entityType: 'training_field',
    entityId: fieldId,
    description: `إضافة مجال تدريبي جديد: ${data.name}`,
    ipAddress: getClientIp(c),
  });

  const created = await c.env.DB.prepare('SELECT * FROM training_fields WHERE id = ?')
    .bind(fieldId)
    .first();

  return c.json({ field: { ...created, registrations_count: 0 } }, 201);
});

adminRoutes.put('/fields/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف المجال غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT * FROM training_fields WHERE id = ?')
    .bind(id)
    .first<TrainingFieldRow>();
  if (!existing) {
    return c.json({ error: 'المجال التدريبي غير موجود' }, 404);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = trainingFieldSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من بيانات المجال' },
      400
    );
  }

  const data = parsed.data;
  const dupName = await c.env.DB.prepare(
    'SELECT id FROM training_fields WHERE name = ? AND id != ?'
  )
    .bind(data.name, id)
    .first<{ id: number }>();
  if (dupName) {
    return c.json({ error: 'يوجد مجال تدريبي آخر بنفس الاسم' }, 409);
  }

  let slug = data.slug ? makeSlug(data.name, data.slug) : existing.slug;
  const dupSlug = await c.env.DB.prepare(
    'SELECT id FROM training_fields WHERE slug = ? AND id != ?'
  )
    .bind(slug, id)
    .first<{ id: number }>();
  if (dupSlug) {
    slug = `${slug}-${id}`;
  }

  await c.env.DB.prepare(
    `UPDATE training_fields
     SET slug = ?, name = ?, short_description = ?, icon_name = ?, image_url = ?,
         is_active = ?, sort_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      slug,
      data.name,
      data.short_description,
      data.icon_name,
      data.image_url || null,
      data.is_active ? 1 : 0,
      data.sort_order,
      id
    )
    .run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'field_updated',
    entityType: 'training_field',
    entityId: id,
    description: `تعديل المجال التدريبي: ${data.name}`,
    ipAddress: getClientIp(c),
  });

  const updated = await c.env.DB.prepare(
    `SELECT tf.*, COUNT(r.id) AS registrations_count
     FROM training_fields tf
     LEFT JOIN registrations r ON r.training_field_id = tf.id
     WHERE tf.id = ?
     GROUP BY tf.id`
  )
    .bind(id)
    .first();

  return c.json({ field: updated });
});

adminRoutes.patch('/fields/:id/toggle', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف المجال غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id, name, is_active FROM training_fields WHERE id = ?')
    .bind(id)
    .first<{ id: number; name: string; is_active: number }>();

  if (!existing) {
    return c.json({ error: 'المجال التدريبي غير موجود' }, 404);
  }

  const nextActive = existing.is_active === 1 ? 0 : 1;
  await c.env.DB.prepare(
    "UPDATE training_fields SET is_active = ?, updated_at = datetime('now') WHERE id = ?"
  )
    .bind(nextActive, id)
    .run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'field_toggled',
    entityType: 'training_field',
    entityId: id,
    description: `${nextActive === 1 ? 'تفعيل' : 'إيقاف'} المجال التدريبي: ${existing.name}`,
    ipAddress: getClientIp(c),
  });

  return c.json({ id, is_active: nextActive });
});

adminRoutes.delete('/fields/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف المجال غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id, name FROM training_fields WHERE id = ?')
    .bind(id)
    .first<{ id: number; name: string }>();

  if (!existing) {
    return c.json({ error: 'المجال التدريبي غير موجود' }, 404);
  }

  const regCount = await c.env.DB.prepare(
    'SELECT COUNT(*) AS cnt FROM registrations WHERE training_field_id = ?'
  )
    .bind(id)
    .first<{ cnt: number }>();

  if ((regCount?.cnt ?? 0) > 0) {
    return c.json(
      {
        error:
          'لا يمكن حذف هذا المجال لوجود طلبات تسجيل مرتبطة به. يمكنك إيقاف تفعيله بدلاً من الحذف للحفاظ على سجل المسجلين.',
      },
      409
    );
  }

  await c.env.DB.prepare('DELETE FROM training_fields WHERE id = ?').bind(id).run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'field_deleted',
    entityType: 'training_field',
    entityId: id,
    description: `حذف المجال التدريبي: ${existing.name}`,
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// 4. Registration Control
// ---------------------------------------------------------------------------
adminRoutes.get('/registration-control', async (c) => {
  const settings = await getPlatformSettings(c.env.DB);
  return c.json({
    control: computeRegistrationStatus(settings),
  });
});

adminRoutes.patch('/registration-control', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = registrationControlSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من إعدادات التسجيل' },
      400
    );
  }

  const prevSettings = await getPlatformSettings(c.env.DB);
  const prevOpen = prevSettings.registration_open === 'true';
  const nextOpen = parsed.data.registration_open;

  const updates: Array<[string, string]> = [
    ['registration_open', nextOpen ? 'true' : 'false'],
    ['registration_closed_message', parsed.data.registration_closed_message],
    ['registration_opens_at', (parsed.data.registration_opens_at || '').trim()],
    ['registration_closes_at', (parsed.data.registration_closes_at || '').trim()],
    ['duplicate_policy', parsed.data.duplicate_policy],
  ];

  await c.env.DB.batch(
    updates.map(([key, value]) =>
      c.env.DB.prepare(
        `INSERT INTO platform_settings (key, value, group_name, updated_at)
         VALUES (?, ?, 'registration', datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      ).bind(key, value)
    )
  );

  const actionType =
    prevOpen !== nextOpen
      ? nextOpen
        ? 'registration_opened'
        : 'registration_closed'
      : 'settings_updated';

  const description =
    prevOpen !== nextOpen
      ? nextOpen
        ? 'فتح باب التسجيل في المنصة'
        : 'إغلاق باب التسجيل في المنصة'
      : 'تحديث إعدادات وضوابط التسجيل';

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType,
    entityType: 'registration_control',
    description,
    ipAddress: getClientIp(c),
  });

  const nextSettings = await getPlatformSettings(c.env.DB);
  return c.json({ control: computeRegistrationStatus(nextSettings) });
});

// ---------------------------------------------------------------------------
// 5. Notifications
// ---------------------------------------------------------------------------
adminRoutes.get('/notifications', async (c) => {
  const unreadOnly = c.req.query('unread_only') === '1';
  const page = Math.max(1, Number(c.req.query('page') || 1) || 1);
  const limit = Math.min(50, Math.max(5, Number(c.req.query('limit') || 20) || 20));
  const offset = (page - 1) * limit;

  const where = unreadOnly ? 'WHERE is_read = 0' : '';

  const [listRes, totalRes, unreadRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, registration_id, title, message, participant_name, training_field_name, is_read, read_at, created_at
       FROM notifications
       ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
      .bind(limit, offset)
      .all<NotificationRow>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM notifications ${where}`).first<{ total: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) AS unread FROM notifications WHERE is_read = 0').first<{
      unread: number;
    }>(),
  ]);

  return c.json({
    notifications: listRes.results,
    unreadCount: unreadRes?.unread ?? 0,
    pagination: {
      page,
      limit,
      total: totalRes?.total ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRes?.total ?? 0) / limit)),
    },
  });
});

adminRoutes.patch('/notifications/read-all', async (c) => {
  await c.env.DB.prepare(
    "UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE is_read = 0"
  ).run();
  return c.json({ success: true, unreadCount: 0 });
});

adminRoutes.patch('/notifications/:id/read', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف الإشعار غير صالح' }, 400);
  }

  await c.env.DB.prepare(
    "UPDATE notifications SET is_read = 1, read_at = datetime('now') WHERE id = ?"
  )
    .bind(id)
    .run();

  const unreadRes = await c.env.DB.prepare(
    'SELECT COUNT(*) AS unread FROM notifications WHERE is_read = 0'
  ).first<{ unread: number }>();

  return c.json({ success: true, unreadCount: unreadRes?.unread ?? 0 });
});

// ---------------------------------------------------------------------------
// 6. Activity Logs
// ---------------------------------------------------------------------------
adminRoutes.get('/activity-logs', async (c) => {
  const actionType = (c.req.query('action_type') || '').trim();
  const search = (c.req.query('search') || '').trim();
  const page = Math.max(1, Number(c.req.query('page') || 1) || 1);
  const pageSize = Math.min(100, Math.max(10, Number(c.req.query('page_size') || 25) || 25));
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (actionType) {
    conditions.push('action_type = ?');
    params.push(actionType);
  }

  if (search) {
    const like = `%${search}%`;
    conditions.push('(description LIKE ? OR admin_name LIKE ?)');
    params.push(like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rowsRes, countRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, admin_id, admin_name, action_type, entity_type, entity_id, description, ip_address, created_at
       FROM activity_logs
       ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...params, pageSize, offset)
      .all<ActivityLogRow>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM activity_logs ${where}`)
      .bind(...params)
      .first<{ total: number }>(),
  ]);

  return c.json({
    logs: rowsRes.results,
    pagination: {
      page,
      pageSize,
      total: countRes?.total ?? 0,
      totalPages: Math.max(1, Math.ceil((countRes?.total ?? 0) / pageSize)),
    },
  });
});

// ---------------------------------------------------------------------------
// 7. Platform Settings & FAQs
// ---------------------------------------------------------------------------
adminRoutes.get('/settings', async (c) => {
  const [settings, faqsRes] = await Promise.all([
    getPlatformSettings(c.env.DB),
    c.env.DB.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all<FaqRow>(),
  ]);
  return c.json({ settings, faqs: faqsRes.results });
});

adminRoutes.put('/settings', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return c.json({ error: 'البيانات المرسلة غير صالحة' }, 400);
  }

  const input = body as Record<string, unknown>;
  const prevSettings = await getPlatformSettings(c.env.DB);
  const statements: D1PreparedStatement[] = [];

  const colorKeys = new Set(['primary_color', 'secondary_color', 'accent_color']);

  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof typeof DEFAULT_SETTINGS>) {
    if (!(key in input)) continue;
    const rawVal = input[key];
    let valStr = typeof rawVal === 'boolean' ? (rawVal ? 'true' : 'false') : String(rawVal ?? '');

    if (key === 'about_pillars' && Array.isArray(rawVal)) {
      valStr = JSON.stringify(rawVal);
    } else if (key !== 'about_pillars') {
      valStr = sanitizeCleanText(valStr);
    }

    if (colorKeys.has(key) && !/^#[0-9A-Fa-f]{6}$/.test(valStr)) {
      return c.json({ error: `قيمة اللون في الحقل ${key} غير صالحة` }, 400);
    }

    if (key === 'logo_url' && !isSafeUrlOrEmpty(valStr)) {
      return c.json({ error: 'رابط الشعار غير صالح' }, 400);
    }

    const groupName = SETTING_GROUPS[key] || 'general';
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO platform_settings (key, value, group_name, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, group_name = excluded.group_name, updated_at = datetime('now')`
      ).bind(key, valStr, groupName)
    );
  }

  if (statements.length > 0) {
    await c.env.DB.batch(statements);
  }

  const nextSettings = await getPlatformSettings(c.env.DB);
  if (prevSettings.registration_open !== nextSettings.registration_open) {
    const opened = nextSettings.registration_open === 'true';
    await recordActivity(c.env.DB, {
      adminId: admin.id,
      adminName: admin.full_name,
      actionType: opened ? 'registration_opened' : 'registration_closed',
      entityType: 'registration_control',
      description: opened ? 'فتح باب التسجيل عبر الإعدادات' : 'إغلاق باب التسجيل عبر الإعدادات',
      ipAddress: getClientIp(c),
    });
  }

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'settings_updated',
    entityType: 'platform_settings',
    description: 'تحديث إعدادات وهوية المنصة',
    ipAddress: getClientIp(c),
  });

  return c.json({ settings: nextSettings });
});

adminRoutes.get('/faqs', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM faqs ORDER BY sort_order ASC, id ASC'
  ).all<FaqRow>();
  return c.json({ faqs: results });
});

adminRoutes.post('/faqs', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = faqSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من بيانات السؤال' },
      400
    );
  }

  const res = await c.env.DB.prepare(
    'INSERT INTO faqs (question, answer, sort_order, is_active) VALUES (?, ?, ?, ?)'
  )
    .bind(
      parsed.data.question,
      parsed.data.answer,
      parsed.data.sort_order,
      parsed.data.is_active ? 1 : 0
    )
    .run();

  const faqId = Number(res.meta.last_row_id);
  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'faq_created',
    entityType: 'faq',
    entityId: faqId,
    description: `إضافة سؤال شائع: ${parsed.data.question}`,
    ipAddress: getClientIp(c),
  });

  const faq = await c.env.DB.prepare('SELECT * FROM faqs WHERE id = ?').bind(faqId).first();
  return c.json({ faq }, 201);
});

adminRoutes.put('/faqs/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف السؤال غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id FROM faqs WHERE id = ?').bind(id).first();
  if (!existing) {
    return c.json({ error: 'السؤال غير موجود' }, 404);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = faqSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من بيانات السؤال' },
      400
    );
  }

  await c.env.DB.prepare(
    `UPDATE faqs
     SET question = ?, answer = ?, sort_order = ?, is_active = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      parsed.data.question,
      parsed.data.answer,
      parsed.data.sort_order,
      parsed.data.is_active ? 1 : 0,
      id
    )
    .run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'faq_updated',
    entityType: 'faq',
    entityId: id,
    description: `تعديل السؤال الشائع: ${parsed.data.question}`,
    ipAddress: getClientIp(c),
  });

  const faq = await c.env.DB.prepare('SELECT * FROM faqs WHERE id = ?').bind(id).first();
  return c.json({ faq });
});

adminRoutes.delete('/faqs/:id', async (c) => {
  const admin = c.get('admin')!;
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'معرّف السؤال غير صالح' }, 400);
  }

  const existing = await c.env.DB.prepare('SELECT id, question FROM faqs WHERE id = ?')
    .bind(id)
    .first<{ id: number; question: string }>();
  if (!existing) {
    return c.json({ error: 'السؤال غير موجود' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM faqs WHERE id = ?').bind(id).run();

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'faq_deleted',
    entityType: 'faq',
    entityId: id,
    description: `حذف السؤال الشائع: ${existing.question}`,
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// 8. Browser / Device Web Push & Firebase Cloud Messaging (FCM v1)
// ---------------------------------------------------------------------------
const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .url('رابط الاشتراك غير صالح')
    .refine((u) => u.startsWith('https://'), 'يجب أن يستخدم رابط الإشعارات بروتوكول HTTPS'),
  keys: z.object({
    p256dh: z.string().min(20, 'مفتاح p256dh غير صالح'),
    auth: z.string().min(10, 'مفتاح auth غير صالح'),
  }),
});

const fcmTokenSchema = z.object({
  token: z.string().trim().min(20, 'رمز Firebase Token غير صالح').max(4096),
  deviceLabel: z.string().trim().max(120).optional(),
  platform: z.enum(['web', 'android', 'ios']).optional(),
});

const firebaseConfigUpdateSchema = z.object({
  apiKey: z.string().trim().min(10, 'يرجى إدخال Firebase apiKey الصحيح'),
  authDomain: z.string().trim().optional(),
  projectId: z
    .string()
    .trim()
    .min(2, 'يرجى إدخال projectId الخاص بمشروع Firebase')
    .regex(/^[a-z0-9-]+$/i, 'صيغة projectId غير صالحة'),
  messagingSenderId: z.string().trim().min(4, 'يرجى إدخال messagingSenderId الصحيح'),
  appId: z.string().trim().min(8, 'يرجى إدخال appId الصحيح'),
  vapidKey: z.string().trim().min(20, 'يرجى إدخال Web Push Certificate (VAPID Key) من Firebase'),
  serviceAccountJson: z.string().trim().optional(),
  clientEmail: z.string().trim().optional(),
  privateKey: z.string().trim().optional(),
});

adminRoutes.get('/push/status', async (c) => {
  const admin = c.get('admin')!;
  const vapid = await getOrCreateVapidKeys(c.env.DB);
  const fcmConfig = await getFcmConfig(c.env.DB, c.env);

  let subscribedDevicesCount = 0;
  let webPushTableReady = true;
  try {
    const countRow = await c.env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE admin_id = ?'
    )
      .bind(admin.id)
      .first<{ cnt: number }>();
    subscribedDevicesCount = countRow?.cnt ?? 0;
  } catch {
    webPushTableReady = false;
  }

  let fcmTokensCount = 0;
  let fcmTableReady = true;
  try {
    const fcmRow = await c.env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM fcm_tokens WHERE admin_id = ?'
    )
      .bind(admin.id)
      .first<{ cnt: number }>();
    fcmTokensCount = fcmRow?.cnt ?? 0;
  } catch {
    fcmTableReady = false;
  }

  return c.json({
    vapidPublicKey: vapid.publicKey,
    subscribedDevicesCount,
    migrationsReady: {
      webPush: webPushTableReady,
      fcm: fcmTableReady,
    },
    fcm: {
      enabled: fcmConfig.enabled,
      webConfigured: fcmConfig.webConfigured,
      serverConfigured: fcmConfig.serverConfigured,
      source: fcmConfig.source,
      maskedClientEmail: fcmConfig.maskedClientEmail,
      subscribedTokensCount: fcmTokensCount,
      config: fcmConfig.webConfig,
    },
  });
});

adminRoutes.put('/push/firebase-config', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = firebaseConfigUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'يرجى التحقق من حقول إعدادات Firebase' },
      400
    );
  }

  const data = parsed.data;
  let clientEmail = data.clientEmail || '';
  let privateKeyPem = data.privateKey || '';

  if (data.serviceAccountJson) {
    const sa = parseServiceAccountJson(data.serviceAccountJson);
    if (!sa) {
      return c.json(
        {
          error:
            'ملف Service Account JSON غير صالح. تأكد من لصق محتوى ملف JSON بالكامل مع private_key و client_email.',
        },
        400
      );
    }
    if (sa.projectId !== data.projectId) {
      return c.json(
        {
          error: `project_id في ملف حساب الخدمة (${sa.projectId}) لا يطابق projectId المدخل (${data.projectId}).`,
        },
        400
      );
    }
    clientEmail = sa.clientEmail;
    privateKeyPem = sa.privateKeyPem;
  }

  if ((clientEmail && !privateKeyPem) || (!clientEmail && privateKeyPem)) {
    return c.json(
      { error: 'يجب إدخال كل من client_email و private_key معاً عند تحديث بيانات حساب الخدمة.' },
      400
    );
  }

  try {
    await saveFcmConfigToDb(c.env.DB, {
      apiKey: data.apiKey,
      authDomain: data.authDomain,
      projectId: data.projectId,
      messagingSenderId: data.messagingSenderId,
      appId: data.appId,
      vapidKey: data.vapidKey,
      clientEmail: clientEmail || undefined,
      privateKeyPem: privateKeyPem || undefined,
    });
  } catch (err) {
    return c.json(
      {
        error:
          err instanceof Error
            ? `تعذر التحقق من المفتاح الخاص لحساب الخدمة: ${err.message}`
            : 'تعذر حفظ إعدادات Firebase',
      },
      400
    );
  }

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'firebase_push_configured',
    entityType: 'platform_settings',
    description: `تحديث إعدادات Firebase Cloud Messaging لمشروع ${data.projectId}`,
    ipAddress: getClientIp(c),
  });

  const nextConfig = await getFcmConfig(c.env.DB, c.env);
  return c.json({
    success: true,
    fcm: {
      enabled: nextConfig.enabled,
      webConfigured: nextConfig.webConfigured,
      serverConfigured: nextConfig.serverConfigured,
      source: nextConfig.source,
      maskedClientEmail: nextConfig.maskedClientEmail,
      config: nextConfig.webConfig,
    },
  });
});

adminRoutes.delete('/push/firebase-config', async (c) => {
  const admin = c.get('admin')!;
  await clearFcmConfigInDb(c.env.DB);
  try {
    await c.env.DB.prepare('DELETE FROM fcm_tokens').run();
  } catch {
    // ignore if table not migrated yet
  }

  await recordActivity(c.env.DB, {
    adminId: admin.id,
    adminName: admin.full_name,
    actionType: 'firebase_push_cleared',
    entityType: 'platform_settings',
    description: 'حذف إعدادات Firebase Cloud Messaging من المنصة',
    ipAddress: getClientIp(c),
  });

  return c.json({ success: true });
});

adminRoutes.post('/push/fcm/subscribe', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = fcmTokenSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'رمز Firebase Token غير صالح' },
      400
    );
  }

  const userAgent = c.req.header('User-Agent')?.slice(0, 250) ?? null;

  try {
    await c.env.DB.prepare(
      `INSERT INTO fcm_tokens (admin_id, token, device_label, platform, user_agent)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET
         admin_id = excluded.admin_id,
         device_label = excluded.device_label,
         platform = excluded.platform,
         user_agent = excluded.user_agent,
         updated_at = datetime('now')`
    )
      .bind(
        admin.id,
        parsed.data.token,
        parsed.data.deviceLabel || null,
        parsed.data.platform || 'web',
        userAgent
      )
      .run();
  } catch {
    return c.json(
      { error: 'جدول fcm_tokens غير مهيأ بعد في قاعدة البيانات. يرجى تطبيق ترحيل 0004.' },
      500
    );
  }

  return c.json({ success: true }, 201);
});

adminRoutes.post('/push/fcm/unsubscribe', async (c) => {
  const admin = c.get('admin')!;
  let body: { token?: string } = {};
  try {
    body = (await c.req.json()) as { token?: string };
  } catch {
    // ignore
  }

  try {
    if (body.token) {
      await c.env.DB.prepare('DELETE FROM fcm_tokens WHERE admin_id = ? AND token = ?')
        .bind(admin.id, body.token)
        .run();
    } else {
      await c.env.DB.prepare('DELETE FROM fcm_tokens WHERE admin_id = ?')
        .bind(admin.id)
        .run();
    }
  } catch {
    // ignore if table not created
  }

  return c.json({ success: true });
});

adminRoutes.post('/push/subscribe', async (c) => {
  const admin = c.get('admin')!;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'صيغة البيانات غير صالحة' }, 400);
  }

  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'بيانات اشتراك الإشعارات غير صالحة' },
      400
    );
  }

  const { endpoint, keys } = parsed.data;
  const userAgent = c.req.header('User-Agent')?.slice(0, 250) ?? null;

  try {
    await c.env.DB.prepare(
      `INSERT INTO push_subscriptions (admin_id, endpoint, p256dh, auth, user_agent)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         admin_id = excluded.admin_id,
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         user_agent = excluded.user_agent,
         updated_at = datetime('now')`
    )
      .bind(admin.id, endpoint, keys.p256dh, keys.auth, userAgent)
      .run();
  } catch {
    return c.json(
      { error: 'جدول push_subscriptions غير مهيأ بعد في قاعدة البيانات. يرجى تطبيق الترحيلات.' },
      500
    );
  }

  return c.json({ success: true }, 201);
});

adminRoutes.post('/push/unsubscribe', async (c) => {
  const admin = c.get('admin')!;
  let body: { endpoint?: string } = {};
  try {
    body = (await c.req.json()) as { endpoint?: string };
  } catch {
    // ignore
  }

  try {
    if (body.endpoint) {
      await c.env.DB.prepare(
        'DELETE FROM push_subscriptions WHERE admin_id = ? AND endpoint = ?'
      )
        .bind(admin.id, body.endpoint)
        .run();
    } else {
      await c.env.DB.prepare('DELETE FROM push_subscriptions WHERE admin_id = ?')
        .bind(admin.id)
        .run();
    }
  } catch {
    // ignore
  }

  return c.json({ success: true });
});

adminRoutes.post('/push/test', async (c) => {
  const admin = c.get('admin')!;
  const origin = new URL(c.req.url).origin;
  const testPayload = {
    title: 'إشعار تجريبي — المنصة العالمية',
    body: 'تم ربط الإشعارات بنجاح! ستصلك التنبيهات حتى عند إغلاق لوحة التحكم أو الخروج منها.',
    url: '/admin/notifications',
    tag: 'gp-test-push',
  };

  let subs: PushSubscriptionRecord[] = [];
  try {
    const res = await c.env.DB.prepare(
      'SELECT id, admin_id, endpoint, p256dh, auth FROM push_subscriptions WHERE admin_id = ?'
    )
      .bind(admin.id)
      .all<PushSubscriptionRecord>();
    subs = res.results;
  } catch {
    subs = [];
  }

  const fcmResult = await broadcastFcmToAdmins(
    c.env.DB,
    c.env,
    testPayload,
    { adminId: admin.id, origin }
  );

  let fcmCount = 0;
  try {
    const fcmRow = await c.env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM fcm_tokens WHERE admin_id = ?'
    )
      .bind(admin.id)
      .first<{ cnt: number }>();
    fcmCount = fcmRow?.cnt ?? 0;
  } catch {
    fcmCount = 0;
  }

  if (subs.length === 0 && fcmCount === 0) {
    return c.json(
      { error: 'لا توجد أجهزة مفعّلة لهذا الحساب حالياً. قم بتفعيل إشعارات الجهاز أولاً.' },
      400
    );
  }

  const vapid = await getOrCreateVapidKeys(c.env.DB);
  let webPushSent = 0;
  let webPushFailed = 0;
  const expiredIds: number[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        const res = await sendPushNotificationToSubscription(sub, testPayload, vapid);
        if (res.ok) webPushSent++;
        else {
          webPushFailed++;
          if (res.expired) expiredIds.push(sub.id);
        }
      } catch {
        webPushFailed++;
      }
    })
  );

  if (expiredIds.length > 0) {
    await c.env.DB.batch(
      expiredIds.map((id) =>
        c.env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(id)
      )
    );
  }

  return c.json({
    sent: fcmResult.sent + webPushSent,
    failed: fcmResult.failed + webPushFailed,
    removed: fcmResult.removed + expiredIds.length,
    fcmSent: fcmResult.sent,
    fcmFailed: fcmResult.failed,
    webPushSent,
    webPushFailed,
    errorDetail: fcmResult.firstError || null,
  });
});

