-- Multi-screenshot support for portfolio_projects, mirroring the existing
-- artwork_images pattern used for the ayodeleart artworks table.
-- portfolio_projects.screenshot_url stays as-is and continues to hold the
-- COVER image; this table holds any additional gallery screenshots.

create table if not exists portfolio_project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references portfolio_projects(id) on delete cascade,
  url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists portfolio_project_images_project_id_idx
  on portfolio_project_images (project_id, sort_order);

alter table portfolio_project_images enable row level security;

-- Public read (same posture as portfolio_projects) so the site can render
-- galleries without auth; writes go through the service-role admin API only.
create policy "public read portfolio_project_images"
  on portfolio_project_images for select
  using (true);
