import type { z } from 'zod';
import type { quoteSchema } from './quote-schema';

export async function insertEnquiry(db: D1Database, data: z.infer<typeof quoteSchema>, now = Date.now()) {
 const payload = JSON.stringify({ ...data, website: undefined, attribution: undefined });
 const attribution = data.attribution?.first ? JSON.stringify(data.attribution) : null;
 try {
  return await db.prepare('INSERT INTO enquiries (id,created_at,email,name,payload,attribution,status,notification_status) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM enquiries WHERE email = ? AND created_at > ?) < 3').bind(data.id,now,data.email,data.name,payload,attribution,'new','pending',data.email,now-600000).run();
 } catch (error) {
  // Sites normally applies migrations before uploading the Worker. This narrow
  // fallback also preserves valid enquiries while an older schema is served.
  if (!/no such column: attribution|has no column named attribution/i.test(String(error))) throw error;
  return db.prepare('INSERT INTO enquiries (id,created_at,email,name,payload,status,notification_status) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM enquiries WHERE email = ? AND created_at > ?) < 3').bind(data.id,now,data.email,data.name,JSON.stringify({ ...data, website: undefined }),'new','pending',data.email,now-600000).run();
 }
}
