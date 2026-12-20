// IndexedDB + localStorage Persistent Store
// Schema v5: Games + Covers + Banners + Media Blobs + FGW Shared Media / Card Backs / Activities
const DB_NAME = 'LynGameDB';
const DB_VERSION = 5;
const GAMES_STORE = 'games';
const COVERS_STORE = 'customCovers';
const BANNERS_STORE = 'themeBanners';
const MEDIA_STORE = 'mediaBlobs';
const FGW_MEDIA_STORE = 'fgwMediaLibrary';
const FGW_CARDBACKS_STORE = 'fgwCardBacks';
const FGW_ACTIVITIES_STORE = 'fgwActivities';
const SCHEMA_VERSION = 5;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(GAMES_STORE)) db.createObjectStore(GAMES_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(COVERS_STORE)) db.createObjectStore(COVERS_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(BANNERS_STORE)) db.createObjectStore(BANNERS_STORE, { keyPath: 'themeId' });
      if (!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FGW_MEDIA_STORE)) db.createObjectStore(FGW_MEDIA_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FGW_CARDBACKS_STORE)) db.createObjectStore(FGW_CARDBACKS_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FGW_ACTIVITIES_STORE)) db.createObjectStore(FGW_ACTIVITIES_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

async function getAllFrom(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function putInto(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFrom(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* =========================================================
   LAUNCHER GAMES
   ========================================================= */
const DEFAULT_SAMPLE_GAME = {
  id: 'sample-frozen-shell',
  moduleType: 'sampleShell',
  title: 'Module mẫu kiểm chứng',
  coverRef: { kind: 'builtin', id: 'cover-01-chest' },
  favorite: true,
  order: 0,
  updatedAt: Date.now(),
  config: { durationSeconds: 30, soundEnabled: true },
  items: [
    { id: 'i1', title: 'Mục nội dung 1', detail: 'Nội dung mẫu có thể chỉnh sửa, đảo thứ tự hoặc thêm mới.' },
    { id: 'i2', title: 'Mục nội dung 2', detail: 'Mỗi game tự lưu cấu hình & hình ảnh độc lập trong IndexedDB.' }
  ]
};

export async function getAllGames() {
  const list = await getAllFrom(GAMES_STORE);
  if (list.length === 0 && !localStorage.getItem('lyn_initialized_v1')) {
    await saveGame(DEFAULT_SAMPLE_GAME);
    localStorage.setItem('lyn_initialized_v1', 'true');
    return [DEFAULT_SAMPLE_GAME];
  }
  for (const g of list) {
    if (!g.coverRef && (g.coverImage === 'assets/frozen/card-sample-frozen.jpg' || g.coverImage === 'assets/crimson/card-crimson-eclipse.jpg')) {
      g.coverRef = { kind: 'builtin', id: 'cover-01-chest' };
      delete g.coverImage;
      await saveGame(g);
    }
  }
  return list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function saveGame(game) {
  return putInto(GAMES_STORE, { ...game, updatedAt: Date.now() });
}

export async function deleteGame(id) {
  return deleteFrom(GAMES_STORE, id);
}

export async function duplicateGame(id) {
  const games = await getAllGames();
  const src = games.find(g => g.id === id);
  if (!src) return null;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = `game-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  copy.title = `${src.title} (Bản sao)`;
  copy.order = games.length;
  copy.updatedAt = Date.now();
  await saveGame(copy);
  return copy;
}

/* =========================================================
   PERSONAL COVER LIBRARY
   ========================================================= */
export async function getAllCustomCovers() {
  const list = await getAllFrom(COVERS_STORE);
  return list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function saveCustomCover({ name, dataUrl }) {
  return putInto(COVERS_STORE, {
    id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name || 'Ảnh cá nhân',
    dataUrl,
    createdAt: Date.now()
  });
}

export async function getGamesUsingCustomCover(coverId) {
  const games = await getAllGames();
  return games.filter(g => g.coverRef?.kind === 'custom' && g.coverRef?.id === coverId);
}

export async function deleteCustomCover(coverId) {
  return deleteFrom(COVERS_STORE, coverId);
}

/* =========================================================
   PER-TEMPLATE HERO BANNERS
   ========================================================= */
export async function getAllThemeBanners() {
  const list = await getAllFrom(BANNERS_STORE);
  const map = {};
  for (const item of list) {
    if (Array.isArray(item.slides) && item.slides.length > 0) {
      map[item.themeId] = {
        slides: item.slides.slice(0, 3).map(s => ({
          url: s.url,
          focusX: typeof s.focusX === 'number' ? s.focusX : 50,
          focusY: typeof s.focusY === 'number' ? s.focusY : 46
        })),
        activeIndex: Number(item.activeIndex) || 0
      };
    } else if (Array.isArray(item.customImages)) {
      map[item.themeId] = {
        legacyCustomImages: item.customImages.slice(0, 2),
        activeIndex: Number(item.activeIndex) || 0
      };
    } else if (typeof item.dataUrl === 'string' && item.dataUrl) {
      map[item.themeId] = {
        slides: [{ url: item.dataUrl, focusX: 50, focusY: 46 }],
        activeIndex: 0
      };
    }
  }
  return map;
}

export async function saveThemeBannerState(themeId, state) {
  return putInto(BANNERS_STORE, {
    themeId,
    slides: (state.slides || []).slice(0, 3).map(s => ({
      url: s.url,
      focusX: typeof s.focusX === 'number' ? Math.round(s.focusX) : 50,
      focusY: typeof s.focusY === 'number' ? Math.round(s.focusY) : 46
    })),
    activeIndex: Number(state.activeIndex) || 0,
    updatedAt: Date.now()
  });
}

/* =========================================================
   MEDIA BLOBS
   ========================================================= */
export async function saveMediaBlob(blob, name = '') {
  const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await putInto(MEDIA_STORE, {
    id,
    blob,
    mimeType: blob.type || 'application/octet-stream',
    name,
    createdAt: Date.now()
  });
  return id;
}

export async function getMediaBlob(id) {
  if (!id) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const req = tx.objectStore(MEDIA_STORE).get(id);
    req.onsuccess = () => resolve(req.result?.blob || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMediaBlob(id) {
  if (!id) return;
  return deleteFrom(MEDIA_STORE, id);
}

/* =========================================================
   FGW SHARED MEDIA LIBRARY, CARD BACK LIBRARY & ACTIVITIES
   ========================================================= */
export const DEFAULT_CARD_BACKS = [
  { id: 'crimson', name: 'Crimson', isBuiltin: true, defaultName: 'Crimson', focusX: 50, focusY: 50, order: 0 },
  { id: 'crystal', name: 'Crystal', isBuiltin: true, defaultName: 'Crystal', focusX: 50, focusY: 50, order: 1 },
  { id: 'celestial', name: 'Celestial', isBuiltin: true, defaultName: 'Celestial', focusX: 50, focusY: 50, order: 2 }
];

export async function ensureFgwMigrated(legacyMediaItems = []) {
  // 1. Ensure 3 built-in card backs always exist with preserved internal IDs
  const existingBacks = await getAllFrom(FGW_CARDBACKS_STORE);
  const backIds = new Set(existingBacks.map(b => b.id));
  for (const def of DEFAULT_CARD_BACKS) {
    if (!backIds.has(def.id)) {
      await putInto(FGW_CARDBACKS_STORE, { ...def, updatedAt: Date.now() });
    }
  }

  // 2. Idempotent one-time migration of legacy mediaItems (never duplicates, never re-seeds after deletion)
  if (!localStorage.getItem('lyn_fgw_migrated_v5')) {
    const existingMedia = await getAllFrom(FGW_MEDIA_STORE);
    const existingIds = new Set(existingMedia.map(m => m.id));
    for (const item of legacyMediaItems) {
      if (item && item.id && !existingIds.has(item.id)) {
        await putInto(FGW_MEDIA_STORE, {
          ...item,
          createdAt: item.createdAt || Date.now(),
          updatedAt: Date.now()
        });
      }
    }
    localStorage.setItem('lyn_fgw_migrated_v5', 'true');
  }
}

export async function getFgwMediaLibrary() {
  const list = await getAllFrom(FGW_MEDIA_STORE);
  return list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export async function saveFgwMediaItem(item) {
  return putInto(FGW_MEDIA_STORE, { ...item, updatedAt: Date.now() });
}

export async function deleteFgwMediaItem(id) {
  const list = await getAllFrom(FGW_MEDIA_STORE);
  const target = list.find(m => m.id === id);
  if (target?.blobId) await deleteMediaBlob(target.blobId);
  return deleteFrom(FGW_MEDIA_STORE, id);
}

export async function getFgwCardBacks() {
  const list = await getAllFrom(FGW_CARDBACKS_STORE);
  return list.sort((a, b) => {
    if (a.isBuiltin && !b.isBuiltin) return -1;
    if (!a.isBuiltin && b.isBuiltin) return 1;
    return (a.order ?? 99) - (b.order ?? 99) || (b.createdAt ?? 0) - (a.createdAt ?? 0);
  });
}

export async function saveFgwCardBack(cardBack) {
  return putInto(FGW_CARDBACKS_STORE, { ...cardBack, updatedAt: Date.now() });
}

export async function deleteFgwCardBack(id) {
  const list = await getAllFrom(FGW_CARDBACKS_STORE);
  const target = list.find(c => c.id === id);
  if (target?.isBuiltin) return; // Built-in card backs cannot be deleted, only restored
  if (target?.blobId) await deleteMediaBlob(target.blobId);
  return deleteFrom(FGW_CARDBACKS_STORE, id);
}

export async function getFgwActivities() {
  const list = await getAllFrom(FGW_ACTIVITIES_STORE);
  return list.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function saveFgwActivity(activity) {
  const now = Date.now();
  return putInto(FGW_ACTIVITIES_STORE, {
    ...activity,
    createdAt: activity.createdAt || now,
    updatedAt: now
  });
}

export async function deleteFgwActivity(id) {
  return deleteFrom(FGW_ACTIVITIES_STORE, id);
}

export async function duplicateFgwActivity(id) {
  const list = await getFgwActivities();
  const src = list.find(a => a.id === id);
  if (!src) return null;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  copy.name = `${src.name} (Bản sao)`;
  copy.createdAt = Date.now();
  copy.updatedAt = Date.now();
  await saveFgwActivity(copy);
  return copy;
}

export async function getActivitiesUsingMedia(mediaId) {
  const acts = await getFgwActivities();
  return acts.filter(a => Array.isArray(a.mediaIds) && a.mediaIds.includes(mediaId));
}

export async function getActivitiesUsingCardBack(cardBackId) {
  const acts = await getFgwActivities();
  return acts.filter(a => a.cardBackId === cardBackId);
}

/* =========================================================
   JSON BACKUP & RESTORE (Complete System Backup)
   ========================================================= */
async function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function estimateBackupBytes() {
  const rawMedia = await getAllFrom(MEDIA_STORE);
  let total = 0;
  for (const m of rawMedia) {
    if (m?.blob?.size) total += m.blob.size * 1.34;
  }
  return Math.round(total);
}

export async function exportBackupJSON() {
  const [games, customCovers, themeBanners, rawMedia, fgwMediaLibrary, fgwCardBacks, fgwActivities] = await Promise.all([
    getAllGames(),
    getAllCustomCovers(),
    getAllThemeBanners(),
    getAllFrom(MEDIA_STORE),
    getFgwMediaLibrary(),
    getFgwCardBacks(),
    getFgwActivities()
  ]);

  const mediaBlobs = [];
  for (const m of rawMedia) {
    if (m && m.id && m.blob) {
      const dataUrl = await blobToDataUrl(m.blob);
      mediaBlobs.push({ id: m.id, name: m.name || '', mimeType: m.mimeType || m.blob.type, dataUrl });
    }
  }

  return JSON.stringify({
    app: 'LYN_GAME',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    games,
    customCovers,
    themeBanners,
    mediaBlobs,
    fgwMediaLibrary,
    fgwCardBacks,
    fgwActivities
  }, null, 2);
}

export function validateBackupPayload(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'File không đúng định dạng JSON.' };
  }
  if (!parsed || parsed.app !== 'LYN_GAME' || !Array.isArray(parsed.games)) {
    return { valid: false, error: 'File sao lưu không phải định dạng hợp lệ của LYN GAME.' };
  }
  return { valid: true, payload: parsed };
}

export async function importBackupPayload(payload, mode = 'merge') {
  const existing = await getAllGames();
  const existingIds = new Set(existing.map(g => g.id));

  if (mode === 'replace') {
    for (const g of existing) await deleteGame(g.id);
  }

  if (Array.isArray(payload.customCovers)) {
    for (const c of payload.customCovers) {
      if (c && c.id && c.dataUrl) await putInto(COVERS_STORE, c);
    }
  }

  if (payload.themeBanners && typeof payload.themeBanners === 'object') {
    for (const [themeId, val] of Object.entries(payload.themeBanners)) {
      if (val && Array.isArray(val.slides) && val.slides.length > 0) {
        await saveThemeBannerState(themeId, val);
      }
    }
  }

  if (Array.isArray(payload.mediaBlobs)) {
    for (const m of payload.mediaBlobs) {
      if (m && m.id && typeof m.dataUrl === 'string') {
        const blob = await dataUrlToBlob(m.dataUrl);
        await putInto(MEDIA_STORE, {
          id: m.id,
          blob,
          mimeType: m.mimeType || blob.type,
          name: m.name || '',
          createdAt: Date.now()
        });
      }
    }
  }

  if (Array.isArray(payload.fgwMediaLibrary)) {
    for (const item of payload.fgwMediaLibrary) {
      if (item && item.id) await putInto(FGW_MEDIA_STORE, item);
    }
  }
  if (Array.isArray(payload.fgwCardBacks)) {
    for (const cb of payload.fgwCardBacks) {
      if (cb && cb.id) await putInto(FGW_CARDBACKS_STORE, cb);
    }
  }
  if (Array.isArray(payload.fgwActivities)) {
    for (const act of payload.fgwActivities) {
      if (act && act.id) await putInto(FGW_ACTIVITIES_STORE, act);
    }
  }

  let importedCount = 0;
  for (const item of payload.games) {
    const clone = JSON.parse(JSON.stringify(item));
    if (mode === 'merge' && existingIds.has(clone.id)) {
      clone.id = `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      clone.title = `${clone.title} (Đã nhập)`;
    }
    await saveGame(clone);
    importedCount++;
  }
  return importedCount;
}
