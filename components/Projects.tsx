import { supabasePublic } from '@/lib/supabase';
import ProjectsGrid from './ProjectsGrid';

export const revalidate = 0; // always fresh, same pattern used on other projects

export default async function Projects() {
  const supabase = supabasePublic();
  const { data: projects } = await supabase
    .from('portfolio_projects')
    .select('*, portfolio_project_images(id, url, sort_order)')
    .eq('site', 'dev')
    .order('sort_order', { ascending: true });

  return (
    <section id="selected-work" className="relative w-full bg-black text-white">
      <ProjectsGrid projects={projects || []} />
    </section>
  );
}
