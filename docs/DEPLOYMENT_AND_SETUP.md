# Vivaha Atelier — Setup, Migrations, Security & Deployment Guide

## 1. Architecture Overview
- **Single Shared React + TypeScript + Vite Application**: All public invitations (`/i/:slug`), the platform showcase (`/`), and the admin studio (`/admin`) share unified domain types (`src/types/invitation.ts`), countdown/date utilities (`src/utils/countdown.ts`), validation (`src/utils/validation.ts`), CSV export (`src/utils/csv.ts`), and accessible UI primitives (`src/components/shared/`).
- **Theme Registry (`src/themes/registry.ts`)**: Eight independent themes (`contemporary-nepali`, `royal-heritage`, `modern-minimalist`, `garden-romance`, `cinematic-noir`, `destination-wedding`, `modern-editorial`, `fairytale-dream`) with distinct layouts, palettes, typographic pairings, and SVG/CSS art direction.
- **Contemporary Nepali Flagship**: Pairs `Noto Serif Devanagari` with `Cormorant Garamond`, Paubha-inspired double hairline framing, Newari *Aankhijhyal* geometric corners, *Dhaka* dividers, editable Nepali ceremony presets (*Mehendi*, *Swayambar & Vivaha*, *Janti*, *Priti Bhoj*), and a skippable GSAP mandala reveal.

## 2. Environment Variables
See `.env.example`:
- `GEMINI_API_KEY`: Optional server-side key.
- `APP_URL`: Canonical deployment URL.
- `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`: Optional client configuration for Supabase PostgreSQL + Storage (`src/lib/supabase.ts`).
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only secret (never expose via `VITE_*`).

## 3. Database & Security Rules
### Firebase Firestore (Active Cloud Persistence)
- Schema blueprint: `firebase-blueprint.json`
- Production security rules: `firestore.rules` (linted with `@firebase/eslint-plugin-security-rules`)
- Public visitors can only read `status == 'published'` invitations and submit validated RSVPs; public `get`/`list` on `rsvps` is strictly blocked.

### Supabase PostgreSQL Migration & RLS (Production Export)
- Migration file: `supabase/migrations/0001_wedding_platform.sql`
- Apply with Supabase CLI:
  ```bash
  supabase db push
  ```
- Includes relational tables (`invitations`, `invitation_events`, `gallery_items`, `rsvp_responses`), indexes, `updated_at` trigger, `invitation-media` storage bucket, and strict Row Level Security policies.

## 4. Deployment (Vercel)
- `vercel.json` configures SPA rewrites for `/i/:slug` and `/admin`.
- Build command: `npm run build` -> output directory `dist`.
- **File Uploads on Vercel**: Vercel serves the app as a static SPA without Express (`server.ts`). To support durable uploads for **all file types up to 50 MB** (videos like 4K MP4s, PDFs, HEIC, documents, high-res photos) on Vercel:
  1. Run `supabase/migrations/0002_storage_media_bucket.sql` (or the full `0001_wedding_platform.sql`) in your Supabase SQL Editor (creates the public `invitation-media` bucket with a 50 MB file size limit and guest upload policies).
  2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (and optionally `VITE_SUPABASE_STORAGE_BUCKET=invitation-media`) in Vercel **Project Settings → Environment Variables**, then redeploy.
- Without Supabase configured on a static host, compressed photos (up to ~350 KB) automatically save directly to Firestore so image uploads still work immediately.

## 5. Testing
Run unit tests with Node's built-in test runner via `tsx`:
```bash
npx --yes tsx --test src/utils/countdown.test.ts src/utils/validation.test.ts src/utils/csv.test.ts firestore.rules.test.ts
```
Run TypeScript check and production build:
```bash
npm run lint && npm run build
```
