create table if not exists projects (
  id text primary key,
  owner_sub text not null,
  name text not null,
  data text not null,
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_updated_idx
  on projects (owner_sub, updated_at desc);
