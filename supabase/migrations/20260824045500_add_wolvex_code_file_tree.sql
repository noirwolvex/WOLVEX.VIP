alter table public.code_files add column if not exists kind text not null default 'file' check (kind in ('file','folder'));
alter table public.code_files add column if not exists parent_id uuid references public.code_files(id) on delete cascade;
alter table public.code_files alter column content drop not null;
alter table public.code_files drop constraint if exists code_files_name_key;
create index if not exists code_files_parent_id_idx on public.code_files(parent_id);
create index if not exists code_files_project_parent_idx on public.code_files(project_id,parent_id);
