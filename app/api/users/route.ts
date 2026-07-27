import {
  nextId,
  readUsers,
  removeUpload,
  updateDatabase,
  type User,
} from "../../../lib/json-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const users = await readUsers();
  users.sort((a, b) => a.name.localeCompare(b.name));
  return Response.json({ users });
}

export async function POST(request: Request) {
  const body = (await request.json()) as Partial<User>;
  if (!body.name?.trim()) {
    return Response.json(
      { error: "Geef de gebruiker een naam." },
      { status: 400 },
    );
  }
  const user = await updateDatabase(({ users }) => {
    const created: User = {
      id: nextId(users),
      name: body.name!.trim(),
      profileImageKey: body.profileImageKey ?? null,
      createdAt: new Date().toISOString(),
    };
    users.push(created);
    return created;
  });
  return Response.json({ user }, { status: 201 });
}

export async function PATCH(request: Request) {
  const body = (await request.json()) as Partial<User> & { id?: number };
  if (!body.id) {
    return Response.json({ error: "Ongeldige gebruiker." }, { status: 400 });
  }
  if (typeof body.name === "string" && !body.name.trim()) {
    return Response.json(
      { error: "De gebruikersnaam mag niet leeg zijn." },
      { status: 400 },
    );
  }
  const result = await updateDatabase(({ users }) => {
    const user = users.find((entry) => entry.id === body.id);
    if (!user) return null;
    const previousImageKey =
      typeof body.profileImageKey === "string" &&
      body.profileImageKey !== user.profileImageKey
        ? user.profileImageKey
        : null;
    if (typeof body.name === "string") user.name = body.name.trim();
    if (typeof body.profileImageKey === "string") {
      user.profileImageKey = body.profileImageKey;
    }
    return { user, previousImageKey };
  });
  if (!result) {
    return Response.json({ error: "Gebruiker niet gevonden." }, { status: 404 });
  }
  if (result.previousImageKey) await removeUpload(result.previousImageKey);
  return Response.json({ user: result.user });
}
