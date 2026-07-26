import { env } from "cloudflare:workers";
let ready: Promise<void> | undefined;
export function ensureSchema() {
  ready ??= (async () => {
    const db = env.DB; if (!db) throw new Error("Database binding is unavailable.");
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS clothes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT NOT NULL, brand TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', image_key TEXT NOT NULL, deprecated INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS outfits (id INTEGER PRIMARY KEY AUTOINCREMENT, description TEXT NOT NULL DEFAULT '', image_key TEXT NOT NULL, created_at TEXT NOT NULL)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS outfit_clothes (outfit_id INTEGER NOT NULL, clothing_id INTEGER NOT NULL, PRIMARY KEY (outfit_id, clothing_id))`),
      db.prepare("CREATE INDEX IF NOT EXISTS clothes_type_idx ON clothes (type)"),
      db.prepare("CREATE INDEX IF NOT EXISTS outfit_clothes_clothing_idx ON outfit_clothes (clothing_id)"),
    ]);
  })(); return ready;
}

