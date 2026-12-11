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

export const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url);

/** The recorded preview of the live site (stored with the project's images, recognised by its file type). */
export function projectVideo(project: Project): string | null {
  const v = (project.portfolio_project_images || [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((img) => isVideoUrl(img.url));
  return v ? v.url : null;
}

/** Cover + gallery images, in display order, de-duped and null-filtered. Recordings are not images. */
export function projectScreenshots(project: Project): string[] {
  const gallery = (project.portfolio_project_images || [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((img) => img.url)
    .filter((u) => !isVideoUrl(u));
  const shots = project.screenshot_url ? [project.screenshot_url, ...gallery] : gallery;
  return Array.from(new Set(shots.filter(Boolean)));
}
