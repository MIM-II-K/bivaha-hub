import { auth } from '../lib/firebase';
import {
  normalizeMimeType,
  validateMediaFile,
  type GuestUploadItem,
  type MediaKind,
} from '../utils/mediaValidation';

export interface UploadedMediaResult {
  id: string;
  url: string;
  mediaType: MediaKind;
  mimeType: string;
  ext?: string;
  sizeBytes: number;
  originalName: string;
}

async function optimizeLargeImage(file: File): Promise<File> {
  const mime = normalizeMimeType(file.type, file.name);
  // Only compress large JPEGs so PNG, WebP, GIF, HEIC, AVIF, videos, and all other files keep their exact format
  if (mime !== 'image/jpeg') {
    return file;
  }
  if (file.size <= 1.2 * 1024 * 1024) {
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

export async function uploadMediaFile(
  rawFile: File,
  options?: {
    allowVideo?: boolean;
    allowAnyFile?: boolean;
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

  return new Promise<UploadedMediaResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads', true);
    xhr.setRequestHeader('Content-Type', mime);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));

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

export async function listGuestUploads(
  invitationId: string,
  includeAdminAuth = false,
): Promise<GuestUploadItem[]> {
  const headers = includeAdminAuth ? await getAdminAuthHeaders() : {};
  const res = await fetch(`/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads`, {
    headers,
  });
  if (!res.ok) {
    throw new Error('Could not load uploaded memories.');
  }
  const data = (await res.json()) as { uploads: GuestUploadItem[] };
  return data.uploads ?? [];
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
  },
): Promise<GuestUploadItem> {
  const res = await fetch(`/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not save uploaded moment.');
  }
  const data = (await res.json()) as { upload: GuestUploadItem };
  return data.upload;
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
    status: 'approved' | 'pending' | 'hidden';
    sortOrder: number;
  }>,
): Promise<GuestUploadItem> {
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
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not update upload.');
  }
  const data = (await res.json()) as { upload: GuestUploadItem };
  return data.upload;
}

export async function deleteGuestUploadAsAdmin(
  invitationId: string,
  uploadId: string,
): Promise<void> {
  const authHeaders = await getAdminAuthHeaders();
  const res = await fetch(
    `/api/invitations/${encodeURIComponent(invitationId)}/guest-uploads/${encodeURIComponent(uploadId)}`,
    {
      method: 'DELETE',
      headers: authHeaders,
    },
  );
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not delete upload.');
  }
}
