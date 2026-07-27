import {
  nextId,
  readClothes,
  removeUpload,
  updateDatabase,
  type Clothing,
} from "../../../lib/json-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const clothes = await readClothes();
  clothes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({ clothes });
}

export async function POST(request: Request) {
  const body = (await request.json()) as Partial<Clothing>;
  if (!body.userId || !body.imageKey) {
    return Response.json(
      { error: "Gebruiker en foto zijn verplicht." },
      { status: 400 },
    );
  }
  const item = await updateDatabase(({ users, clothes }) => {
    if (!users.some((user) => user.id === body.userId)) return null;
    const created: Clothing = {
      id: nextId(clothes),
      userId: body.userId!,
      name: body.name?.trim() ?? "",
      type: body.type?.trim() || "Andere",
      brand: body.brand?.trim() ?? "",
      description: body.description?.trim() ?? "",
      imageKey: body.imageKey!,
      deprecated: false,
      createdAt: new Date().toISOString(),
    };
    clothes.push(created);
    return created;
  });
  if (!item) {
    return Response.json({ error: "Gebruiker niet gevonden." }, { status: 404 });
  }
  return Response.json({ item }, { status: 201 });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as Partial<Clothing> & { id?: number };
  if (!body.id) {
    return Response.json({ error: "Ongeldige aanpassing." }, { status: 400 });
  }
  if (typeof body.type === "string" && !body.type.trim()) {
    return Response.json({ error: "Type is verplicht." }, { status: 400 });
  }
  const result = await updateDatabase(({ clothes }) => {
    const existing = clothes.find((entry) => entry.id === body.id);
    if (!existing) return null;
    const previousImageKey =
      body.imageKey && body.imageKey !== existing.imageKey
        ? existing.imageKey
        : null;
    if (typeof body.name === "string") existing.name = body.name.trim();
    if (typeof body.type === "string") existing.type = body.type.trim();
    if (typeof body.brand === "string") existing.brand = body.brand.trim();
    if (typeof body.description === "string") {
      existing.description = body.description.trim();
    }
    if (typeof body.deprecated === "boolean") {
      existing.deprecated = body.deprecated;
    }
    if (body.imageKey) existing.imageKey = body.imageKey;
    return { item: existing, previousImageKey };
  });
  if (!result) {
    return Response.json({ error: "Kledingstuk niet gevonden." }, { status: 404 });
  }
  if (result.previousImageKey) await removeUpload(result.previousImageKey);
  return Response.json({ item: result.item });
}

export async function DELETE(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) {
    return Response.json({ error: "Ongeldig kledingstuk." }, { status: 400 });
  }
  const imageKey = await updateDatabase(({ clothes, outfits }) => {
    const index = clothes.findIndex((entry) => entry.id === id);
    if (index < 0) return null;
    const [removed] = clothes.splice(index, 1);
    for (const outfit of outfits) {
      outfit.clothingIds = outfit.clothingIds.filter((clothingId) => clothingId !== id);
    }
    return removed.imageKey;
  });
  if (!imageKey) {
    return Response.json({ error: "Kledingstuk niet gevonden." }, { status: 404 });
  }
  await removeUpload(imageKey);
  return Response.json({ ok: true });
}

