import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { validateRsvpDraft } from './src/utils/validation.ts';
import {
  classifyMediaType,
  detectMagicMediaType,
  extractSafeExtension,
  getInlineAudioMime,
  isInlineSafeExtension,
  MAX_FILE_BYTES,
  normalizeMimeType,
  validateMediaFile,
  type GuestUploadItem,
  type MediaKind,
  type UploadPlacement,
} from './src/utils/mediaValidation.ts';

const VALID_UPLOAD_PLACEMENTS = new Set<UploadPlacement>([
  'hero',
  'secondary',
  'gallery',
  'story',
  'events',
  'music',
  'file',
]);

function sanitizePlacement(value: unknown): UploadPlacement | undefined {
  return typeof value === 'string' && VALID_UPLOAD_PLACEMENTS.has(value as UploadPlacement)
    ? (value as UploadPlacement)
    : undefined;
}
import {
  ensureMediaDirs,
  readGuestUploadsStore,
  safeUnlinkUploadedFile,
  UPLOADS_DIR,
  writeGuestUploadsStore,
} from './server/mediaStore.ts';
import type { RsvpDraftInput, RsvpSubmission } from './src/types/invitation.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase public config for server-side ID token verification
let firebaseApiKey = '';
let firebaseProjectId = '';
let firebaseDatabaseId = '';
try {
  const rawCfg = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
  const cfg = JSON.parse(rawCfg) as {
    apiKey?: string;
    projectId?: string;
    firestoreDatabaseId?: string;
  };
  firebaseApiKey = cfg.apiKey || '';
  firebaseProjectId = cfg.projectId || '';
  firebaseDatabaseId = cfg.firestoreDatabaseId || '(default)';
} catch {
  // Missing config handled safely in verifyAdminBearer
}

async function verifyEditorBearer(
  req: express.Request,
  invitationId?: string,
): Promise<{ uid: string; email: string; role: 'admin' | 'couple' } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ') || !firebaseApiKey) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email || !user.emailVerified) return null;

    const normalizedEmail = user.email.toLowerCase();
    if (normalizedEmail === 'maeyrung@gmail.com') {
      return { uid: user.localId, email: normalizedEmail, role: 'admin' };
    }

    if (!invitationId || !/^[a-zA-Z0-9_-]{2,128}$/.test(invitationId) || !firebaseProjectId) {
      return null;
    }

    // Verify couple authorization directly against Firestore using the caller's own verified ID token.
    // Firestore rules only return coupleAccess/config when enabled == true and caller email is in emails.
    const dbPath = encodeURIComponent(firebaseDatabaseId || '(default)');
    const safeInvId = encodeURIComponent(invitationId);
    const fsResp = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/${dbPath}/documents/invitations/${safeInvId}/coupleAccess/config`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      },
    );
    if (!fsResp.ok) return null;
    const docData = (await fsResp.json()) as {
      fields?: {
        enabled?: { booleanValue?: boolean };
        emails?: { arrayValue?: { values?: Array<{ stringValue?: string }> } };
      };
    };
    const enabled = docData.fields?.enabled?.booleanValue === true;
    const emails = (docData.fields?.emails?.arrayValue?.values ?? [])
      .map((v) => (v.stringValue ?? '').trim().toLowerCase())
      .filter(Boolean);
    if (enabled && emails.includes(normalizedEmail)) {
      return { uid: user.localId, email: normalizedEmail, role: 'couple' };
    }
    return null;
  } catch {
    return null;
  }
}

// Lightweight Open Graph metadata lookup for showcase invitations (no image module imports)
const SHOWCASE_OG_META: Record<string, { title: string; description: string; image: string }> = {
  'aarav-prisha-patan': {
    title: 'Aarav & Prisha — Contemporary Nepali Wedding Invitation',
    description:
      'Falgun 7, 2083 · February 19, 2027 in Patan, Nepal. Join us for Mehendi, Swayambar, Vivaha, and Priti Bhoj.',
    image: '/src/assets/images/nepali_hero_couple_1797478756697.jpg',
  },
  'advait-meera-udaipur': {
    title: 'Advait & Meera — Royal Heritage Wedding Invitation',
    description: 'March 12–14, 2027 at City Palace Precinct, Udaipur.',
    image: '/src/assets/images/royal_palace_couple_1797478758467.jpg',
  },
  'claire-henrik-zurich': {
    title: 'Claire & Henrik — Modern Minimalist Wedding Invitation',
    description: 'May 22, 2027 at Chipperfield Pavilion, Zürich.',
    image: '/src/assets/images/editorial_minimal_couple_1797478757510.jpg',
  },
  'elena-julian-cotswolds': {
    title: 'Elena & Julian — Garden Romance Wedding Invitation',
    description: 'June 19, 2027 in Barnsley, Gloucestershire.',
    image: '/src/assets/images/garden_destination_villa_1797478759357.jpg',
  },
  'sebastian-camille-paris': {
    title: 'Sébastien & Camille — Cinematic Noir Wedding Invitation',
    description: 'October 16, 2027 in Le Marais, Paris.',
    image: '/src/assets/images/noir_candlelight_couple_1797478759069.jpg',
  },
  'sofia-matteo-tuscany': {
    title: 'Sofia & Matteo — Destination Wedding Invitation',
    description: 'September 3–5, 2027 in Val d’Orcia, Tuscany.',
    image: '/src/assets/images/garden_destination_villa_1797478759357.jpg',
  },
  'noemi-lucas-milan': {
    title: 'Noemi & Lucas — Modern Editorial Wedding Monograph',
    description: 'November 6, 2027 in Brera, Milan.',
    image: '/src/assets/images/editorial_minimal_couple_1797478757510.jpg',
  },
  'auriel-elodie-loire': {
    title: 'Auriel & Élodie — Fairytale Dream Wedding Invitation',
    description: 'July 24, 2027 in the Loire Valley, France.',
    image: '/src/assets/images/royal_palace_couple_1797478758467.jpg',
  },
};

const showcaseRsvps = new Map<string, RsvpSubmission[]>();

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectOpenGraph(html: string, slug: string): string {
  const meta = SHOWCASE_OG_META[slug];
  if (!meta) return html;
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.image);

  return html
    .replace(/<title>.*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /<meta name="description" content=".*?" \/>/,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta property="og:title" content=".*?" \/>/,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta property="og:description" content=".*?" \/>/,
      `<meta property="og:description" content="${safeDesc}" />\n    <meta property="og:image" content="${safeImg}" />`,
    );
}

function isValidSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^\/uploads\/[a-zA-Z0-9_-]+\.[a-z0-9]{1,10}$/.test(trimmed)) return true;
  if (/^https:\/\//.test(trimmed)) return true;
  return false;
}

async function startServer() {
  ensureMediaDirs();
  const app = express();

  // Serve uploaded files safely: only passive images & standard video stream inline;
  // all other extensions (HTML, SVG, JS, XML, PDF, DOCX, ZIP, etc.) force attachment download.
  app.use(
    '/uploads',
    (req, res, next) => {
      const reqPath = req.path || '';
      const ext = extractSafeExtension(reqPath, 'bin');
      const forceDownload = req.query.download === '1' || !isInlineSafeExtension(ext);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (forceDownload) {
        const safeDownloadName = path.basename(reqPath).replace(/[^a-zA-Z0-9._-]/g, '_') || 'download';
        res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
        res.setHeader('Content-Type', 'application/octet-stream');
      } else {
        const inlineAudioMime = getInlineAudioMime(ext);
        if (inlineAudioMime) {
          res.setHeader('Content-Type', inlineAudioMime);
        }
      }
      next();
    },
    express.static(UPLOADS_DIR, { dotfiles: 'deny', index: false }),
  );

  // Raw streaming binary file upload (restricted to admin or authorized couple; guests cannot upload)
  app.post('/api/uploads', async (req, res) => {
    const rawInvId = String(req.headers['x-invitation-id'] || req.query.invitationId || '').trim();
    const invitationId = /^[a-zA-Z0-9_-]{2,128}$/.test(rawInvId) ? rawInvId : undefined;
    const editor = await verifyEditorBearer(req, invitationId);
    if (!editor) {
      res.status(401).json({
        error: 'Only the wedding couple or admin can upload photos, videos, or music.',
      });
      return;
    }

    const rawFileNameHeader = String(req.headers['x-file-name'] || 'upload');
    let originalName = 'upload';
    try {
      originalName = decodeURIComponent(rawFileNameHeader).replace(/[/\\]/g, '').slice(0, 160);
    } catch {
      originalName = 'upload';
    }
    const contentType = normalizeMimeType(req.headers['content-type'], originalName);
    const declaredSize = Number(req.headers['content-length'] || 0);
    const preliminary = validateMediaFile(contentType, declaredSize > 0 ? declaredSize : 1, {
      allowVideo: true,
      allowAnyFile: true,
      fileName: originalName,
    });

    if (!preliminary.valid || !preliminary.mediaType || !preliminary.ext) {
      res.status(400).json({ error: preliminary.error || 'Invalid file upload.' });
      return;
    }

    const maxBytes = MAX_FILE_BYTES;
    const id = crypto.randomUUID().replace(/-/g, '');
    const tmpPath = path.join(UPLOADS_DIR, `${id}.uploading`);
    const writeStream = fs.createWriteStream(tmpPath);
    let totalBytes = 0;
    let aborted = false;

    const cleanupTmp = () => {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore
        }
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        aborted = true;
        writeStream.destroy();
        cleanupTmp();
        res.status(413).json({
          error: 'File exceeds the maximum limit (50 MB).',
        });
        req.destroy();
      }
    });

    req.on('error', () => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      cleanupTmp();
    });

    req.pipe(writeStream);

    writeStream.on('error', () => {
      if (aborted) return;
      aborted = true;
      cleanupTmp();
      res.status(500).json({ error: 'Could not save uploaded file.' });
    });

    writeStream.on('finish', () => {
      if (aborted) return;
      if (totalBytes === 0) {
        cleanupTmp();
        res.status(400).json({ error: 'Uploaded file is empty.' });
        return;
      }

      // Sniff known media headers so images/videos get accurate types;
      // keep sanitized extension for all other file types (served as attachment download).
      let fd: number | null = null;
      try {
        fd = fs.openSync(tmpPath, 'r');
        const headerBuf = Buffer.alloc(16);
        const bytesRead = fs.readSync(fd, headerBuf, 0, 16, 0);
        fs.closeSync(fd);
        fd = null;

        const detected = detectMagicMediaType(headerBuf.subarray(0, bytesRead));
        const safeExtFromName = extractSafeExtension(originalName, 'bin');
        let finalExt = detected ? detected.ext : safeExtFromName;
        let finalMediaType: MediaKind = detected
          ? detected.mediaType
          : classifyMediaType(contentType, originalName);

        // Preserve MKV extension since Matroska shares WebM magic header
        if (detected?.ext === 'webm' && safeExtFromName === 'mkv') {
          finalExt = 'mkv';
          finalMediaType = 'video';
        }
        // Preserve HEIF/M4V extensions when declared by name
        if (detected?.ext === 'heic' && safeExtFromName === 'heif') {
          finalExt = 'heif';
        }
        if (detected?.ext === 'mp4' && safeExtFromName === 'm4v') {
          finalExt = 'm4v';
        }
        if (detected?.ext === 'tiff' && safeExtFromName === 'tif') {
          finalExt = 'tif';
        }
        // Preserve audio container extensions so uploaded wedding music stays playable as audio
        if (detected?.ext === 'mp4' && safeExtFromName === 'm4a') {
          finalExt = 'm4a';
          finalMediaType = 'file';
        }
        if (detected?.ext === 'ogv' && (safeExtFromName === 'ogg' || safeExtFromName === 'opus')) {
          finalExt = safeExtFromName;
          finalMediaType = 'file';
        }
        if (detected?.ext === 'webm' && safeExtFromName === 'weba') {
          finalExt = 'weba';
          finalMediaType = 'file';
        }

        const finalName = `${id}.${finalExt}`;
        const finalPath = path.join(UPLOADS_DIR, finalName);
        fs.renameSync(tmpPath, finalPath);

        res.status(201).json({
          id,
          url: `/uploads/${finalName}`,
          mediaType: finalMediaType,
          mimeType: contentType,
          ext: finalExt,
          sizeBytes: totalBytes,
          originalName,
        });
      } catch {
        if (fd !== null) {
          try {
            fs.closeSync(fd);
          } catch {
            // ignore
          }
        }
        cleanupTmp();
        res.status(500).json({ error: 'Failed to save uploaded file.' });
      }
    });
  });

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Guest / Client Uploads API
  app.get('/api/invitations/:invitationId/guest-uploads', async (req, res) => {
    const { invitationId } = req.params;
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(invitationId)) {
      res.status(400).json({ error: 'Invalid invitation identifier.' });
      return;
    }

    const editor = await verifyEditorBearer(req, invitationId);
    const store = readGuestUploadsStore();
    const list = (store[invitationId] ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
    const visible = editor ? list : list.filter((item) => item.status === 'approved');
    res.json({ uploads: visible });
  });

  app.post('/api/invitations/:invitationId/guest-uploads', async (req, res) => {
    const { invitationId } = req.params;
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(invitationId)) {
      res.status(400).json({ error: 'Invalid invitation identifier.' });
      return;
    }

    const editor = await verifyEditorBearer(req, invitationId);
    if (!editor) {
      res.status(401).json({
        error: 'Only the wedding couple or admin can upload media to this invitation.',
      });
      return;
    }

    const body = req.body as Partial<GuestUploadItem> & { captionEn?: string; captionNe?: string };
    const url = String(body.url ?? '').trim();
    if (!isValidSafeMediaUrl(url)) {
      res.status(400).json({ error: 'Invalid media URL.' });
      return;
    }

    const uploaderName =
      String(body.uploaderName ?? '').trim().slice(0, 80) ||
      (editor.role === 'admin' ? 'Admin' : 'The Couple');
    const captionEn = String(body.caption?.en ?? body.captionEn ?? '').trim().slice(0, 240);
    const captionNe = String(body.caption?.ne ?? body.captionNe ?? '').trim().slice(0, 240);
    const mediaType: MediaKind =
      body.mediaType === 'video' ? 'video' : body.mediaType === 'file' ? 'file' : 'image';
    const originalName = body.originalName
      ? String(body.originalName).replace(/[/\\]/g, '').slice(0, 160)
      : undefined;
    const now = new Date().toISOString();

    const store = readGuestUploadsStore();
    const current = store[invitationId] ?? [];
    if (current.length >= 250) {
      res.status(429).json({ error: 'Maximum upload capacity reached for this invitation.' });
      return;
    }

    const upload: GuestUploadItem = {
      id: `gu-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      invitationId,
      url,
      mediaType,
      mimeType: String(
        body.mimeType ??
          (mediaType === 'video'
            ? 'video/mp4'
            : mediaType === 'file'
              ? 'application/octet-stream'
              : 'image/jpeg'),
      ).slice(0, 100),
      originalName,
      sizeBytes: Math.max(0, Number(body.sizeBytes ?? 0)),
      uploaderName,
      caption: { en: captionEn, ne: captionNe },
      ...(sanitizePlacement(body.placement) ? { placement: sanitizePlacement(body.placement) } : {}),
      status: 'approved',
      sortOrder: current.length + 1,
      createdAt: now,
      updatedAt: now,
    };

    store[invitationId] = [upload, ...current];
    writeGuestUploadsStore(store);
    res.status(201).json({ upload });
  });

  app.patch('/api/invitations/:invitationId/guest-uploads/:uploadId', async (req, res) => {
    const { invitationId, uploadId } = req.params;
    const editor = await verifyEditorBearer(req, invitationId);
    if (!editor) {
      res.status(401).json({
        error: 'Only the wedding couple or admin can edit uploads for this invitation.',
      });
      return;
    }

    const store = readGuestUploadsStore();
    const list = store[invitationId] ?? [];
    const idx = list.findIndex((item) => item.id === uploadId);
    if (idx === -1) {
      res.status(404).json({ error: 'Upload not found.' });
      return;
    }

    const body = req.body as Partial<GuestUploadItem>;
    const existing = list[idx];
    const oldUrl = existing.url;

    const nextUrl =
      body.url && isValidSafeMediaUrl(String(body.url)) ? String(body.url).trim() : existing.url;
    const nextStatus =
      body.status === 'approved' || body.status === 'pending' || body.status === 'hidden'
        ? body.status
        : existing.status;

    const updated: GuestUploadItem = {
      ...existing,
      url: nextUrl,
      mediaType:
        body.mediaType === 'video' || body.mediaType === 'image' || body.mediaType === 'file'
          ? body.mediaType
          : existing.mediaType,
      originalName:
        body.originalName !== undefined
          ? String(body.originalName).replace(/[/\\]/g, '').slice(0, 160)
          : existing.originalName,
      uploaderName:
        body.uploaderName !== undefined
          ? String(body.uploaderName).trim().slice(0, 80) || existing.uploaderName
          : existing.uploaderName,
      caption: {
        en:
          body.caption?.en !== undefined
            ? String(body.caption.en).trim().slice(0, 240)
            : existing.caption.en,
        ne:
          body.caption?.ne !== undefined
            ? String(body.caption.ne).trim().slice(0, 240)
            : existing.caption.ne,
      },
      status: nextStatus,
      placement:
        body.placement !== undefined
          ? (sanitizePlacement(body.placement) ?? existing.placement)
          : existing.placement,
      sortOrder:
        typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
          ? body.sortOrder
          : existing.sortOrder,
      sizeBytes:
        typeof body.sizeBytes === 'number' && Number.isFinite(body.sizeBytes)
          ? body.sizeBytes
          : existing.sizeBytes,
      mimeType:
        body.mimeType !== undefined ? String(body.mimeType).slice(0, 100) : existing.mimeType,
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    store[invitationId] = list;
    writeGuestUploadsStore(store);

    if (oldUrl !== nextUrl) {
      safeUnlinkUploadedFile(oldUrl, store);
    }

    res.json({ upload: updated });
  });

  app.delete('/api/invitations/:invitationId/guest-uploads/:uploadId', async (req, res) => {
    const { invitationId, uploadId } = req.params;
    const editor = await verifyEditorBearer(req, invitationId);
    if (!editor) {
      res.status(401).json({
        error: 'Only the wedding couple or admin can delete uploads for this invitation.',
      });
      return;
    }

    const store = readGuestUploadsStore();
    const list = store[invitationId] ?? [];
    const target = list.find((item) => item.id === uploadId);
    if (!target) {
      res.status(404).json({ error: 'Upload not found.' });
      return;
    }

    store[invitationId] = list.filter((item) => item.id !== uploadId);
    writeGuestUploadsStore(store);
    safeUnlinkUploadedFile(target.url, store);

    res.json({ deleted: true, id: uploadId });
  });

  // Public write-only RSVP endpoint for unseeded showcase invitations (never exposes GET list publicly)
  app.post('/api/showcase/invitations/:invitationId/rsvps', (req, res) => {
    const { invitationId } = req.params;
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(invitationId)) {
      res.status(400).json({ error: 'Invalid invitation identifier.' });
      return;
    }

    const body = req.body as Partial<RsvpDraftInput>;
    const draft: RsvpDraftInput = {
      guestName: String(body.guestName ?? ''),
      email: String(body.email ?? ''),
      phone: String(body.phone ?? ''),
      attendance:
        body.attendance === 'declining' || body.attendance === 'pending'
          ? body.attendance
          : 'attending',
      guestCount: Number(body.guestCount ?? 1),
      attendingEvents: Array.isArray(body.attendingEvents)
        ? body.attendingEvents.slice(0, 20).map(String)
        : [],
      mealPreference: String(body.mealPreference ?? '').slice(0, 120),
      message: String(body.message ?? '').slice(0, 800),
      guestToken: body.guestToken ? String(body.guestToken).slice(0, 80) : undefined,
    };

    const validation = validateRsvpDraft(draft, 10);
    if (!validation.valid) {
      const firstErr = Object.values(validation.errors)[0] || 'Invalid RSVP submission.';
      res.status(400).json({ error: firstErr, errors: validation.errors });
      return;
    }

    const rsvp: RsvpSubmission = {
      id: `rsvp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      invitationId,
      ...draft,
      guestName: draft.guestName.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      message: draft.message.trim(),
      createdAt: new Date().toISOString(),
    };

    const existing = showcaseRsvps.get(invitationId) ?? [];
    existing.unshift(rsvp);
    showcaseRsvps.set(invitationId, existing.slice(0, 200));

    res.status(201).json({ rsvp });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        if (url.startsWith('/i/')) {
          const slug = url.replace(/^\/i\//, '').split(/[/?#]/)[0];
          template = injectOpenGraph(template, slug);
        }
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      let html = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf-8');
      if (req.originalUrl.startsWith('/i/')) {
        const slug = req.originalUrl.replace(/^\/i\//, '').split(/[/?#]/)[0];
        html = injectOpenGraph(html, slug);
      }
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vivaha Atelier server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
