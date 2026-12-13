export async function generateCandidateRequestNumber(
  db: D1Database,
  offset = 0
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const row = await db
    .prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM registrations')
    .first<{ max_id: number }>();

  const nextSeq = (row?.max_id ?? 0) + 1 + offset;
  if (offset > 2) {
    // Add short random digits on repeated collisions
    const rand = Math.floor(100 + Math.random() * 900);
    return `GP-${year}-${String(nextSeq).padStart(4, '0')}${rand}`;
  }
  return `GP-${year}-${String(nextSeq).padStart(5, '0')}`;
}
