import {
  nextId,
  readClothes,
  readOutfits,
  removeUpload,
  updateDatabase,
  type Outfit,
} from "../../../lib/json-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [outfits, clothes] = await Promise.all([readOutfits(), readClothes()]);
  const clothesById = new Map(clothes.map((item) => [item.id, item]));
  outfits.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({
    outfits: outfits.map((outfit) => ({
      ...outfit,
      clothes: outfit.clothingIds
        .map((clothingId) => clothesById.get(clothingId))
        .filter(Boolean),
    })),
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    userId?: number;
    description?: string;
    imageKeys?: string[];
    clothingIds?: number[];
  };
  const imageKeys = [...new Set(body.imageKeys ?? [])].filter(Boolean);
  if (!body.userId || !imageKeys.length) {
    return Response.json(
      { error: "Gebruiker en minstens één outfitfoto zijn verplicht." },
      { status: 400 },
    );
  }
  const outfit = await updateDatabase(({ users, clothes, outfits }) => {
    if (!users.some((user) => user.id === body.userId)) return null;
    const validIds = new Set(
      clothes
        .filter((item) => item.userId === body.userId)
        .map((item) => item.id),
    );
    const created: Outfit = {
      id: nextId(outfits),
      userId: body.userId!,
      description: body.description?.trim() ?? "",
      imageKeys,
      clothingIds: [...new Set(body.clothingIds ?? [])].filter((id) => validIds.has(id)),
      createdAt: new Date().toISOString(),
    };
    outfits.push(created);
    return created;
  });
  if (!outfit) {
    return Response.json({ error: "Gebruiker niet gevonden." }, { status: 404 });
  }
  return Response.json({ outfit }, { status: 201 });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as {
    id?: number;
    description?: string;
    imageKeys?: string[];
    clothingIds?: number[];
  };
  if (!body.id) {
    return Response.json({ error: "Ongeldige outfit." }, { status: 400 });
  }
  if (body.imageKeys && !body.imageKeys.length) {
    return Response.json(
      { error: "Minstens één outfitfoto is verplicht." },
      { status: 400 },
    );
  }
  const result = await updateDatabase(({ clothes, outfits }) => {
    const existing = outfits.find((entry) => entry.id === body.id);
    if (!existing) return null;
    const removedImageKeys = body.imageKeys
      ? existing.imageKeys.filter((key) => !body.imageKeys!.includes(key))
      : [];
    if (typeof body.description === "string") {
      existing.description = body.description.trim();
    }
    if (body.imageKeys) existing.imageKeys = [...new Set(body.imageKeys)];
    if (body.clothingIds) {
      const validIds = new Set(
        clothes
          .filter((item) => item.userId === existing.userId)
          .map((item) => item.id),
      );
      existing.clothingIds = [...new Set(body.clothingIds)].filter((id) =>
        validIds.has(id),
      );
    }
    return { outfit: existing, removedImageKeys };
  });
  if (!result) {
    return Response.json({ error: "Outfit niet gevonden." }, { status: 404 });
  }
  await Promise.all(result.removedImageKeys.map(removeUpload));
  return Response.json({ outfit: result.outfit });
}

export async function DELETE(request: Request) {
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!id) {
    return Response.json({ error: "Ongeldige outfit." }, { status: 400 });
  }
  const imageKeys = await updateDatabase(({ outfits }) => {
    const index = outfits.findIndex((entry) => entry.id === id);
    if (index < 0) return null;
    return outfits.splice(index, 1)[0].imageKeys;
  });
  if (!imageKeys) {
    return Response.json({ error: "Outfit niet gevonden." }, { status: 404 });
  }
  await Promise.all(imageKeys.map(removeUpload));
  return Response.json({ ok: true });
}

