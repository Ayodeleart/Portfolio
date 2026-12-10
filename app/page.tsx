import HeroSection from '@/components/home/HeroSection';
import MarqueeSection from '@/components/home/MarqueeSection';
import AboutSection from '@/components/home/AboutSection';
import ServicesSection from '@/components/home/ServicesSection';
import ProjectsSection from '@/components/home/ProjectsSection';
import ContactSection from '@/components/home/ContactSection';
import { supabasePublic } from '@/lib/supabase';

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

  return (
    <main style={{ background: '#0C0C0C', overflowX: 'clip' }}>
      <HeroSection portraitUrl={settings.data?.hero_image_url} />
      <MarqueeSection projects={projects.data || []} />
      <AboutSection />
      <ServicesSection />
      <ProjectsSection projects={projects.data || []} />
      <ContactSection links={links.data || []} />
    </main>
  );
}
