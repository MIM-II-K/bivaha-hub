-- =============================================================================
-- Vivaha Atelier: Multi-Theme Wedding Invitation Platform
-- Supabase PostgreSQL Schema, Indexes, Triggers, Storage & Row Level Security
-- =============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- Enumerations
do $$ begin
  create type public.invitation_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invitation_theme as enum (
    'contemporary-nepali',
    'royal-heritage',
    'modern-minimalist',
    'garden-romance',
    'cinematic-noir',
    'destination-wedding',
    'modern-editorial',
    'fairytale-dream'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.rsvp_attendance as enum ('attending', 'declining', 'pending');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 1. Invitations Table
-- -----------------------------------------------------------------------------
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$' and char_length(slug) between 3 and 96),
  custom_domain text unique check (custom_domain is null or char_length(custom_domain) <= 253),
  theme_id public.invitation_theme not null default 'contemporary-nepali',
  status public.invitation_status not null default 'draft',
  primary_language text not null default 'bilingual' check (primary_language in ('en', 'ne', 'bilingual')),
  event_date_iso timestamptz not null,
  timezone text not null default 'Asia/Kathmandu',
  rsvp_enabled boolean not null default true,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_invitations_slug on public.invitations(slug);
create index if not exists idx_invitations_owner on public.invitations(owner_id);
create index if not exists idx_invitations_status on public.invitations(status);
create index if not exists idx_invitations_custom_domain on public.invitations(custom_domain) where custom_domain is not null;

-- -----------------------------------------------------------------------------
-- 2. Wedding Events Table
-- -----------------------------------------------------------------------------
create table if not exists public.invitation_events (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  title_en text not null check (char_length(title_en) between 1 and 160),
  title_ne text default '',
  date_time_iso timestamptz not null,
  venue_name text not null check (char_length(venue_name) between 1 and 200),
  venue_address text default '',
  dress_code text default '',
  description_en text default '',
  description_ne text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_events_invitation_order on public.invitation_events(invitation_id, sort_order);

-- -----------------------------------------------------------------------------
-- 3. Gallery Items Table
-- -----------------------------------------------------------------------------
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  storage_path text,
  url text not null check (char_length(url) between 1 and 2048),
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  caption_en text default '',
  caption_ne text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_invitation_order on public.gallery_items(invitation_id, sort_order);

-- -----------------------------------------------------------------------------
-- 4. Private RSVP Responses Table (PII Isolated)
-- -----------------------------------------------------------------------------
create table if not exists public.rsvp_responses (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 1 and 120),
  email text default '' check (char_length(email) <= 180),
  phone text default '' check (char_length(phone) <= 40),
  attendance public.rsvp_attendance not null,
  guest_count integer not null default 1 check (guest_count between 1 and 20),
  attending_events text[] not null default '{}',
  meal_preference text default '',
  message text default '' check (char_length(message) <= 800),
  guest_token text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_rsvp_invitation_created on public.rsvp_responses(invitation_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 5. Updated-At Trigger
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_invitations_updated_at on public.invitations;
create trigger trg_invitations_updated_at
  before update on public.invitations
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Row Level Security (RLS) Policies
-- -----------------------------------------------------------------------------
alter table public.invitations enable row level security;
alter table public.invitation_events enable row level security;
alter table public.gallery_items enable row level security;
alter table public.rsvp_responses enable row level security;

-- Invitations: public sees only published; owners manage their own
create policy "Public can read published invitations"
  on public.invitations for select
  using (status = 'published' or auth.uid() = owner_id);

create policy "Owners can insert invitations"
  on public.invitations for insert
  with check (auth.uid() = owner_id);

create policy "Owners can update own invitations"
  on public.invitations for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners can delete own invitations"
  on public.invitations for delete
  using (auth.uid() = owner_id);

-- Events: public sees events of published invitations; owners manage own
create policy "Public can read events of published invitations"
  on public.invitation_events for select
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and (i.status = 'published' or i.owner_id = auth.uid())
    )
  );

create policy "Owners can manage events"
  on public.invitation_events for all
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  );

-- Gallery: public sees gallery of published invitations; owners manage own
create policy "Public can read gallery of published invitations"
  on public.gallery_items for select
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and (i.status = 'published' or i.owner_id = auth.uid())
    )
  );

create policy "Owners can manage gallery items"
  on public.gallery_items for all
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  );

-- RSVPs: public can INSERT only for published + rsvp_enabled invitations; NEVER read!
create policy "Public can submit RSVP to published invitations"
  on public.rsvp_responses for insert
  with check (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id
        and i.status = 'published'
        and i.rsvp_enabled = true
    )
  );

create policy "Owners can read and manage RSVPs"
  on public.rsvp_responses for select
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  );

create policy "Owners can update RSVPs"
  on public.rsvp_responses for update
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  );

create policy "Owners can delete RSVPs"
  on public.rsvp_responses for delete
  using (
    exists (
      select 1 from public.invitations i
      where i.id = invitation_id and i.owner_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 7. Supabase Storage Bucket & Policies (Invitation Media)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('invitation-media', 'invitation-media', true, 52428800)
on conflict (id) do update
  set public = true,
      file_size_limit = 52428800;

drop policy if exists "Public can view invitation media" on storage.objects;
create policy "Public can view invitation media"
  on storage.objects for select
  using (bucket_id = 'invitation-media');

drop policy if exists "Authenticated admins can upload to own folder" on storage.objects;
create policy "Authenticated admins can upload to own folder"
  on storage.objects for insert
  with check (
    bucket_id = 'invitation-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated admins can delete own media" on storage.objects;
create policy "Authenticated admins can delete own media"
  on storage.objects for delete
  using (
    bucket_id = 'invitation-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Guests and clients can upload to guest-uploads folder" on storage.objects;
create policy "Guests and clients can upload to guest-uploads folder"
  on storage.objects for insert
  with check (
    bucket_id = 'invitation-media'
    and (storage.foldername(name))[1] = 'guest-uploads'
  );
