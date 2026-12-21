import fs from 'node:fs';
import path from 'node:path';
import type { GuestUploadItem } from '../src/utils/mediaValidation.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'guest-uploads.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export function ensureMediaDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function readGuestUploadsStore(): Record<string, GuestUploadItem[]> {
  ensureMediaDirs();
  if (!fs.existsSync(STORE_FILE)) return {};
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, GuestUploadItem[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeGuestUploadsStore(store: Record<string, GuestUploadItem[]>): void {
  ensureMediaDirs();
  const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function safeUnlinkUploadedFile(url: string, store: Record<string, GuestUploadItem[]>): void {
  if (!url.startsWith('/uploads/')) return;
  const filename = url.replace('/uploads/', '');
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(filename)) return;

  // Do not delete if still referenced by another upload record
  for (const list of Object.values(store)) {
    if (list.some((item) => item.url === url)) return;
  }

  const fullPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Non-fatal cleanup error
    }
  }
}
