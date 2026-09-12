import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from('portfolio_projects')
    .select('*, portfolio_project_images(id, url, sort_order)')
    .eq('site', 'dev')
    .order('sort_order', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ projects: data });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  // `images` is the full ordered gallery — images[0] becomes the cover
  // (screenshot_url), the rest are stored in portfolio_project_images.
  // `screenshot_url` is still accepted on its own for backwards compatibility.
  const { title, description, live_url, screenshot_url, images, tech } = body;

  const gallery: string[] = Array.isArray(images) ? images : [];
  const cover = gallery[0] || screenshot_url || null;

  if (!title || !live_url) {
    return NextResponse.json({ error: 'title and live_url are required' }, { status: 400 });
  }

  const supabase = supabaseServer();
  const { data: countRows } = await supabase.from('portfolio_projects').select('id').eq('site', 'dev');
  const sort_order = countRows?.length ?? 0;

  const { data: project, error } = await supabase
    .from('portfolio_projects')
    .insert({
      title,
      description: description || '',
      live_url,
      screenshot_url: cover,
      tech: tech || [],
      site: 'dev',
      sort_order,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const extra = gallery.slice(1);
  if (extra.length > 0) {
    const rows = extra.map((url, i) => ({ project_id: project.id, url, sort_order: i }));
    const { error: imgErr } = await supabase.from('portfolio_project_images').insert(rows);
    if (imgErr) return NextResponse.json({ error: imgErr.message }, { status: 500 });
  }

  return NextResponse.json({ project });
}
