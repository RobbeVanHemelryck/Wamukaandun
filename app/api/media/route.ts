import { env } from "cloudflare:workers";
export async function POST(request: Request) {
  const form = await request.formData(); const file = form.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return Response.json({ error: "Kies een geldige afbeelding." }, { status: 400 });
  if (file.size > 12 * 1024 * 1024) return Response.json({ error: "De foto mag maximaal 12 MB zijn." }, { status: 413 });
  if (!env.MEDIA) return Response.json({ error: "Opslag is niet beschikbaar." }, { status: 500 });
  const extension = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg"; const key = `${crypto.randomUUID()}.${extension}`;
  await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } }); return Response.json({ key }, { status: 201 });
}

