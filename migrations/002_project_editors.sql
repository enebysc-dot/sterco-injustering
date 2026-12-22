alter table projects add column if not exists created_by text not null default '';
alter table projects add column if not exists updated_by text not null default '';

create index if not exists projects_shared_updated_idx
  on projects (owner_sub, updated_at desc);
