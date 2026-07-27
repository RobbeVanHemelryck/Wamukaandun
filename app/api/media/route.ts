import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import convertHeic from "heic-convert";
import { uploadsDirectory } from "../../../lib/json-db";

export const runtime = "nodejs";

const extensions: Record<string, string> = {
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
  "image/x-heic": "heic",
  "image/x-heif": "heif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Kies een geldige afbeelding." }, { status: 400 });
  }
  const filenameExtension = file.name
    .split(".")
    .pop()
    ?.replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
  const allowedFilenameExtensions = new Set([
    "avif",
    "heic",
    "heif",
    "jpeg",
    "jpg",
    "png",
    "webp",
  ]);
  const extension =
    extensions[file.type.toLowerCase()] ??
    (filenameExtension && allowedFilenameExtensions.has(filenameExtension)
      ? filenameExtension
      : null);
  if (!extension) {
    return Response.json({ error: "Kies een geldige afbeelding." }, { status: 400 });
  }
  if (file.size > 12 * 1024 * 1024) {
    return Response.json({ error: "De foto mag maximaal 12 MB zijn." }, { status: 413 });
  }
  let contents = Buffer.from(await file.arrayBuffer());
  let storedExtension = extension;
  if (extension === "heic" || extension === "heif") {
    try {
      contents = Buffer.from(
        await convertHeic({
          buffer: contents,
          format: "JPEG",
          quality: 0.9,
        }),
      );
      storedExtension = "jpg";
    } catch {
      return Response.json(
        { error: "Deze HEIC-foto kon niet worden verwerkt." },
        { status: 400 },
      );
    }
  }

  const key = `${randomUUID()}.${storedExtension}`;
  await mkdir(uploadsDirectory, { recursive: true });
  await writeFile(path.join(uploadsDirectory, key), contents);
  return Response.json({ key }, { status: 201 });
}

