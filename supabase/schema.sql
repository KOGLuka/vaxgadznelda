-- Run this SQL in Supabase Dashboard -> SQL Editor to enable serverless Chat, DM Inbox,
-- Student Directory, Friends, Lecturers, Library, Progress Sync, and File Storage.

create extension if not exists pgcrypto;

-- 1. Student Progress & Settings Sync
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Uploaded Study PDFs Metadata
create table if not exists public.pdfs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  subj text not null default '',
  semester text not null default '',
  folder text not null default '',
  path text not null,
  created_at timestamptz not null default now()
);

-- 3. Public Chat Room Messages (Realtime)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  body text,
  file_path text,
  file_name text,
  file_type text,
  created_at timestamptz not null default now()
);

-- 4. Private Direct Messages / Inbox (Realtime)
create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  from_uid text not null,
  from_name text not null,
  to_uid text not null,
  to_name text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Student Directory Profiles & Leaderboard Stats
create table if not exists public.student_profiles (
  uid text primary key,
  student_code text not null,
  name text not null,
  handle text not null,
  track text not null default 'bssa',
  avatar_url text,
  today_answered integer not null default 0,
  xp_points integer not null default 0,
  duel_wins integer not null default 0,
  streak_days integer not null default 0,
  accuracy_pct integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.student_profiles add column if not exists xp_points integer not null default 0;
alter table public.student_profiles add column if not exists duel_wins integer not null default 0;
alter table public.student_profiles add column if not exists streak_days integer not null default 0;
alter table public.student_profiles add column if not exists accuracy_pct integer not null default 0;
alter table public.student_profiles add column if not exists university_id text;
alter table public.student_profiles add column if not exists university_name text;
alter table public.student_profiles add column if not exists faculty_id text;
alter table public.student_profiles add column if not exists faculty_name text;
alter table public.student_profiles add column if not exists account_status text not null default 'active';

-- 6. Friend Requests & Friendships
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_uid text not null,
  to_uid text not null,
  created_at timestamptz not null default now(),
  unique (from_uid, to_uid)
);

create table if not exists public.friendships (
  user_uid text not null,
  friend_uid text not null,
  created_at timestamptz not null default now(),
  primary key (user_uid, friend_uid)
);

-- 7. Lecturers Directory
create table if not exists public.lecturers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  title text not null default 'ლექტორი',
  department text not null default '',
  subject_name text not null,
  track text not null default 'bssa',
  email text,
  office_hours text not null default 'შეთანხმებით',
  room_or_link text,
  bio text,
  owner_uid text,
  created_at timestamptz not null default now()
);

-- 8. Shared Library Items
create table if not exists public.library_items (
  id text primary key,
  owner_uid text not null,
  owner_name text not null default 'სტუდენტი',
  visibility text not null default 'public',
  kind text not null default 'youtube',
  title text not null,
  category text not null default 'ზოგადი',
  author_or_channel text,
  url text,
  youtube_id text,
  youtube_playlist_id text,
  pdf_id text,
  pdf_url text,
  notes text,
  created_at timestamptz not null default now()
);

-- 9. Real-time 1v1 Quiz Duels
create table if not exists public.quiz_duels (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  host_uid text not null,
  host_name text not null,
  guest_uid text,
  guest_name text,
  track text not null default 'bssa',
  subject_key text not null,
  subject_name text not null,
  question_count integer not null default 10,
  question_seed integer not null,
  status text not null default 'waiting',
  host_score integer not null default 0,
  guest_score integer not null default 0,
  host_progress integer not null default 0,
  guest_progress integer not null default 0,
  host_finished boolean not null default false,
  guest_finished boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. Persistent Comment Sessions (Quiz, Universities, Community Forum)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  thread_key text not null,
  author_uid text not null,
  author_name text not null,
  author_avatar text,
  author_university text,
  author_faculty text,
  body text not null,
  likes_count integer not null default 0,
  liked_by jsonb not null default '[]'::jsonb,
  parent_id text,
  created_at timestamptz not null default now()
);

-- 11. Developer User Moderation & Status Controls
create table if not exists public.user_controls (
  uid text primary key,
  status text not null default 'active',
  reason text,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.progress enable row level security;
alter table public.pdfs enable row level security;
alter table public.messages enable row level security;
alter table public.direct_messages enable row level security;
alter table public.student_profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.lecturers enable row level security;
alter table public.library_items enable row level security;
alter table public.quiz_duels enable row level security;
alter table public.comments enable row level security;
alter table public.user_controls enable row level security;

-- Policies for progress & pdfs (authenticated user owns their data)
drop policy if exists "Users manage own progress" on public.progress;
create policy "Users manage own progress" on public.progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own pdfs" on public.pdfs;
create policy "Users manage own pdfs" on public.pdfs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Policies for Public Chat, Direct Messages, Profiles, Friends, Lecturers & Library
-- (Supports both logged-in Supabase Auth users and BSSA passcode / guest students)
drop policy if exists "Public chat read all" on public.messages;
create policy "Public chat read all" on public.messages for select using (true);
drop policy if exists "Public chat insert" on public.messages;
create policy "Public chat insert" on public.messages for insert with check (true);
drop policy if exists "Public chat delete" on public.messages;
create policy "Public chat delete" on public.messages for delete using (true);

drop policy if exists "DM full access" on public.direct_messages;
create policy "DM full access" on public.direct_messages for all using (true) with check (true);

drop policy if exists "Profiles full access" on public.student_profiles;
create policy "Profiles full access" on public.student_profiles for all using (true) with check (true);

drop policy if exists "Friend requests access" on public.friend_requests;
create policy "Friend requests access" on public.friend_requests for all using (true) with check (true);

drop policy if exists "Friendships access" on public.friendships;
create policy "Friendships access" on public.friendships for all using (true) with check (true);

drop policy if exists "Lecturers access" on public.lecturers;
create policy "Lecturers access" on public.lecturers for all using (true) with check (true);

drop policy if exists "Library access" on public.library_items;
create policy "Library access" on public.library_items for all using (true) with check (true);

drop policy if exists "Quiz duels access" on public.quiz_duels;
create policy "Quiz duels access" on public.quiz_duels for all using (true) with check (true);

drop policy if exists "Comments full access" on public.comments;
create policy "Comments full access" on public.comments for all using (true) with check (true);

drop policy if exists "User controls access" on public.user_controls;
create policy "User controls access" on public.user_controls for all using (true) with check (true);

-- Storage Buckets (chat attachments + PDFs)
insert into storage.buckets (id, name, public)
values ('chat', 'chat', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('pdfs', 'pdfs', true)
on conflict (id) do update set public = true;

drop policy if exists "Chat storage read" on storage.objects;
create policy "Chat storage read" on storage.objects for select using (bucket_id in ('chat', 'pdfs'));
drop policy if exists "Chat storage upload" on storage.objects;
create policy "Chat storage upload" on storage.objects for insert with check (bucket_id in ('chat', 'pdfs'));
drop policy if exists "Chat storage delete" on storage.objects;
create policy "Chat storage delete" on storage.objects for delete using (bucket_id in ('chat', 'pdfs'));

-- Enable Supabase Realtime for Chat, DM Inbox, Profiles & Quiz Duels
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'
  ) then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'quiz_duels'
  ) then
    alter publication supabase_realtime add table public.quiz_duels;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comments'
  ) then
    alter publication supabase_realtime add table public.comments;
  end if;
end $$;
