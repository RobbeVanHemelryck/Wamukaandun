"use client";

import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";

type Clothing = {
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

type Outfit = {
  id: number;
  userId: number;
  description: string;
  imageKeys: string[];
  createdAt: string;
  clothes: Clothing[];
};

type User = {
  id: number;
  name: string;
  profileImageKey: string | null;
  createdAt: string;
};

type ClothingDialogState = {
  item: Clothing | null;
  expanded: boolean;
};

type OutfitDialogState = {
  item: Outfit | null;
  expanded: boolean;
};

type ClothingDraft = {
  type: string;
  brand: string;
  description: string;
};

type ClothingSaveContext = {
  id: number | null;
  imageKey: string | null;
  uploadedFile?: File;
  uploadedKey?: string;
};

type OutfitSaveContext = {
  id: number | null;
  uploadedFiles: Map<File, string>;
};

const TYPES = [
  "T-shirt",
  "Broek",
  "Short",
  "Pull",
  "Hoodie",
  "Jas",
  "Hemd",
  "Schoenen",
  "Accessoire",
  "Andere",
];

const IMAGE_ACCEPT = "image/*,.heic,.heif";
const mediaUrl = (key: string) => `/api/media/${encodeURIComponent(key)}`;
const EQUAL_COLUMN_LAYOUT: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 10,
  alignItems: "stretch",
};
const clothingLabel = (item: Clothing) =>
  [item.type.trim(), item.brand.trim()].filter(Boolean).join(" · ") ||
  "Kledingstuk";
const STORAGE_KEYS = {
  selectedUser: "wamukaandun:selected-user",
  gridSize: "wamukaandun:grid-size",
} as const;
const LEGACY_STORAGE_KEYS = {
  selectedUser: "wamukandun:selected-user",
  gridSize: "wamukandun:grid-size",
} as const;

export default function WardrobeApp() {
  const [view, setView] = useState<"clothes" | "outfits">("clothes");
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [newUserName, setNewUserName] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [clothingDialog, setClothingDialog] =
    useState<ClothingDialogState | null>(null);
  const [outfitDialog, setOutfitDialog] = useState<OutfitDialogState | null>(null);
  const [controls, setControls] = useState<"search" | "filter" | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("Alle types");
  const [sort, setSort] = useState("nieuwste");
  const [selectedClothing, setSelectedClothing] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gridSize, setGridSize] = useState(4);

  const [clothingPhoto, setClothingPhoto] = useState<File | null>(null);
  const [clothingDraft, setClothingDraft] = useState<ClothingDraft>({
    type: TYPES[0],
    brand: "",
    description: "",
  });
  const [clothingSaveStatus, setClothingSaveStatus] = useState("");
  const [outfitPhotos, setOutfitPhotos] = useState<File[]>([]);
  const [existingOutfitImages, setExistingOutfitImages] = useState<string[]>([]);
  const [outfitDescription, setOutfitDescription] = useState("");
  const [outfitSaveStatus, setOutfitSaveStatus] = useState("");
  const [outfitCategory, setOutfitCategory] = useState("Alle");
  const [taggedClothingIds, setTaggedClothingIds] = useState<number[]>([]);
  const clothingSaveContext = useRef<ClothingSaveContext | null>(null);
  const outfitSaveContext = useRef<OutfitSaveContext | null>(null);
  const clothingSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const outfitSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clothingSaveChain = useRef(Promise.resolve());
  const outfitSaveChain = useRef(Promise.resolve());

  const load = async () => {
    try {
      const [clothesResponse, outfitsResponse, usersResponse] = await Promise.all([
        fetch("/api/clothes"),
        fetch("/api/outfits"),
        fetch("/api/users"),
      ]);
      if (!clothesResponse.ok || !outfitsResponse.ok || !usersResponse.ok) {
        throw new Error();
      }
      const loadedUsers = ((await usersResponse.json()).users ?? []) as User[];
      setClothes((await clothesResponse.json()).clothes);
      setOutfits((await outfitsResponse.json()).outfits);
      setUsers(loadedUsers);
      setSelectedUserId((current) => {
        if (current && loadedUsers.some((user) => user.id === current)) {
          return current;
        }
        const stored = Number(
          window.localStorage.getItem(STORAGE_KEYS.selectedUser) ??
            window.localStorage.getItem(LEGACY_STORAGE_KEYS.selectedUser),
        );
        return loadedUsers.some((user) => user.id === stored)
          ? stored
          : loadedUsers[0]?.id ?? null;
      });
      setError("");
    } catch {
      setError("Je garderobe kon niet geladen worden. Probeer opnieuw.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  useEffect(() => {
    const stored = Number(
      window.localStorage.getItem(STORAGE_KEYS.gridSize) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEYS.gridSize),
    );
    if (Number.isInteger(stored) && stored >= 2 && stored <= 6) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGridSize(stored);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.gridSize, String(gridSize));
  }, [gridSize]);

  useEffect(() => {
    if (selectedUserId) {
      window.localStorage.setItem(
        STORAGE_KEYS.selectedUser,
        String(selectedUserId),
      );
    }
  }, [selectedUserId]);

  const selectedUser =
    users.find((user) => user.id === selectedUserId) ?? null;
  const userClothes = useMemo(
    () => clothes.filter((item) => item.userId === selectedUserId),
    [clothes, selectedUserId],
  );

  const visibleClothes = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return userClothes
      .filter((item) => typeFilter === "Alle types" || item.type === typeFilter)
      .filter(
        (item) =>
          !normalized ||
          [item.brand, item.type, item.description].some((value) =>
            value.toLowerCase().includes(normalized),
          ),
      )
      .sort((a, b) => {
        if (sort === "type") return a.type.localeCompare(b.type);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [query, sort, typeFilter, userClothes]);

  const visibleOutfits = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return outfits
      .filter((outfit) => outfit.userId === selectedUserId)
      .filter((outfit) => {
      const matchesClothing =
        !selectedClothing ||
        outfit.clothes.some((item) => item.id === selectedClothing);
      const matchesQuery =
        !normalized ||
        outfit.description.toLowerCase().includes(normalized) ||
        outfit.clothes.some((item) =>
          [item.brand, item.type].some((value) =>
            value.toLowerCase().includes(normalized),
          ),
        );
        return matchesClothing && matchesQuery;
      });
  }, [outfits, query, selectedClothing, selectedUserId]);

  const clothingGroups = useMemo(() => {
    const categories = [
      ...TYPES,
      ...Array.from(
        new Set(
          visibleClothes
            .map((item) => item.type)
            .filter((type) => !TYPES.includes(type)),
        ),
      ).sort(),
    ];
    return categories
      .map((category) => ({
        category,
        items: visibleClothes.filter((item) => item.type === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [visibleClothes]);

  const relatedOutfits = clothingDialog?.item
    ? outfits.filter((outfit) =>
        outfit.clothes.some((item) => item.id === clothingDialog.item!.id),
      )
    : [];

  const outfitCategories = [
    "Alle",
    ...Array.from(new Set(userClothes.map((item) => item.type))).sort(),
  ];

  const tagPickerClothes =
    outfitCategory === "Alle"
      ? userClothes
      : userClothes.filter((item) => item.type === outfitCategory);
  const taggedClothes = userClothes.filter((item) =>
    taggedClothingIds.includes(item.id),
  );

  const upload = async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/media", { method: "POST", body });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data.key as string;
  };

  const selectUser = (userId: number) => {
    setSelectedUserId(userId);
    setSelectedClothing(null);
    setQuery("");
    setTypeFilter("Alle types");
    closeClothingDialog();
    closeOutfitDialog();
  };

  const createUser = async () => {
    if (!newUserName.trim()) return;
    const response = await fetch("/api/users", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: newUserName }),
    });
    const data = await response.json();
    if (!response.ok) return setError(data.error || "Gebruiker toevoegen lukte niet.");
    setUsers((current) =>
      [...current, data.user as User].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setNewUserName("");
    selectUser(data.user.id);
  };

  const updateProfilePicture = async (file: File) => {
    if (!selectedUser) return;
    setProfileBusy(true);
    try {
      const profileImageKey = await upload(file);
      const response = await fetch("/api/users", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: selectedUser.id, profileImageKey }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setUsers((current) =>
        current.map((user) =>
          user.id === data.user.id ? (data.user as User) : user,
        ),
      );
    } catch {
      setError("De profielfoto kon niet opgeslagen worden.");
    } finally {
      setProfileBusy(false);
    }
  };

  const openClothingDialog = (item: Clothing | null = null) => {
    setClothingPhoto(null);
    setClothingDraft({
      type: item?.type ?? TYPES[0],
      brand: item?.brand ?? "",
      description: item?.description ?? "",
    });
    setClothingSaveStatus("");
    clothingSaveContext.current = {
      id: item?.id ?? null,
      imageKey: item?.imageKey ?? null,
    };
    setClothingDialog({ item, expanded: Boolean(item) });
  };

  const openOutfitDialog = (item: Outfit | null = null) => {
    setOutfitPhotos([]);
    setExistingOutfitImages(item?.imageKeys ?? []);
    setOutfitDescription(item?.description ?? "");
    setOutfitSaveStatus("");
    setOutfitCategory("Alle");
    setTaggedClothingIds(item?.clothes.map((clothing) => clothing.id) ?? []);
    outfitSaveContext.current = {
      id: item?.id ?? null,
      uploadedFiles: new Map(),
    };
    setOutfitDialog({ item, expanded: Boolean(item) });
  };

  const closeClothingDialog = () => {
    setClothingDialog(null);
    setClothingPhoto(null);
  };

  const closeOutfitDialog = () => {
    setOutfitDialog(null);
    setOutfitPhotos([]);
    setExistingOutfitImages([]);
  };

  const persistClothing = (
    draft: ClothingDraft,
    photo: File | null,
    context: ClothingSaveContext,
    closeAfterSave = false,
  ) => {
    if (!context.imageKey && !photo) {
      setError("Een foto is verplicht.");
      return;
    }
    if (clothingSaveContext.current === context) setClothingSaveStatus("Opslaan…");
    clothingSaveChain.current = clothingSaveChain.current
      .catch(() => undefined)
      .then(async () => {
        try {
          let imageKey = context.imageKey;
          if (photo) {
            if (context.uploadedFile === photo && context.uploadedKey) {
              imageKey = context.uploadedKey;
            } else {
              imageKey = await upload(photo);
              context.uploadedFile = photo;
              context.uploadedKey = imageKey;
            }
          }
          const response = await fetch("/api/clothes", {
            method: context.id ? "PATCH" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              id: context.id,
              userId: selectedUserId,
              imageKey,
              ...draft,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          context.id = data.item.id;
          context.imageKey = data.item.imageKey;
          if (clothingSaveContext.current === context) {
            if (closeAfterSave) {
              closeClothingDialog();
            } else {
              setClothingDialog((current) =>
                current ? { ...current, item: data.item as Clothing } : current,
              );
              setClothingPhoto((current) => (current === photo ? null : current));
              setClothingSaveStatus("Opgeslagen");
            }
          }
          await load();
        } catch {
          if (clothingSaveContext.current === context) {
            setClothingSaveStatus("Niet opgeslagen");
            setError("Het kledingstuk kon niet opgeslagen worden.");
          }
        }
      });
  };

  const scheduleClothingSave = (
    draft: ClothingDraft,
    photo: File | null,
    delay = 450,
  ) => {
    const context = clothingSaveContext.current;
    if (!context?.id) return;
    if (clothingSaveTimer.current) clearTimeout(clothingSaveTimer.current);
    clothingSaveTimer.current = setTimeout(
      () => persistClothing(draft, photo, context),
      delay,
    );
  };

  const persistOutfit = (
    description: string,
    existingImages: string[],
    newPhotos: File[],
    clothingIds: number[],
    context: OutfitSaveContext,
    closeAfterSave = false,
  ) => {
    if (!existingImages.length && !newPhotos.length) {
      setError("Maak of kies minstens één outfitfoto.");
      return;
    }
    if (outfitSaveContext.current === context) setOutfitSaveStatus("Opslaan…");
    outfitSaveChain.current = outfitSaveChain.current
      .catch(() => undefined)
      .then(async () => {
        try {
          const uploadedKeys = await Promise.all(
            newPhotos.map(async (photo) => {
              const cached = context.uploadedFiles.get(photo);
              if (cached) return cached;
              const key = await upload(photo);
              context.uploadedFiles.set(photo, key);
              return key;
            }),
          );
          const imageKeys = [...new Set([...existingImages, ...uploadedKeys])];
          const response = await fetch("/api/outfits", {
            method: context.id ? "PATCH" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              id: context.id,
              userId: selectedUserId,
              imageKeys,
              description,
              clothingIds,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error);
          context.id = data.outfit.id;
          if (outfitSaveContext.current === context) {
            if (closeAfterSave) {
              closeOutfitDialog();
            } else {
              const item: Outfit = {
                ...data.outfit,
                clothes: clothes.filter((item) =>
                  data.outfit.clothingIds.includes(item.id),
                ),
              };
              setOutfitDialog((current) =>
                current ? { ...current, item } : current,
              );
              setExistingOutfitImages(data.outfit.imageKeys);
              setOutfitPhotos((current) =>
                current.filter((photo) => !newPhotos.includes(photo)),
              );
              setOutfitSaveStatus("Opgeslagen");
            }
          }
          await load();
        } catch {
          if (outfitSaveContext.current === context) {
            setOutfitSaveStatus("Niet opgeslagen");
            setError("De outfit kon niet opgeslagen worden.");
          }
        }
      });
  };

  const scheduleOutfitSave = (
    description: string,
    existingImages: string[],
    newPhotos: File[],
    clothingIds: number[],
    delay = 450,
  ) => {
    const context = outfitSaveContext.current;
    if (!context?.id) return;
    if (outfitSaveTimer.current) clearTimeout(outfitSaveTimer.current);
    outfitSaveTimer.current = setTimeout(
      () =>
        persistOutfit(
          description,
          existingImages,
          newPhotos,
          clothingIds,
          context,
        ),
      delay,
    );
  };

  const toggleTaggedClothing = (id: number) => {
    const nextIds = taggedClothingIds.includes(id)
      ? taggedClothingIds.filter((clothingId) => clothingId !== id)
      : [...taggedClothingIds, id];
    setTaggedClothingIds(nextIds);
    scheduleOutfitSave(
      outfitDescription,
      existingOutfitImages,
      outfitPhotos,
      nextIds,
      0,
    );
  };

  const saveNewClothing = () => {
    const context = clothingSaveContext.current;
    if (!context || context.id) return;
    persistClothing(clothingDraft, clothingPhoto, context, true);
  };

  const saveNewOutfit = () => {
    const context = outfitSaveContext.current;
    if (!context || context.id) return;
    persistOutfit(
      outfitDescription,
      existingOutfitImages,
      outfitPhotos,
      taggedClothingIds,
      context,
      true,
    );
  };

  const updateClothingDraft = (patch: Partial<ClothingDraft>, delay = 450) => {
    const nextDraft = { ...clothingDraft, ...patch };
    setClothingDraft(nextDraft);
    scheduleClothingSave(nextDraft, clothingPhoto, delay);
  };

  const updateOutfitDescription = (description: string, delay = 450) => {
    setOutfitDescription(description);
    scheduleOutfitSave(
      description,
      existingOutfitImages,
      outfitPhotos,
      taggedClothingIds,
      delay,
    );
  };

  const removeExistingOutfitImage = (imageKey: string) => {
    if (existingOutfitImages.length + outfitPhotos.length <= 1) {
      return setError("Een outfit moet minstens één foto behouden.");
    }
    const nextImages = existingOutfitImages.filter((key) => key !== imageKey);
    setExistingOutfitImages(nextImages);
    scheduleOutfitSave(
      outfitDescription,
      nextImages,
      outfitPhotos,
      taggedClothingIds,
      0,
    );
  };

  const removeNewOutfitPhoto = (index: number) => {
    if (
      outfitSaveContext.current?.id &&
      existingOutfitImages.length + outfitPhotos.length <= 1
    ) {
      return setError("Een outfit moet minstens één foto behouden.");
    }
    const nextPhotos = outfitPhotos.filter(
      (_, fileIndex) => fileIndex !== index,
    );
    setOutfitPhotos(nextPhotos);
    scheduleOutfitSave(
      outfitDescription,
      existingOutfitImages,
      nextPhotos,
      taggedClothingIds,
      0,
    );
  };

  const toggleDeprecated = async (item: Clothing) => {
    const response = await fetch("/api/clothes", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: item.id, deprecated: !item.deprecated }),
    });
    if (!response.ok) return setError("De status kon niet aangepast worden.");
    closeClothingDialog();
    await load();
  };

  const remove = async (kind: "clothes" | "outfits", id: number) => {
    if (!window.confirm("Weet je zeker dat je dit definitief wilt verwijderen?")) {
      return;
    }
    const response = await fetch(`/api/${kind}?id=${id}`, { method: "DELETE" });
    if (!response.ok) return setError("Verwijderen lukte niet.");
    closeClothingDialog();
    closeOutfitDialog();
    await load();
  };

  const switchView = (nextView: "clothes" | "outfits") => {
    setView(nextView);
    setControls(null);
    setQuery("");
  };

  return (
    <main
      className="app-shell"
      style={{ "--grid-columns": gridSize } as CSSProperties}
    >
      <header className="topbar">
        <div className="topbar-brand">
          <a className="wordmark" href="#" aria-label="Wamukaandun home">
            Wamukaandun<span>.</span>
          </a>
          <button
            type="button"
            className="avatar-button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Instellingen openen"
          >
            {selectedUser?.profileImageKey ? (
              <img
                src={mediaUrl(selectedUser.profileImageKey)}
                alt={selectedUser.name}
              />
            ) : (
              <span aria-hidden="true">●</span>
            )}
          </button>
        </div>
        <div className="item-count">
          {view === "clothes"
            ? `${visibleClothes.length} stuks`
            : `${visibleOutfits.length} outfits`}
        </div>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button onClick={() => setError("")} aria-label="Melding sluiten">
            ×
          </button>
        </div>
      )}

      <section className="gallery" aria-label={view === "clothes" ? "Kleding" : "Outfits"}>
        {loading ? (
          <LoadingGrid />
        ) : view === "clothes" ? (
          visibleClothes.length ? (
            <div className="clothing-groups">
              {clothingGroups.map((group) => (
                <section className="clothing-group" key={group.category}>
                  <h2>{group.category}</h2>
                  <div className="photo-grid">
                    {group.items.map((item) => (
                      <button
                        className={`photo-tile ${
                          item.deprecated ? "deprecated" : ""
                        }`}
                        key={item.id}
                        onClick={() => openClothingDialog(item)}
                        aria-label={`${clothingLabel(item)} bekijken`}
                      >
                        <img
                          src={mediaUrl(item.imageKey)}
                          alt={clothingLabel(item)}
                        />
                        {item.deprecated && <span>Uit</span>}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Geen kleding gevonden"
              action="Voeg kleding toe"
              onClick={() => openClothingDialog()}
            />
          )
        ) : visibleOutfits.length ? (
          <div className="photo-grid">
            {visibleOutfits.map((outfit) => (
              <button
                className="photo-tile"
                key={outfit.id}
                onClick={() => openOutfitDialog(outfit)}
                aria-label={outfit.description || "Outfit bekijken"}
              >
                <img
                  src={mediaUrl(outfit.imageKeys[0])}
                  alt={outfit.description || "Opgeslagen outfit"}
                />
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Geen outfits gevonden"
            action="Voeg een outfit toe"
            onClick={() => openOutfitDialog()}
          />
        )}
      </section>

      {controls && (
        <section className="control-tray">
          {controls === "search" ? (
            <label className="tray-search">
              <span>⌕</span>
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  view === "clothes"
                    ? "Zoek merk of type"
                    : "Zoek outfit of kledingstuk"
                }
              />
              {query && <button onClick={() => setQuery("")}>Wis</button>}
            </label>
          ) : view === "clothes" ? (
            <div className="filter-controls">
              <label>
                Type
                <select
                  value={typeFilter}
                  onChange={(event) => setTypeFilter(event.target.value)}
                >
                  <option>Alle types</option>
                  {TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <label>
                Sorteer
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="nieuwste">Nieuwste</option>
                  <option value="type">Type</option>
                </select>
              </label>
            </div>
          ) : (
            <label className="outfit-select">
              Kledingstuk
              <select
                value={selectedClothing ?? ""}
                onChange={(event) =>
                  setSelectedClothing(
                    event.target.value ? Number(event.target.value) : null,
                  )
                }
              >
                <option value="">Alle kledingstukken</option>
                {userClothes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {clothingLabel(item)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}

      <nav className="bottom-dock" aria-label="Navigatie en acties">
        <div className="action-row">
          <button
            className={controls === "search" ? "active" : ""}
            onClick={() => setControls(controls === "search" ? null : "search")}
          >
            <span>⌕</span>
            Zoek
          </button>
          <button
            className={controls === "filter" ? "active" : ""}
            onClick={() => setControls(controls === "filter" ? null : "filter")}
          >
            <span>≡</span>
            Filter
          </button>
          <button
            className="primary-add"
            onClick={() =>
              view === "clothes" ? openClothingDialog() : openOutfitDialog()
            }
            aria-label={view === "clothes" ? "Kleding toevoegen" : "Outfit toevoegen"}
          >
            +
          </button>
          <button
            onClick={() => {
              setQuery("");
              setTypeFilter("Alle types");
              setSelectedClothing(null);
              setSort("nieuwste");
            }}
          >
            <span>↺</span>
            Reset
          </button>
          <div className="action-spacer" aria-hidden="true" />
        </div>
        <div className="page-row">
          <button
            className={view === "clothes" ? "active" : ""}
            onClick={() => switchView("clothes")}
          >
            Kleding
          </button>
          <button
            className={view === "outfits" ? "active" : ""}
            onClick={() => switchView("outfits")}
          >
            Outfits
          </button>
        </div>
      </nav>

      {settingsOpen && (
        <Dialog onClose={() => setSettingsOpen(false)} elevated>
          <section className="settings-dialog">
            <header className="settings-heading">
              <p className="detail-type">INSTELLINGEN</p>
              <h2>Persoonlijk & weergave</h2>
            </header>
            <div className="settings-stack">
              <section className="settings-card">
                <div className="settings-card-heading">
                  <div>
                    <h3>Gebruiker</h3>
                    <p>Kies welke garderobe je bekijkt.</p>
                  </div>
                </div>
                <select
                  className="user-select"
                  value={selectedUserId ?? ""}
                  onChange={(event) => selectUser(Number(event.target.value))}
                >
                  {users.map((user) => (
                    <option value={user.id} key={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                {selectedUser && (
                  <div className="profile-picture-setting">
                    <div className="settings-avatar">
                      {selectedUser.profileImageKey ? (
                        <img
                          src={mediaUrl(selectedUser.profileImageKey)}
                          alt={selectedUser.name}
                        />
                      ) : (
                        <span aria-hidden="true">●</span>
                      )}
                    </div>
                    <div className="profile-picture-copy">
                      <strong>{selectedUser.name}</strong>
                      <span>Profielfoto</span>
                      <label className="profile-upload-button">
                        <input
                          hidden
                          type="file"
                          accept={IMAGE_ACCEPT}
                          disabled={profileBusy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void updateProfilePicture(file);
                            event.target.value = "";
                          }}
                        />
                        {profileBusy ? "Uploaden…" : "Foto wijzigen"}
                      </label>
                    </div>
                  </div>
                )}
                <div className="new-user-row">
                  <input
                    value={newUserName}
                    onChange={(event) => setNewUserName(event.target.value)}
                    placeholder="Nieuwe gebruiker"
                  />
                  <button
                    type="button"
                    onClick={() => void createUser()}
                    disabled={!newUserName.trim()}
                  >
                    Toevoegen
                  </button>
                </div>
              </section>

              <section className="settings-card">
                <div className="settings-card-heading">
                  <div>
                    <h3>Rastergrootte</h3>
                    <p>Aantal items per rij.</p>
                  </div>
                  <strong>{gridSize}</strong>
                </div>
                <div className="grid-size-options">
                  {[2, 3, 4, 5, 6].map((size) => (
                    <button
                      type="button"
                      className={gridSize === size ? "active" : ""}
                      key={size}
                      onClick={() => setGridSize(size)}
                      aria-pressed={gridSize === size}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </section>
        </Dialog>
      )}

      {clothingDialog && (
        <Dialog
          onClose={closeClothingDialog}
          elevated={Boolean(outfitDialog)}
        >
          <div className="entity-form">
            <PopupTitle
              eyebrow={clothingDialog.item ? "KLEDINGSTUK" : "NIEUW KLEDINGSTUK"}
              title={
                clothingDraft.brand.trim()
                  ? `${clothingDraft.type} · ${clothingDraft.brand.trim()}`
                  : clothingDraft.type
              }
              expanded={clothingDialog.expanded}
              status={clothingSaveStatus}
              saveAction={
                !clothingDialog.item ? (
                  <button
                    type="button"
                    className="new-save-button"
                    onClick={saveNewClothing}
                    disabled={clothingSaveStatus === "Opslaan…"}
                  >
                    Opslaan
                  </button>
                ) : null
              }
              onToggle={() =>
                setClothingDialog((current) =>
                  current ? { ...current, expanded: !current.expanded } : current,
                )
              }
              photoInput={
                <PhotoAction
                  multiple={false}
                  onFiles={(files) => {
                    const photo = files[0] ?? null;
                    setClothingPhoto(photo);
                    scheduleClothingSave(clothingDraft, photo, 0);
                  }}
                />
              }
            />

            {(clothingDialog.item || clothingPhoto) && (
              <ClothingPhotoViewer
                expanded={clothingDialog.expanded}
                file={clothingPhoto}
                item={clothingDialog.item}
              />
            )}

            <div className="entity-fields">
              <div className="clothing-details" style={EQUAL_COLUMN_LAYOUT}>
                <label className="clothing-description" style={{ minWidth: 0 }}>
                  Beschrijving
                  <textarea
                    name="description"
                    rows={3}
                    value={clothingDraft.description}
                    onChange={(event) =>
                      updateClothingDraft({ description: event.target.value })
                    }
                    onBlur={() =>
                      scheduleClothingSave(clothingDraft, clothingPhoto, 0)
                    }
                    placeholder="Pasvorm, materiaal, kleur…"
                  />
                </label>
                <div className="clothing-meta-fields" style={{ minWidth: 0 }}>
                  <label>
                    Type
                    <select
                      name="type"
                      value={clothingDraft.type}
                      onChange={(event) =>
                        updateClothingDraft({ type: event.target.value }, 0)
                      }
                    >
                      {TYPES.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Merk
                    <input
                      name="brand"
                      value={clothingDraft.brand}
                      onChange={(event) =>
                        updateClothingDraft({ brand: event.target.value })
                      }
                      onBlur={() =>
                        scheduleClothingSave(clothingDraft, clothingPhoto, 0)
                      }
                      placeholder="bv. COS"
                    />
                  </label>
                </div>
              </div>

              {clothingDialog.item && clothingDialog.expanded && (
                <section className="related-section">
                  <div className="related-heading">
                    <h3>Outfits met dit stuk</h3>
                    <span>{relatedOutfits.length}</span>
                  </div>
                  {relatedOutfits.length ? (
                    <div className="related-grid">
                      {relatedOutfits.map((outfit) => (
                        <button
                          type="button"
                          key={outfit.id}
                          onClick={() => {
                            closeClothingDialog();
                            openOutfitDialog(outfit);
                          }}
                        >
                          <img
                            src={mediaUrl(outfit.imageKeys[0])}
                            alt={outfit.description || "Outfit"}
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="no-related">Nog geen outfits met dit kledingstuk.</p>
                  )}
                </section>
              )}

              <div className="editor-actions">
                {clothingDialog.item && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleDeprecated(clothingDialog.item!)}
                    >
                      {clothingDialog.item.deprecated
                        ? "Terug in rotatie"
                        : "Uit rotatie"}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => remove("clothes", clothingDialog.item!.id)}
                    >
                      Verwijder
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {outfitDialog && (
        <Dialog
          onClose={closeOutfitDialog}
        >
          <div className="entity-form">
            <PopupTitle
              eyebrow={outfitDialog.item ? "OUTFIT" : "NIEUWE OUTFIT"}
              title={outfitDescription || "Leg je outfit vast"}
              expanded={outfitDialog.expanded}
              expandedLabel="View"
              status={outfitSaveStatus}
              saveAction={
                !outfitDialog.item ? (
                  <button
                    type="button"
                    className="new-save-button"
                    onClick={saveNewOutfit}
                    disabled={outfitSaveStatus === "Opslaan…"}
                  >
                    Opslaan
                  </button>
                ) : null
              }
              onToggle={() =>
                setOutfitDialog((current) =>
                  current ? { ...current, expanded: !current.expanded } : current,
                )
              }
              photoInput={
                <PhotoAction
                  multiple
                  onFiles={(files) => {
                    const nextPhotos = [...outfitPhotos, ...files];
                    setOutfitPhotos(nextPhotos);
                    scheduleOutfitSave(
                      outfitDescription,
                      existingOutfitImages,
                      nextPhotos,
                      taggedClothingIds,
                      0,
                    );
                  }}
                />
              }
            />

            {(existingOutfitImages.length > 0 || outfitPhotos.length > 0) && (
              <OutfitPhotoEditor
                expanded={outfitDialog.expanded}
                existingImages={existingOutfitImages}
                newPhotos={outfitPhotos}
                onRemoveExisting={removeExistingOutfitImage}
                onRemoveNew={removeNewOutfitPhoto}
              />
            )}

            <div className="entity-fields">
              <div className="outfit-summary" style={EQUAL_COLUMN_LAYOUT}>
                <label className="outfit-description">
                  Beschrijving
                  <textarea
                    name="description"
                    rows={3}
                    value={outfitDescription}
                    onChange={(event) =>
                      updateOutfitDescription(event.target.value)
                    }
                    onBlur={() => updateOutfitDescription(outfitDescription, 0)}
                    placeholder="Waar droeg je deze look?"
                  />
                </label>
                <section className="used-clothes" aria-label="Gebruikte kleding">
                  <p>Gebruikte kleding</p>
                  {taggedClothes.length ? (
                    <div className="used-clothes-strip">
                      {taggedClothes.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          style={{ flex: "0 0 29%" }}
                          onClick={() => openClothingDialog(item)}
                          aria-label={`${clothingLabel(item)} bekijken`}
                        >
                          <img
                            src={mediaUrl(item.imageKey)}
                            alt={clothingLabel(item)}
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="no-used-clothes">Nog geen</span>
                  )}
                </section>
              </div>

              <fieldset className="tag-fieldset">
                <legend>
                  Tag kledingstukken
                  <span>{taggedClothingIds.length} geselecteerd</span>
                </legend>
                <div className="visual-tag-picker">
                  <div className="category-rail">
                    {outfitCategories.map((category) => (
                      <button
                        type="button"
                        className={outfitCategory === category ? "active" : ""}
                        key={category}
                        onClick={() => setOutfitCategory(category)}
                      >
                        {category}
                      </button>
                    ))}
                  </div>
                  <div className="tag-photo-grid">
                    {tagPickerClothes.map((item) => {
                      const selected = taggedClothingIds.includes(item.id);
                      return (
                        <div
                          className={`${selected ? "selected" : ""} ${
                            item.deprecated ? "deprecated" : ""
                          }`}
                          key={item.id}
                        >
                          <button
                            type="button"
                            className="tag-photo-open"
                            onClick={() => openClothingDialog(item)}
                            aria-label={`${clothingLabel(item)} bekijken`}
                          >
                            <img
                              src={mediaUrl(item.imageKey)}
                              alt={clothingLabel(item)}
                            />
                          </button>
                          <button
                            type="button"
                            className="tag-toggle"
                            onClick={() => toggleTaggedClothing(item.id)}
                            aria-label={`${clothingLabel(item)} ${
                              selected ? "verwijderen uit outfit" : "toevoegen aan outfit"
                            }`}
                            aria-pressed={selected}
                          >
                            {selected ? "−" : "+"}
                          </button>
                        </div>
                      );
                    })}
                    {!tagPickerClothes.length && (
                      <p className="empty-category">Geen kleding in deze categorie.</p>
                    )}
                  </div>
                </div>
              </fieldset>

              <div className="editor-actions">
                {outfitDialog.item && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => remove("outfits", outfitDialog.item!.id)}
                  >
                    Verwijder outfit
                  </button>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  );
}

function Dialog({
  children,
  onClose,
  elevated = false,
}: {
  children: React.ReactNode;
  onClose: () => void;
  elevated?: boolean;
}) {
  return (
    <div
      className={`dialog-backdrop ${elevated ? "elevated" : ""}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="dialog" role="dialog" aria-modal="true">
        {children}
      </section>
    </div>
  );
}

function PopupTitle({
  eyebrow,
  title,
  expanded,
  expandedLabel = "Foto",
  status,
  saveAction,
  onToggle,
  photoInput,
}: {
  eyebrow: string;
  title: string;
  expanded: boolean;
  expandedLabel?: string;
  status?: string;
  saveAction?: React.ReactNode;
  onToggle: () => void;
  photoInput: React.ReactNode;
}) {
  return (
    <header className="popup-title-row">
      <div>
        <p className="detail-type">{eyebrow}</p>
        <h2>{title}</h2>
        {status && <span className="autosave-status">{status}</span>}
      </div>
      <div className="popup-title-actions">
        {photoInput}
        <button
          type="button"
          className="mode-toggle"
          onClick={onToggle}
          aria-label={expanded ? "Compacte weergave" : "Foto's groot weergeven"}
        >
          <span>{expanded ? "⊟" : "⊞"}</span>
          {expanded ? "Compact" : expandedLabel}
        </button>
        {saveAction}
      </div>
    </header>
  );
}

function PhotoAction({
  multiple,
  onFiles,
}: {
  multiple: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label className="title-photo-action">
      <input
        type="file"
        accept={IMAGE_ACCEPT}
        capture="environment"
        multiple={multiple}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <span>◎</span>
      Foto
    </label>
  );
}

function EditablePhoto({
  children,
  cover,
  onRemove,
}: {
  children: React.ReactNode;
  cover: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="editable-photo">
      {children}
      {cover && <span>Cover</span>}
      <button
        type="button"
        className="photo-remove"
        onClick={onRemove}
        aria-label="Foto verwijderen"
      >
        ×
      </button>
    </div>
  );
}

function ClothingPhotoViewer({
  expanded,
  file,
  item,
}: {
  expanded: boolean;
  file: File | null;
  item: Clothing | null;
}) {
  const fileSource = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  useEffect(() => {
    return () => {
      if (fileSource) URL.revokeObjectURL(fileSource);
    };
  }, [fileSource]);

  const source = fileSource ?? (item ? mediaUrl(item.imageKey) : "");
  const alt = file ? "Nieuwe kledingfoto" : item?.name || "Kledingfoto";

  return (
    <div
      className={expanded ? "expanded-single-photo" : "compact-photo-preview"}
    >
      <PinchZoomImage src={source} alt={alt} />
    </div>
  );
}

function OutfitPhotoEditor({
  expanded,
  existingImages,
  newPhotos,
  onRemoveExisting,
  onRemoveNew,
}: {
  expanded: boolean;
  existingImages: string[];
  newPhotos: File[];
  onRemoveExisting: (imageKey: string) => void;
  onRemoveNew: (index: number) => void;
}) {
  const newPhotoUrls = useMemo(
    () => newPhotos.map((file) => URL.createObjectURL(file)),
    [newPhotos],
  );

  useEffect(
    () => () => newPhotoUrls.forEach((source) => URL.revokeObjectURL(source)),
    [newPhotoUrls],
  );

  const photos = [
    ...existingImages.map((imageKey, index) => ({
      id: imageKey,
      source: mediaUrl(imageKey),
      alt: `Outfitfoto ${index + 1}`,
      remove: () => onRemoveExisting(imageKey),
    })),
    ...newPhotos.map((file, index) => ({
      id: `${file.name}-${file.lastModified}-${index}`,
      source: newPhotoUrls[index],
      alt: `Nieuwe outfitfoto ${existingImages.length + index + 1}`,
      remove: () => onRemoveNew(index),
    })),
  ];

  return (
    <div
      className={
        expanded ? "expanded-outfit-photos" : "compact-outfit-photos"
      }
    >
      {photos.map((photo, index) => (
        <EditablePhoto
          key={photo.id}
          cover={index === 0}
          onRemove={photo.remove}
        >
          <PinchZoomImage src={photo.source} alt={photo.alt} />
        </EditablePhoto>
      ))}
    </div>
  );
}

function PinchZoomImage({ src, alt }: { src: string; alt: string }) {
  const [scale, setScale] = useState(1);
  const [isPinching, setIsPinching] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const startDistance = useRef(0);
  const pinching = useRef(false);

  const resetZoom = () => {
    pinching.current = false;
    startDistance.current = 0;
    setIsPinching(false);
    setScale(1);
  };

  const updatePointer = (event: React.PointerEvent<HTMLImageElement>) => {
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const pointerDistance = () => {
    const [first, second] = Array.from(pointers.current.values());
    return first && second
      ? Math.hypot(second.x - first.x, second.y - first.y)
      : 0;
  };

  const finishPointer = (event: React.PointerEvent<HTMLImageElement>) => {
    pointers.current.delete(event.pointerId);
    if (pinching.current) resetZoom();
  };

  return (
    <img
      className={`pinch-zoom-image ${isPinching ? "pinching" : ""}`}
      src={src}
      alt={alt}
      draggable={false}
      style={{ transform: `scale(${scale})` }}
      onPointerDown={(event) => {
        updatePointer(event);
        if (pointers.current.size === 2) {
          startDistance.current = pointerDistance();
          pinching.current = true;
          setIsPinching(true);
          for (const pointerId of pointers.current.keys()) {
            event.currentTarget.setPointerCapture(pointerId);
          }
        }
      }}
      onPointerMove={(event) => {
        if (!pointers.current.has(event.pointerId)) return;
        updatePointer(event);
        if (!pinching.current || pointers.current.size !== 2) return;
        event.preventDefault();
        event.stopPropagation();
        const nextScale = pointerDistance() / Math.max(1, startDistance.current);
        setScale(Math.min(4, Math.max(0.65, nextScale)));
      }}
      onPointerUp={finishPointer}
      onPointerCancel={finishPointer}
      onLostPointerCapture={finishPointer}
    />
  );
}

function EmptyState({
  title,
  action,
  onClick,
}: {
  title: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="empty-state">
      <p>{title}</p>
      <button onClick={onClick}>{action}</button>
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="photo-grid">
      {Array.from({ length: 12 }, (_, index) => (
        <div className="loading-tile" key={index} />
      ))}
    </div>
  );
}
