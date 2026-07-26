import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { ensureSchema } from "../../../db/ensure-schema";
import { clothes } from "../../../db/schema";
export async function GET() { await ensureSchema(); return Response.json({ clothes: await getDb().select().from(clothes).orderBy(desc(clothes.createdAt)) }); }
export async function POST(request: Request) {
  await ensureSchema(); const body = (await request.json()) as Partial<typeof clothes.$inferInsert>;
  if (!body.name?.trim() || !body.type?.trim() || !body.imageKey) return Response.json({ error: "Naam, type en foto zijn verplicht." }, { status: 400 });
  const [item] = await getDb().insert(clothes).values({ name: body.name.trim(), type: body.type.trim(), brand: body.brand?.trim() ?? "", description: body.description?.trim() ?? "", imageKey: body.imageKey, createdAt: new Date().toISOString() }).returning();
  return Response.json({ item }, { status: 201 });
}
export async function PATCH(request: Request) {
  await ensureSchema(); const body = (await request.json()) as { id?: number; deprecated?: boolean };
  if (!body.id || typeof body.deprecated !== "boolean") return Response.json({ error: "Ongeldige aanpassing." }, { status: 400 });
  const [item] = await getDb().update(clothes).set({ deprecated: body.deprecated }).where(eq(clothes.id, body.id)).returning(); return Response.json({ item });
}
export async function DELETE(request: Request) { await ensureSchema(); const id = Number(new URL(request.url).searchParams.get("id")); if (!id) return Response.json({ error: "Ongeldig kledingstuk." }, { status: 400 }); await getDb().delete(clothes).where(eq(clothes.id, id)); return Response.json({ ok: true }); }

