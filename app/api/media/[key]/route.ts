import { readFile } from "node:fs/promises";
import path from "node:path";
import { uploadsDirectory } from "../../../../lib/json-db";

export const runtime = "nodejs";

const contentTypes: Record<string, string> = {
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  if (!/^[a-f0-9-]+\.[a-z0-9]+$/i.test(key)) {
    return new Response("Niet gevonden", { status: 404 });
  }
  try {
    const file = await readFile(path.join(uploadsDirectory, key));
    const extension = key.split(".").pop()?.toLowerCase() ?? "";
    return new Response(file, {
      headers: {
        "cache-control": "public, max-age=31536000, immutable",
        "content-type": contentTypes[extension] ?? "application/octet-stream",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return new Response("Niet gevonden", { status: 404 });
    }
    throw error;
  }
}

