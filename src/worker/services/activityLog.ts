export interface ActivityLogInput {
  adminId: number | null;
  adminName: string;
  actionType: string;
  entityType: string;
  entityId?: number | null;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function recordActivity(db: D1Database, input: ActivityLogInput): Promise<void> {
  await db
    .prepare(
      `INSERT INTO activity_logs
        (admin_id, admin_name, action_type, entity_type, entity_id, description, metadata_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.adminId,
      input.adminName,
      input.actionType,
      input.entityType,
      input.entityId ?? null,
      input.description,
      input.metadata ? JSON.stringify(input.metadata) : null,
      input.ipAddress ?? null
    )
    .run();
}
