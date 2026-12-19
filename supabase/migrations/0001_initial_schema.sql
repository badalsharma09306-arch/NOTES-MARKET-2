-- ============================================================================
-- NotesMarket: Complete PostgreSQL Schema, Indexes, Triggers, RLS & Storage
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Profiles (linked 1:1 to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  university text not null default '',
  course text not null default '',
  semester text not null default '',
  department text not null default '',
  bio text default '',
  total_earnings numeric(10, 2) not null default 0 check (total_earnings >= 0),
  is_banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Admin roles (never rely on user_metadata for authorization)
create table if not exists public.admin_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Notes
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) >= 3 and char_length(title) <= 200),
  description text not null check (char_length(description) >= 10 and char_length(description) <= 3000),
  university text not null,
  course text not null,
  department text not null,
  semester text not null,
  subject text not null,
  unit_number text,
  language text not null default 'English',
  is_free boolean not null default true,
  price numeric(10, 2) not null default 0 check (price >= 0 and price <= 10000),
  file_path text not null,
  file_name text not null,
  file_size bigint not null check (file_size > 0),
  page_count int,
  verification_status text not null default 'PENDING'
    check (verification_status in ('PENDING', 'APPROVED', 'NEEDS_REVIEW', 'REJECTED')),
  is_published boolean not null default false,
  average_rating numeric(3, 2) not null default 0 check (average_rating >= 0 and average_rating <= 5),
  reviews_count int not null default 0 check (reviews_count >= 0),
  downloads_count int not null default 0 check (downloads_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- AI Verification Reports (1:1 with notes)
create table if not exists public.notes_ai_verification (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null unique references public.notes(id) on delete cascade,
  relevance_score int not null check (relevance_score >= 0 and relevance_score <= 100),
  title_match boolean not null,
  description_match boolean not null,
  subject_match boolean not null,
  semester_match boolean not null,
  detected_topics jsonb not null default '[]'::jsonb,
  irrelevant_topics jsonb not null default '[]'::jsonb,
  content_summary text not null,
  quality_issues jsonb not null default '[]'::jsonb,
  verification_status text not null check (verification_status in ('APPROVED', 'NEEDS_REVIEW', 'REJECTED')),
  reason text not null,
  extracted_text_preview text,
  model_used text,
  admin_override_by uuid references public.profiles(id) on delete set null,
  admin_override_reason text,
  admin_overridden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Purchases
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  status text not null default 'CREATED' check (status in ('CREATED', 'PAID', 'FAILED', 'REFUNDED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent duplicate completed purchases for the same user & note
create unique index if not exists purchases_buyer_note_paid_idx
  on public.purchases (buyer_id, note_id)
  where status = 'PAID';

-- Transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  platform_fee numeric(10, 2) not null default 0 check (platform_fee >= 0),
  seller_earning numeric(10, 2) not null default 0 check (seller_earning >= 0),
  currency text not null default 'INR',
  gateway text not null default 'razorpay',
  gateway_order_id text,
  gateway_payment_id text,
  gateway_signature text,
  status text not null default 'PENDING' check (status in ('PENDING', 'CAPTURED', 'FAILED', 'REFUNDED')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating >= 1 and rating <= 5),
  comment text check (char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (note_id, user_id)
);

-- Downloads (tracks free & paid accesses)
create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  downloaded_at timestamptz not null default now()
);

-- Favorites
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (note_id, user_id)
);

-- Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) >= 3 and char_length(reason) <= 300),
  details text check (char_length(details) <= 2000),
  status text not null default 'OPEN' check (status in ('OPEN', 'REVIEWED', 'RESOLVED', 'DISMISSED')),
  resolved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info' check (type in ('info', 'success', 'warning', 'error')),
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_notes_uploader_id on public.notes(uploader_id);
create index if not exists idx_notes_published_status on public.notes(is_published, verification_status);
create index if not exists idx_notes_subject on public.notes(subject);
create index if not exists idx_notes_university on public.notes(university);
create index if not exists idx_notes_course_semester on public.notes(course, semester);
create index if not exists idx_notes_created_at on public.notes(created_at desc);
create index if not exists idx_notes_downloads_count on public.notes(downloads_count desc);
create index if not exists idx_notes_average_rating on public.notes(average_rating desc);

create index if not exists idx_ai_verification_note_id on public.notes_ai_verification(note_id);
create index if not exists idx_ai_verification_status on public.notes_ai_verification(verification_status);

create index if not exists idx_purchases_buyer_id on public.purchases(buyer_id);
create index if not exists idx_purchases_seller_id on public.purchases(seller_id);
create index if not exists idx_purchases_note_id on public.purchases(note_id);

create index if not exists idx_transactions_buyer_id on public.transactions(buyer_id);
create index if not exists idx_transactions_seller_id on public.transactions(seller_id);
create index if not exists idx_transactions_gateway_order_id on public.transactions(gateway_order_id);

create index if not exists idx_reviews_note_id on public.reviews(note_id);
create index if not exists idx_reviews_user_id on public.reviews(user_id);

create index if not exists idx_downloads_user_id on public.downloads(user_id);
create index if not exists idx_downloads_note_id on public.downloads(note_id);

create index if not exists idx_favorites_user_id on public.favorites(user_id);
create index if not exists idx_favorites_note_id on public.favorites(note_id);

create index if not exists idx_reports_status on public.reports(status);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);

-- ============================================================================
-- 3. FUNCTIONS & TRIGGERS
-- ============================================================================

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trg_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

create trigger trg_notes_ai_verification_updated_at
  before update on public.notes_ai_verification
  for each row execute function public.set_updated_at();

create trigger trg_purchases_updated_at
  before update on public.purchases
  for each row execute function public.set_updated_at();

create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

create trigger trg_reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Recompute note average_rating and reviews_count on review changes
create or replace function public.update_note_rating_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_note_id uuid;
begin
  target_note_id := coalesce(new.note_id, old.note_id);
  update public.notes
  set
    average_rating = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where note_id = target_note_id), 0),
    reviews_count = (select count(*) from public.reviews where note_id = target_note_id)
  where id = target_note_id;
  return null;
end;
$$;

create trigger trg_reviews_stats_insert
  after insert on public.reviews
  for each row execute function public.update_note_rating_stats();

create trigger trg_reviews_stats_update
  after update on public.reviews
  for each row execute function public.update_note_rating_stats();

create trigger trg_reviews_stats_delete
  after delete on public.reviews
  for each row execute function public.update_note_rating_stats();

-- Helper function to check admin role safely
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_roles where user_id = uid
  );
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.notes enable row level security;
alter table public.notes_ai_verification enable row level security;
alter table public.purchases enable row level security;
alter table public.transactions enable row level security;
alter table public.reviews enable row level security;
alter table public.downloads enable row level security;
alter table public.favorites enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;

-- PROFILES
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ADMIN ROLES
create policy "Users can check their own admin role"
  on public.admin_roles for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin((select auth.uid())));

-- NOTES
create policy "Published approved notes are viewable by everyone"
  on public.notes for select
  to anon, authenticated
  using (
    (is_published = true and verification_status = 'APPROVED')
    or (select auth.uid()) = uploader_id
    or public.is_admin((select auth.uid()))
  );

create policy "Authenticated users can insert their own pending notes"
  on public.notes for insert
  to authenticated
  with check (
    (select auth.uid()) = uploader_id
    and is_published = false
    and verification_status = 'PENDING'
  );

create policy "Uploaders can update their own notes"
  on public.notes for update
  to authenticated
  using ((select auth.uid()) = uploader_id or public.is_admin((select auth.uid())))
  with check ((select auth.uid()) = uploader_id or public.is_admin((select auth.uid())));

create policy "Uploaders and admins can delete notes"
  on public.notes for delete
  to authenticated
  using ((select auth.uid()) = uploader_id or public.is_admin((select auth.uid())));

-- NOTES AI VERIFICATION
create policy "Verification reports viewable by uploader, admin, or for published notes"
  on public.notes_ai_verification for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.notes n
      where n.id = note_id
        and (
          (n.is_published = true and n.verification_status = 'APPROVED')
          or n.uploader_id = (select auth.uid())
          or public.is_admin((select auth.uid()))
        )
    )
  );

-- PURCHASES (Read-only for buyer/seller/admin; writes happen via service_role on server)
create policy "Buyers, sellers, and admins can view relevant purchases"
  on public.purchases for select
  to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
    or public.is_admin((select auth.uid()))
  );

-- TRANSACTIONS (Read-only for buyer/seller/admin; writes happen via service_role on server)
create policy "Buyers, sellers, and admins can view relevant transactions"
  on public.transactions for select
  to authenticated
  using (
    (select auth.uid()) = buyer_id
    or (select auth.uid()) = seller_id
    or public.is_admin((select auth.uid()))
  );

-- REVIEWS
create policy "Reviews on published notes are viewable by everyone"
  on public.reviews for select
  to anon, authenticated
  using (true);

create policy "Authenticated users who accessed note can create review"
  on public.reviews for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      exists (select 1 from public.downloads d where d.note_id = reviews.note_id and d.user_id = (select auth.uid()))
      or exists (select 1 from public.purchases p where p.note_id = reviews.note_id and p.buyer_id = (select auth.uid()) and p.status = 'PAID')
    )
  );

create policy "Users can update their own reviews"
  on public.reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users and admins can delete reviews"
  on public.reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin((select auth.uid())));

-- DOWNLOADS
create policy "Users can view their own downloads and admins can view all"
  on public.downloads for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin((select auth.uid())));

-- FAVORITES
create policy "Users can view their own favorites"
  on public.favorites for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own favorites"
  on public.favorites for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove their own favorites"
  on public.favorites for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- REPORTS
create policy "Users can view their own reports and admins view all"
  on public.reports for select
  to authenticated
  using ((select auth.uid()) = reporter_id or public.is_admin((select auth.uid())));

create policy "Authenticated users can create reports"
  on public.reports for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

create policy "Admins can update reports"
  on public.reports for update
  to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

-- NOTIFICATIONS
create policy "Users can view their own notifications"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can mark their own notifications as read"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================

-- Private bucket for PDF notes (accessed via server-verified signed URLs only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'notes-pdfs',
  'notes-pdfs',
  false,
  209715200, -- 200 MB
  array['application/pdf']
)
on conflict (id) do nothing;

-- Public bucket for profile avatars
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Storage RLS for notes-pdfs: uploaders can upload/read/update/delete inside their own folder (<user_id>/...)
create policy "Uploaders can upload PDFs to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'notes-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Uploaders and admins can read their own PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'notes-pdfs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin((select auth.uid()))
    )
  );

create policy "Uploaders can update their own PDFs"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'notes-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'notes-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Uploaders and admins can delete their own PDFs"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'notes-pdfs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin((select auth.uid()))
    )
  );

-- Storage RLS for avatars
create policy "Avatars are publicly readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Prevent non-admin client updates from self-approving or publishing notes
create or replace function public.protect_note_verification_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Allow service_role (where auth.uid() is null) or admins to change verification_status / is_published
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.verification_status := old.verification_status;
    new.is_published := old.is_published;
    new.downloads_count := old.downloads_count;
    new.average_rating := old.average_rating;
    new.reviews_count := old.reviews_count;
  end if;
  return new;
end;
$$;

create trigger trg_protect_note_verification_fields
  before update on public.notes
  for each row execute function public.protect_note_verification_fields();

-- ============================================================================
-- 6. EXPLICIT ROLE GRANTS FOR SUPABASE DATA API (POSTGREST)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
