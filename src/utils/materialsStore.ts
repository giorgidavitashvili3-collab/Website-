export type BuildStageId =
  | 'design'
  | 'modeling'
  | 'styling'
  | 'testing';

export interface BuildStageOption {
  id: BuildStageId;
  label: string;
}

export const BUILD_STAGES: BuildStageOption[] = [
  { id: 'design', label: 'Design & Wireframes' },
  { id: 'modeling', label: '3D Modeling' },
  { id: 'styling', label: 'UI & Styling' },
  { id: 'testing', label: 'Testing & Polish' },
];

export interface BuildMaterialRecord {
  id: string;
  title: string;
  stage: BuildStageId;
  notes: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  width?: number;
  height?: number;
  createdAt: string;
  blob: Blob;
}

export interface BuildMaterialItem extends Omit<BuildMaterialRecord, 'blob'> {
  previewUrl: string;
  isImage: boolean;
  isSeeded?: boolean;
}

export interface SeededMaterialEntry {
  id: string;
  title: string;
  stage: BuildStageId;
  notes: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  width?: number;
  height?: number;
  createdAt: string;
  assetPath: string;
}

export const SEEDED_MATERIALS: SeededMaterialEntry[] = [
  {
    id: 'seed_sketch_wireframe',
    title: 'Initial Layout Sketch',
    stage: 'design',
    notes:
      'Hand-drawn wireframe in MS Paint mapping the central interactive helmet surrounded by Logo, Material, Color, and Visor controls, Home navigation, and the "Build your own helmet" headline.',
    fileName: 'Capture_ffc8ca49.JPG',
    mimeType: 'image/jpeg',
    fileSize: 82400,
    width: 1152,
    height: 648,
    createdAt: '2026-12-16T03:00:00.000Z',
    assetPath: '/assets/aistudio/Capture_ffc8ca49.JPG',
  },
  {
    id: 'seed_bike_prompt',
    title: 'First Concept Prompt (Bike vs. Motorcycle)',
    stage: 'design',
    notes:
      'Prompted "Generate Ad picture, my product is Classy Bike helmet. Helmet is Nardo gray." Both outputs interpreted "bike" as a bicycle helmet, prompting a clearer motorcycle direction.',
    fileName: 'image_1b36584c.png',
    mimeType: 'image/png',
    fileSize: 640000,
    createdAt: '2026-12-16T03:05:00.000Z',
    assetPath: '/assets/aistudio/image_1b36584c.png',
  },
  {
    id: 'seed_harley_direction',
    title: 'Motorcycle & Rider Concept Direction',
    stage: 'modeling',
    notes:
      'Clarified the prompt with "sorry in bike i mean motorcycle like harley davidson" to establish the heritage cruiser aesthetic and classic open/full-face helmet character.',
    fileName: 'image_c2f15298.png',
    mimeType: 'image/png',
    fileSize: 710000,
    createdAt: '2026-12-16T03:10:00.000Z',
    assetPath: '/assets/aistudio/image_c2f15298.png',
  },
  {
    id: 'seed_template_prompt',
    title: 'Interactive Studio Prompt & Template Brief',
    stage: 'styling',
    notes:
      'Paired the MS Paint layout template (capture-ffc8ca.jpg) with the studio specification: a minimal one-page site in basic colors with an interactive helmet users can customize directly.',
    fileName: 'image_d958e426.png',
    mimeType: 'image/png',
    fileSize: 125000,
    createdAt: '2026-12-16T03:15:00.000Z',
    assetPath: '/assets/aistudio/image_d958e426.png',
  },
];

const DB_NAME = 'atelier_moto_materials_db';
const DB_VERSION = 1;
const STORE_NAME = 'materials';
const SEED_OVERRIDES_KEY = 'atelier_moto_seed_overrides_v1';
const SEED_DELETED_KEY = 'atelier_moto_seed_deleted_v1';

type SeedOverrideMap = Record<
  string,
  Partial<Pick<BuildMaterialItem, 'title' | 'stage' | 'notes'>>
>;

export function loadSeededMaterials(): BuildMaterialItem[] {
  let overrides: SeedOverrideMap = {};
  let deletedIds: string[] = [];
  try {
    const rawOverrides = window.localStorage.getItem(SEED_OVERRIDES_KEY);
    if (rawOverrides) overrides = JSON.parse(rawOverrides) as SeedOverrideMap;
    const rawDeleted = window.localStorage.getItem(SEED_DELETED_KEY);
    if (rawDeleted) deletedIds = JSON.parse(rawDeleted) as string[];
  } catch {
    // Ignore storage read errors
  }

  return SEEDED_MATERIALS.filter((s) => !deletedIds.includes(s.id)).map((s) => {
    const patch = overrides[s.id] || {};
    return {
      id: s.id,
      title: patch.title ?? s.title,
      stage: patch.stage ?? s.stage,
      notes: patch.notes ?? s.notes,
      fileName: s.fileName,
      mimeType: s.mimeType,
      fileSize: s.fileSize,
      width: s.width,
      height: s.height,
      createdAt: s.createdAt,
      previewUrl: s.assetPath,
      isImage: true,
      isSeeded: true,
    };
  });
}

export function updateSeededMaterial(
  id: string,
  patch: Partial<Pick<BuildMaterialItem, 'title' | 'stage' | 'notes'>>
): void {
  try {
    const raw = window.localStorage.getItem(SEED_OVERRIDES_KEY);
    const overrides: SeedOverrideMap = raw
      ? (JSON.parse(raw) as SeedOverrideMap)
      : {};
    overrides[id] = { ...(overrides[id] || {}), ...patch };
    window.localStorage.setItem(SEED_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota errors
  }
}

export function deleteSeededMaterial(id: string): void {
  try {
    const raw = window.localStorage.getItem(SEED_DELETED_KEY);
    const deleted: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (!deleted.includes(id)) {
      deleted.push(id);
      window.localStorage.setItem(SEED_DELETED_KEY, JSON.stringify(deleted));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function openMaterialsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadAllMaterials(): Promise<BuildMaterialRecord[]> {
  try {
    const db = await openMaterialsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as BuildMaterialRecord[]) || [];
        items.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMaterialRecord(
  record: BuildMaterialRecord
): Promise<void> {
  try {
    const db = await openMaterialsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful fallback when IndexedDB is unavailable
  }
}

export async function deleteMaterialRecord(id: string): Promise<void> {
  try {
    const db = await openMaterialsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Graceful fallback
  }
}

export function readImageDimensions(
  blob: Blob
): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve) => {
    if (!blob.type.startsWith('image/')) {
      resolve({});
      return;
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({});
    };
    img.src = url;
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
}
