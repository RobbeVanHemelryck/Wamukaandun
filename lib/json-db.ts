import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type Clothing = {
  id: number;
  userId: number;
  name: string;
  type: string;
  brand: string;
  description: string;
  imageKey: string;
  deprecated: boolean;
  createdAt: string;
};

export type Outfit = {
  id: number;
  userId: number;
  description: string;
  imageKeys: string[];
  clothingIds: number[];
  createdAt: string;
};

export type User = {
  id: number;
  name: string;
  profileImageKey: string | null;
  createdAt: string;
};

type StoredClothing = Omit<Clothing, "userId"> & {
  userId?: number;
};

type StoredOutfit = Omit<Outfit, "imageKeys" | "userId"> & {
  imageKeys?: string[];
  imageKey?: string;
  userId?: number;
};

export const configDirectory =
  process.env.WAMUKAANDUN_CONFIG_DIR?.trim() ||
  process.env.WAMUKANDUN_CONFIG_DIR?.trim() ||
  "/config";
export const uploadsDirectory = path.join(configDirectory, "uploads");
const clothesFile = path.join(configDirectory, "clothes.json");
const outfitsFile = path.join(configDirectory, "outfits.json");
const usersFile = path.join(configDirectory, "users.json");

let mutationQueue: Promise<unknown> = Promise.resolve();
let defaultUserInitialization: Promise<void> | null = null;

async function ensureConfig() {
  await mkdir(uploadsDirectory, { recursive: true });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  await ensureConfig();
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return fallback;
  }
}

async function writeJson<T>(file: string, value: T) {
  await ensureConfig();
  const temporaryFile = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporaryFile, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  try {
    await rename(temporaryFile, file);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "EEXIST" && code !== "EPERM") throw error;
    await unlink(file);
    await rename(temporaryFile, file);
  }
}

export async function readUsers(): Promise<User[]> {
  const users = await readJson<User[]>(usersFile, []);
  if (users.length) return users;
  defaultUserInitialization ??= (async () => {
    const current = await readJson<User[]>(usersFile, []);
    if (current.length) return;
    const defaultUser: User = {
      id: 1,
      name: "Standaard",
      profileImageKey: null,
      createdAt: new Date().toISOString(),
    };
    await writeJson(usersFile, [defaultUser]);
  })().finally(() => {
    defaultUserInitialization = null;
  });
  await defaultUserInitialization;
  return readJson<User[]>(usersFile, []);
}

export async function readClothes(): Promise<Clothing[]> {
  const [users, clothes] = await Promise.all([
    readUsers(),
    readJson<StoredClothing[]>(clothesFile, []),
  ]);
  const defaultUserId = users[0].id;
  return clothes.map((item) => ({
    ...item,
    userId: item.userId ?? defaultUserId,
  }));
}

export async function readOutfits(): Promise<Outfit[]> {
  const [users, outfits] = await Promise.all([
    readUsers(),
    readJson<StoredOutfit[]>(outfitsFile, []),
  ]);
  const defaultUserId = users[0].id;
  return outfits.map(({ imageKey, imageKeys, ...outfit }) => ({
    ...outfit,
    userId: outfit.userId ?? defaultUserId,
    imageKeys: imageKeys?.length ? imageKeys : imageKey ? [imageKey] : [],
  }));
}

export function updateDatabase<T>(
  mutation: (data: {
    users: User[];
    clothes: Clothing[];
    outfits: Outfit[];
  }) => Promise<T> | T,
): Promise<T> {
  const operation = mutationQueue.then(async () => {
    const [users, clothes, outfits] = await Promise.all([
      readUsers(),
      readClothes(),
      readOutfits(),
    ]);
    const result = await mutation({ users, clothes, outfits });
    await Promise.all([
      writeJson(usersFile, users),
      writeJson(clothesFile, clothes),
      writeJson(outfitsFile, outfits),
    ]);
    return result;
  });
  mutationQueue = operation.catch(() => undefined);
  return operation;
}

export function nextId(records: Array<{ id: number }>) {
  return records.reduce((highest, record) => Math.max(highest, record.id), 0) + 1;
}

export async function removeUpload(imageKey: string) {
  if (!/^[a-f0-9-]+\.[a-z0-9]+$/i.test(imageKey)) return;
  try {
    await unlink(path.join(uploadsDirectory, imageKey));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
