-- =============================================================================
-- Vivaha Atelier: Standalone Supabase Storage Setup (Media & Video Uploads)
-- Paste this into Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Allows public reads and uploads up to 50 MB (photos, MP4 videos, PDFs, etc.)
-- inside the `invitation-media` bucket (folder: `guest-uploads/`).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invitation-media', 'invitation-media', true, 52428800, null)
on conflict (id) do update
  set public = true,
      file_size_limit = 52428800,
      allowed_mime_types = null;

drop policy if exists "Public can view invitation media" on storage.objects;
create policy "Public can view invitation media"
  on storage.objects for select
  using (bucket_id = 'invitation-media');

drop policy if exists "Guests and clients can upload to guest-uploads folder" on storage.objects;
create policy "Guests and clients can upload to guest-uploads folder"
  on storage.objects for insert
  with check (
    bucket_id = 'invitation-media'
    and (storage.foldername(name))[1] = 'guest-uploads'
  );
