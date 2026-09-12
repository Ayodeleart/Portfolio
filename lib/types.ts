export type ProjectImage = {
  id: string;
  url: string;
  sort_order: number;
};

export type Project = {
  id: string;
  title: string;
  description: string;
  live_url: string;
  screenshot_url: string | null;
  tech: string[];
  portfolio_project_images?: ProjectImage[];
};

/** Cover + gallery images, in display order, de-duped and null-filtered. */
export function projectScreenshots(project: Project): string[] {
  const gallery = (project.portfolio_project_images || [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((img) => img.url);
  const shots = project.screenshot_url ? [project.screenshot_url, ...gallery] : gallery;
  return Array.from(new Set(shots.filter(Boolean)));
}
