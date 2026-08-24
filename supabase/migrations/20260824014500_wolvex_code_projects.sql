create table if not exists public.code_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.code_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.code_projects(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  language text not null default 'text',
  content text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists code_projects_owner_id_idx on public.code_projects(owner_id);
create index if not exists code_files_project_id_idx on public.code_files(project_id);

alter table public.code_projects enable row level security;
alter table public.code_files enable row level security;

drop policy if exists "code_projects_owner_read" on public.code_projects;
drop policy if exists "code_projects_owner_insert" on public.code_projects;
drop policy if exists "code_projects_owner_update" on public.code_projects;
drop policy if exists "code_projects_owner_delete" on public.code_projects;
create policy "code_projects_owner_read" on public.code_projects for select using (auth.uid() = owner_id);
create policy "code_projects_owner_insert" on public.code_projects for insert with check (auth.uid() = owner_id);
create policy "code_projects_owner_update" on public.code_projects for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "code_projects_owner_delete" on public.code_projects for delete using (auth.uid() = owner_id);

drop policy if exists "code_files_owner_read" on public.code_files;
drop policy if exists "code_files_owner_insert" on public.code_files;
drop policy if exists "code_files_owner_update" on public.code_files;
drop policy if exists "code_files_owner_delete" on public.code_files;
create policy "code_files_owner_read" on public.code_files for select using (exists (select 1 from public.code_projects p where p.id = project_id and p.owner_id = auth.uid()));
create policy "code_files_owner_insert" on public.code_files for insert with check (exists (select 1 from public.code_projects p where p.id = project_id and p.owner_id = auth.uid()));
create policy "code_files_owner_update" on public.code_files for update using (exists (select 1 from public.code_projects p where p.id = project_id and p.owner_id = auth.uid())) with check (exists (select 1 from public.code_projects p where p.id = project_id and p.owner_id = auth.uid()));
create policy "code_files_owner_delete" on public.code_files for delete using (exists (select 1 from public.code_projects p where p.id = project_id and p.owner_id = auth.uid()));
