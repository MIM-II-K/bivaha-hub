import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { validateRsvpDraft } from './src/utils/validation.ts';
import type { RsvpDraftInput, RsvpSubmission } from './src/types/invitation.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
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
