import HeroSection from '@/components/home/HeroSection';
import AboutSection from '@/components/home/AboutSection';
import ServicesSection from '@/components/home/ServicesSection';
import ProjectFeed from '@/components/home/ProjectFeed';
import ProjectsSection from '@/components/home/ProjectsSection';
import ContactSection from '@/components/home/ContactSection';
import { supabasePublic } from '@/lib/supabase';
import { projectScreenshots } from '@/lib/types';

export const revalidate = 0; // always fresh, so admin changes show immediately

export default async function Home() {
  const supabase = supabasePublic();
  const [settings, projects, links] = await Promise.all([
    supabase.from('portfolio_settings').select('hero_image_url').eq('id', 1).single(),
    supabase
      .from('portfolio_projects')
      .select('*, portfolio_project_images(id, url, sort_order)')
      .eq('site', 'dev')
      .order('sort_order', { ascending: true }),
    supabase.from('portfolio_social_links').select('*'),
  ]);

  // app screenshots for the hero: each project's cover first, then the rest of its gallery
  const shots = Array.from(new Set((projects.data || []).flatMap((p) => projectScreenshots(p)))).slice(0, 12);

  return (
    <main style={{ background: '#0C0C0C', overflowX: 'clip' }}>
      <HeroSection portraitUrl={settings.data?.hero_image_url} shots={shots} />
      <ProjectsSection projects={projects.data || []} />
      <ProjectFeed projects={projects.data || []} />
      <AboutSection />
      <ServicesSection />
      <ContactSection links={links.data || []} />
    </main>
  );
}
