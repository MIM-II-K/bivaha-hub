import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { isSupabaseConfigured, supabaseClient } from '../lib/supabase';
import {
  classifyMediaType,
  extractSafeExtension,
  normalizeMimeType,
  validateMediaFile,
  type GuestUploadItem,
  type MediaKind,
  type UploadPlacement,
} from '../utils/mediaValidation';
import { isValidUploadPlacement } from '../utils/mediaPlacement';

const SUPABASE_BUCKET =
  (import.meta.env.VITE_SUPABASE_STORAGE_BUCKET as string | undefined)?.trim() || 'invitation-media';

// Cache whether the Express /api/* backend is unavailable (e.g., static Vercel deployment)
let apiBackendMissing = false;

export interface UploadedMediaResult {
  id: string;
  url: string;
  mediaType: MediaKind;
  mimeType: string;
  ext?: string;
  sizeBytes: number;
  originalName: string;
}

function isStaticFallbackImageMime(mime: string, fileName?: string): boolean {
  const ext = extractSafeExtension(fileName, '');
  if (
    mime === 'image/jpeg' ||
    mime === 'image/png' ||
    mime === 'image/webp' ||
    mime === 'image/gif' ||
    mime === 'image/bmp' ||
    mime === 'image/avif'
  ) {
    return true;
  }
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'].includes(ext);
}

async function optimizeLargeImage(file: File): Promise<File> {
  const mime = normalizeMimeType(file.type, file.name);
  // Only compress large JPEGs so PNG, WebP, GIF, HEIC, AVIF, videos, and all other files keep their exact format
  if (mime !== 'image/jpeg' || file.size <= 1.2 * 1024 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale === 1 && file.size <= 2.5 * 1024 * 1024) {
        resolve(file);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const nextName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([blob], nextName, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

/**
 * Compress a browser-renderable image into a compact JPEG data URL that fits safely
 * inside Firestore's document/field limits when hosted on a static site (e.g., Vercel)
 * without Supabase Storage configured yet.
 */
async function compressImageToDataUrl(file: File, maxChars = 360_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const attempts: Array<{ maxDim: number; quality: number }> = [
        { maxDim: 1280, quality: 0.8 },
        { maxDim: 1080, quality: 0.72 },
        { maxDim: 900, quality: 0.65 },
        { maxDim: 760, quality: 0.58 },
        { maxDim: 640, quality: 0.5 },
      ];

      for (const { maxDim, quality } of attempts) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Your browser could not process this image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= maxChars) {
          resolve(dataUrl);
          return;
        }
      }

      reject(
        new Error(
          'This image is too complex to store inline on static hosting. Configure Supabase Storage (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) for full-resolution uploads.',
        ),
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode this image in the browser.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Ensures any inline `data:` image URL fits within `maxChars` before saving into
 * Firestore's `payloadJson` field (which has a 250 KB rules limit). Non-data URLs
 * (Express `/uploads/...`, Supabase Storage, external HTTPS) pass through untouched.
 */
export async function ensureCompactImageUrl(url: string, maxChars = 95_000): Promise<string> {
  if (!url.startsWith('data:image/') || url.length <= maxChars) {
    return url;
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const attempts: Array<{ maxDim: number; quality: number }> = [
        { maxDim: 1080, quality: 0.72 },
        { maxDim: 900, quality: 0.65 },
        { maxDim: 760, quality: 0.56 },
        { maxDim: 640, quality: 0.48 },
        { maxDim: 520, quality: 0.42 },
      ];
      for (const { maxDim, quality } of attempts) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Your browser could not resize this image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const nextUrl = canvas.toDataURL('image/jpeg', quality);
        if (nextUrl.length <= maxChars) {
          resolve(nextUrl);
          return;
        }
      }
      reject(
        new Error(
          'This photo is too large to embed inline in the page settings. Connect Supabase Storage for full-resolution Hero and Venue photos.',
        ),
      );
    };
    img.onerror = () => reject(new Error('Could not process this image URL.'));
    img.src = url;
  });
}

async function uploadToSupabaseStorage(
  file: File,
  mime: string,
  onProgress?: (percent: number) => void,
): Promise<UploadedMediaResult> {
  if (!supabaseClient) {
    throw new Error('Supabase Storage is not configured.');
  }
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const ext = extractSafeExtension(file.name, 'bin');
  const storagePath = `guest-uploads/${id}.${ext}`;

  onProgress?.(20);
  const { error } = await supabaseClient.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      contentType: mime,
      upsert: false,
      cacheControl: '31536000',
    });

  if (error) {
    const raw = error.message || 'Unknown storage error';
    if (/bucket not found/i.test(raw)) {
      throw new Error(
        `Supabase bucket "${SUPABASE_BUCKET}" was not found. Run supabase/migrations/0002_storage_media_bucket.sql in Supabase SQL Editor to create it.`,
      );
    }
    if (/row-level security/i.test(raw) || /unauthorized/i.test(raw)) {
      throw new Error(
        `Supabase Storage blocked this upload (RLS policy). Run supabase/migrations/0002_storage_media_bucket.sql in Supabase SQL Editor to enable guest-uploads.`,
      );
    }
    if (/maximum allowed size|payload too large|entity too large/i.test(raw)) {
      throw new Error(
        `This file exceeds your Supabase Storage bucket size limit. Increase the file size limit for "${SUPABASE_BUCKET}" to 50 MB in Supabase Storage settings.`,
      );
    }
    throw new Error(`Supabase Storage upload failed: ${raw}`);
  }

  onProgress?.(90);
  const { data } = supabaseClient.storage.from(SUPABASE_BUCKET).getPublicUrl(storagePath);
  onProgress?.(100);

  return {
    id,
    url: data.publicUrl,
    mediaType: classifyMediaType(mime, file.name),
    mimeType: mime,
    ext,
    sizeBytes: file.size,
    originalName: file.name,
  };
}

class ApiUnavailableError extends Error {
  constructor() {
    super('API backend unavailable on static host');
    this.name = 'ApiUnavailableError';
  }
}

async function uploadToExpressApi(
  file: File,
  mime: string,
  options?: {
    invitationId?: string;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  },
): Promise<UploadedMediaResult> {
  const authHeaders = await getAdminAuthHeaders();
  return new Promise<UploadedMediaResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads', true);
    xhr.setRequestHeader('Content-Type', mime);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    if (options?.invitationId) {
      xhr.setRequestHeader('X-Invitation-Id', options.invitationId);
    }
    if (authHeaders.Authorization) {
      xhr.setRequestHeader('Authorization', authHeaders.Authorization);
    }

    const handleAbort = () => {
      xhr.abort();
      reject(new Error('Upload cancelled.'));
    };
    if (options?.signal) {
      if (options.signal.aborted) {
        handleAbort();
        return;
      }
      options.signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && options?.onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        options.onProgress(pct);
      }
    };

    xhr.onerror = () => {
      options?.signal?.removeEventListener('abort', handleAbort);
      reject(new Error('Network error while uploading file. Please try again.'));
    };

    xhr.onload = () => {
      options?.signal?.removeEventListener('abort', handleAbort);
      if (xhr.status === 404 || xhr.status === 405) {
        apiBackendMissing = true;
        reject(new ApiUnavailableError());
        return;
      }
      const resContentType = (xhr.getResponseHeader('content-type') || '').toLowerCase();
      if (resContentType.includes('text/html')) {
        apiBackendMissing = true;
        reject(new ApiUnavailableError());
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as UploadedMediaResult;
          options?.onProgress?.(100);
          resolve(parsed);
        } catch {
          reject(new Error('Unexpected server response after upload.'));
        }
      } else {
        let msg = `Upload failed (${xhr.status}).`;
        try {
          const body = JSON.parse(xhr.responseText) as { error?: string };
          if (body.error) msg = body.error;
        } catch {
          // keep generic msg
        }
        reject(new Error(msg));
      }
    };

    xhr.send(file);
  });
}

export async function uploadMediaFile(
  rawFile: File,
  options?: {
    invitationId?: string;
    allowVideo?: boolean;
    allowAnyFile?: boolean;
    maxInlineChars?: number;
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
  },
): Promise<UploadedMediaResult> {
  const allowAnyFile = options?.allowAnyFile !== false;
  const preCheck = validateMediaFile(rawFile.type, rawFile.size, {
    allowVideo: options?.allowVideo !== false,
    allowAnyFile,
    fileName: rawFile.name,
  });
  if (!preCheck.valid) {
    throw new Error(preCheck.error || 'Invalid file.');
  }

  const file = preCheck.mediaType === 'image' ? await optimizeLargeImage(rawFile) : rawFile;
  const mime = normalizeMimeType(file.type, file.name) || 'application/octet-stream';

  // 1. Prefer Supabase Storage whenever configured (works everywhere, including Vercel!)
  if (isSupabaseConfigured) {
    return uploadToSupabaseStorage(file, mime, options?.onProgress);
  }

  // 2. Try Express /api/uploads when running on Node/Cloud Run/local dev
  if (!apiBackendMissing) {
    try {
      return await uploadToExpressApi(file, mime, options);
    } catch (err) {
      if (!(err instanceof ApiUnavailableError)) {
        throw err;
      }
    }
  }

  // 3. Static-host fallback (e.g., Vercel without Supabase Storage env vars set yet):
  //    Compress browser-renderable photos into compact data URLs so image uploads still work immediately.
  if (isStaticFallbackImageMime(mime, rawFile.name)) {
    options?.onProgress?.(40);
    const dataUrl = await compressImageToDataUrl(rawFile, options?.maxInlineChars ?? 360_000);
    options?.onProgress?.(100);
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    return {
      id,
      url: dataUrl,
      mediaType: 'image',
      mimeType: 'image/jpeg',
      ext: 'jpg',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
      originalName: rawFile.name,
    };
  }

  throw new Error(
    'This Vercel deployment is static hosting and needs Supabase Storage connected to upload videos, PDFs, and other non-image files. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel Environment Variables (bucket: invitation-media) and redeploy.',
  );
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

function isApiResponseMissing(res: Response): boolean {
  if (res.status === 404 || res.status === 405) return true;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('text/html');
}

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function mapFirestoreGuestUpload(id: string, data: Record<string, unknown>): GuestUploadItem {
  return {
    id,
    invitationId: String(data.invitationId ?? ''),
    url: String(data.url ?? ''),
    mediaType:
      data.mediaType === 'video' ? 'video' : data.mediaType === 'file' ? 'file' : 'image',
    mimeType: String(data.mimeType ?? 'application/octet-stream'),
    originalName: data.originalName ? String(data.originalName) : undefined,
    sizeBytes: Number(data.sizeBytes ?? 0),
    uploaderName: String(data.uploaderName ?? 'Wedding Guest'),
    caption: {
      en: String(data.captionEn ?? ''),
      ne: String(data.captionNe ?? ''),
    },
    ...(isValidUploadPlacement(data.placement) ? { placement: data.placement } : {}),
    status:
      data.status === 'pending' || data.status === 'hidden' ? data.status : 'approved',
    sortOrder: Number(data.sortOrder ?? 0),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

export async function listGuestUploads(
  invitationId: string,
  includeAdminAuth = false,
): Promise<GuestUploadItem[]> {
  if (!apiBackendMissing) {
    try {
      const headers = includeAdminAuth ? await getAdminAuthHeaders() : {};
      const res = await fetch(
        `/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads`,
        { headers },
      );
      if (isApiResponseMissing(res)) {
        apiBackendMissing = true;
      } else if (res.ok) {
        const data = (await res.json()) as { uploads: GuestUploadItem[] };
        return data.uploads ?? [];
      } else {
        throw new Error('Could not load uploaded files.');
      }
    } catch (err) {
      if (!apiBackendMissing) {
        throw err;
      }
    }
  }

  // Firestore fallback (Vercel static hosting)
  const colRef = collection(db, 'invitations', invitationId, 'guestUploads');
  const q = includeAdminAuth
    ? query(colRef, orderBy('sortOrder', 'asc'))
    : query(colRef, where('status', '==', 'approved'));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => mapFirestoreGuestUpload(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function createGuestUploadRecord(
  invitationId: string,
  input: {
    url: string;
    mediaType: MediaKind;
    mimeType: string;
    originalName?: string;
    sizeBytes: number;
    uploaderName: string;
    captionEn?: string;
    captionNe?: string;
    placement?: UploadPlacement;
  },
): Promise<GuestUploadItem> {
  if (!apiBackendMissing) {
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch(
        `/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify(input),
        },
      );
      if (isApiResponseMissing(res)) {
        apiBackendMissing = true;
      } else if (res.ok) {
        const data = (await res.json()) as { upload: GuestUploadItem };
        return data.upload;
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not save uploaded moment.');
      }
    } catch (err) {
      if (!apiBackendMissing) {
        throw err;
      }
    }
  }

  // Firestore fallback (Vercel static hosting)
  const uploadId = `gu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const payload = {
    id: uploadId,
    invitationId,
    url: input.url.slice(0, 500000),
    mediaType: input.mediaType,
    mimeType: input.mimeType.slice(0, 100),
    ...(input.originalName ? { originalName: input.originalName.slice(0, 160) } : {}),
    sizeBytes: Math.max(0, Number(input.sizeBytes || 0)),
    uploaderName: (input.uploaderName || 'Wedding Guest').trim().slice(0, 80) || 'Wedding Guest',
    captionEn: (input.captionEn || '').trim().slice(0, 240),
    captionNe: (input.captionNe || '').trim().slice(0, 240),
    ...(isValidUploadPlacement(input.placement) ? { placement: input.placement } : {}),
    status: 'approved' as const,
    sortOrder: Math.max(1, Math.floor(Date.now() / 1000) % 100000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'invitations', invitationId, 'guestUploads', uploadId), payload);

  return {
    id: uploadId,
    invitationId,
    url: payload.url,
    mediaType: payload.mediaType,
    mimeType: payload.mimeType,
    originalName: input.originalName,
    sizeBytes: payload.sizeBytes,
    uploaderName: payload.uploaderName,
    caption: { en: payload.captionEn, ne: payload.captionNe },
    ...(isValidUploadPlacement(input.placement) ? { placement: input.placement } : {}),
    status: 'approved',
    sortOrder: payload.sortOrder,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateGuestUploadAsAdmin(
  invitationId: string,
  uploadId: string,
  patch: Partial<{
    url: string;
    mediaType: MediaKind;
    mimeType: string;
    originalName: string;
    sizeBytes: number;
    uploaderName: string;
    caption: { en: string; ne: string };
    placement: UploadPlacement;
    status: 'approved' | 'pending' | 'hidden';
    sortOrder: number;
  }>,
): Promise<GuestUploadItem> {
  if (!apiBackendMissing) {
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch(
        `/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads/${encodeURIComponent(uploadId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify(patch),
        },
      );
      if (isApiResponseMissing(res)) {
        apiBackendMissing = true;
      } else if (res.ok) {
        const data = (await res.json()) as { upload: GuestUploadItem };
        return data.upload;
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not update upload.');
      }
    } catch (err) {
      if (!apiBackendMissing) {
        throw err;
      }
    }
  }

  // Firestore fallback (Vercel static hosting)
  const docRef = doc(db, 'invitations', invitationId, 'guestUploads', uploadId);
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.url !== undefined) updates.url = patch.url.slice(0, 500000);
  if (patch.mediaType !== undefined) updates.mediaType = patch.mediaType;
  if (patch.mimeType !== undefined) updates.mimeType = patch.mimeType.slice(0, 100);
  if (patch.originalName !== undefined) updates.originalName = patch.originalName.slice(0, 160);
  if (patch.sizeBytes !== undefined) updates.sizeBytes = Math.max(0, Number(patch.sizeBytes));
  if (patch.uploaderName !== undefined) updates.uploaderName = patch.uploaderName.trim().slice(0, 80);
  if (patch.caption?.en !== undefined) updates.captionEn = patch.caption.en.trim().slice(0, 240);
  if (patch.caption?.ne !== undefined) updates.captionNe = patch.caption.ne.trim().slice(0, 240);
  if (isValidUploadPlacement(patch.placement)) updates.placement = patch.placement;
  if (patch.status !== undefined) updates.status = patch.status;
  if (patch.sortOrder !== undefined) updates.sortOrder = patch.sortOrder;

  await updateDoc(docRef, updates);

  const items = await listGuestUploads(invitationId, true);
  const found = items.find((u) => u.id === uploadId);
  if (!found) throw new Error('Updated upload could not be reloaded.');
  return found;
}

export async function deleteGuestUploadAsAdmin(
  invitationId: string,
  uploadId: string,
): Promise<void> {
  if (!apiBackendMissing) {
    try {
      const authHeaders = await getAdminAuthHeaders();
      const res = await fetch(
        `/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads/${encodeURIComponent(uploadId)}`,
        {
          method: 'DELETE',
          headers: authHeaders,
        },
      );
      if (isApiResponseMissing(res)) {
        apiBackendMissing = true;
      } else if (res.ok) {
        return;
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not delete upload.');
      }
    } catch (err) {
      if (!apiBackendMissing) {
        throw err;
      }
    }
  }

  // Firestore fallback (Vercel static hosting)
  await deleteDoc(doc(db, 'invitations', invitationId, 'guestUploads', uploadId));
}
