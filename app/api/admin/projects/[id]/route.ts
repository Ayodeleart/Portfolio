import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json();
  // `images` isn't a column on portfolio_projects - it lives in the related
  // portfolio_project_images table, so pull it out before the column update.
  const { images, ...columns } = body;
  const supabase = supabaseServer();

  const { data, error } = await supabase
    .from('portfolio_projects')
    .update({ ...columns, updated_at: new Date().toISOString() })
    .eq('id', params.id)
    .select('*, portfolio_project_images(id, url, sort_order)')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (Array.isArray(images)) {
    // Full replace: clear the existing gallery, then re-insert in order.
    // Keeps this endpoint idempotent for reordering/adding/removing shots.
    const { error: delErr } = await supabase
      .from('portfolio_project_images')
      .delete()
      .eq('project_id', params.id);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

    if (images.length > 0) {
      const rows = images.map((url: string, i: number) => ({ project_id: params.id, url, sort_order: i }));
      const { error: imgErr } = await supabase.from('portfolio_project_images').insert(rows);
      if (imgErr) return NextResponse.json({ error: imgErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ project: data });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const supabase = supabaseServer();
  const { error } = await supabase.from('portfolio_projects').delete().eq('id', params.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
