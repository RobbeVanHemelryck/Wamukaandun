import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../db";
import { ensureSchema } from "../../../db/ensure-schema";
import { clothes, outfitClothes, outfits } from "../../../db/schema";
export async function GET() {
  await ensureSchema(); const db = getDb(); const outfitRows = await db.select().from(outfits).orderBy(desc(outfits.createdAt));
  const links = outfitRows.length ? await db.select().from(outfitClothes).where(inArray(outfitClothes.outfitId, outfitRows.map((row) => row.id))) : [];
  const clothingRows = await db.select().from(clothes); const map = new Map(clothingRows.map((item) => [item.id, item]));
  return Response.json({ outfits: outfitRows.map((outfit) => ({ ...outfit, clothes: links.filter((link) => link.outfitId === outfit.id).map((link) => map.get(link.clothingId)).filter(Boolean) })) });
}
export async function POST(request: Request) {
  await ensureSchema(); const body = (await request.json()) as { description?: string; imageKey?: string; clothingIds?: number[] };
  if (!body.imageKey) return Response.json({ error: "Een outfitfoto is verplicht." }, { status: 400 });
  const db = getDb(); const [outfit] = await db.insert(outfits).values({ description: body.description?.trim() ?? "", imageKey: body.imageKey, createdAt: new Date().toISOString() }).returning();
  const ids = [...new Set(body.clothingIds ?? [])]; if (ids.length) await db.insert(outfitClothes).values(ids.map((clothingId) => ({ outfitId: outfit.id, clothingId })));
  return Response.json({ outfit }, { status: 201 });
}
export async function DELETE(request: Request) { await ensureSchema(); const id = Number(new URL(request.url).searchParams.get("id")); if (!id) return Response.json({ error: "Ongeldige outfit." }, { status: 400 }); const db = getDb(); await db.delete(outfitClothes).where(eq(outfitClothes.outfitId, id)); await db.delete(outfits).where(eq(outfits.id, id)); return Response.json({ ok: true }); }

