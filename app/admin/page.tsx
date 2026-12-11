'use client';

import { parseFrames, serializeFrames } from '@/lib/frames';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabasePublic } from '@/lib/supabase';
import { Project, projectScreenshots, projectVideo } from '@/lib/types';

const PLATFORMS = ['x', 'instagram', 'whatsapp', 'facebook'] as const;

export default function AdminPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [loadingList, setLoadingList] = useState(true);
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // hero image
  const [heroFrames, setHeroFrames] = useState<string[]>([]);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroSaving, setHeroSaving] = useState(false);

  // form state
  const [title, setTitle] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [tech, setTech] = useState('');
  const [description, setDescription] = useState('');
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLElement>(null);

  const showError = (text: string) => setBanner({ type: 'error', text });
  const showSuccess = (text: string) => setBanner({ type: 'success', text });

  // Uploads go straight from the browser to Supabase Storage instead of
  // through our API route. Routing large files through a Vercel serverless
  // function hits its ~4.5MB body limit and fails with a generic "Load
  // failed" - this was the actual bug behind the hero upload not working.
  // Phones crash decoding huge originals, so images are scaled down before they are stored.
  const shrinkImage = async (file: File, max: number): Promise<File> => {
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      if (k === 1 && file.size < 700_000) { bmp.close(); return file; }
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'; // PNG keeps cut-out transparency
      const blob: Blob | null = await new Promise((r) => c.toBlob(r, type, 0.85));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, type === 'image/png' ? '.png' : '.jpg'), { type });
    } catch {
      return file;
    }
  };

  const uploadToStorage = async (original: File, prefix: string): Promise<string> => {
    const file = await shrinkImage(original, prefix === 'hero' ? 1200 : 1600);
    const supabase = supabasePublic();
    const ext = file.name.split('.').pop();
    const path = `${prefix}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from('octopusfur-media')
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('octopusfur-media').getPublicUrl(path);
    return data.publicUrl;
  };

  const loadProjects = async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/projects');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load projects');
      setProjects(data.projects || []);
    } catch (err: any) {
      showError(err.message);
    } finally {
      setLoadingList(false);
    }
  };

  const loadLinks = async () => {
    try {
      const res = await fetch('/api/admin/social-links');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load social links');
      const map: Record<string, string> = {};
      (data.links || []).forEach((l: { platform: string; url: string }) => {
        map[l.platform] = l.url;
      });
      setLinks(map);
    } catch (err: any) {
      showError(err.message);
    }
  };

  const loadSettings = async () => {
    try {
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load settings');
      setHeroFrames(parseFrames(data.settings?.hero_image_url));
    } catch (err: any) {
      showError(err.message);
    }
  };

  useEffect(() => {
    loadProjects();
    loadLinks();
    loadSettings();
  }, []);

  const addHeroFrames = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = 6 - heroFrames.length;
    if (room <= 0) { showError('Six frames is the maximum. Remove one first.'); return; }
    setHeroUploading(true);
    setBanner(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, room)) urls.push(await uploadToStorage(file, 'hero'));
      setHeroFrames((prev) => [...prev, ...urls]);
    } catch (err: any) {
      showError(`[upload step] ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setHeroUploading(false);
    }
  };

  const moveHeroFrame = (i: number, dir: -1 | 1) => {
    setHeroFrames((prev) => {
      const next = prev.slice();
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  const saveHeroImage = async () => {
    if (heroFrames.length === 0) { showError('Add at least one picture first'); return; }
    setHeroSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hero_image_url: serializeFrames(heroFrames) }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        throw new Error(`[save step] Server returned status ${res.status}, non-JSON body: ${text.slice(0, 200)}`);
      }
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(`[save step] ${data.error || `status ${res.status}`}`);
      showSuccess('Hero pictures saved — live on the site now.');
    } catch (err: any) {
      showError(err instanceof Error ? err.message : String(err));
    } finally {
      setHeroSaving(false);
    }
  };

  const generate = async () => {
    setGenerating(true);
    setBanner(null);
    try {
      const res = await fetch('/api/groq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          notes,
          tech: tech.split(',').map((t) => t.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'AI generation failed');
      setDescription(data.description || '');
    } catch (err: any) {
      showError(`AI write-up failed: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  // Multiple screenshots at once, same pattern as the ayodeleart admin -
  // first one selected becomes the cover, the rest become the gallery
  // filmstrip on the project's pinned scroll section.
  const handleFilesSelected = async (selected: FileList | null) => {
    if (!selected || selected.length === 0) return;
    const list = Array.from(selected);
    setUploading(true);
    setBanner(null);
    try {
      const urls: string[] = [];
      for (const f of list) urls.push(await uploadToStorage(f, 'portfolio')); // one at a time: low memory
      setUploadedUrls((prev) => [...prev, ...urls]);
    } catch (err: any) {
      showError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const removeUploaded = (url: string) => {
    setUploadedUrls((prev) => prev.filter((u) => u !== url));
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setLiveUrl('');
    setNotes('');
    setTech('');
    setDescription('');
    setUploadedUrls([]);
    setVideoUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const editProject = (p: Project) => {
    resetForm();
    setBanner(null);
    setEditingId(p.id);
    setTitle(p.title);
    setLiveUrl(p.live_url || '');
    setTech((p.tech || []).filter((t) => t !== 'showcase').join(', '));
    setDescription(p.description || '');
    setUploadedUrls(projectScreenshots(p));
    setVideoUrl(projectVideo(p));
    formRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleVideo = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { showError('That video is over 50 MB. Record a shorter clip (about 15 to 20 seconds).'); return; }
    setVideoBusy(true);
    try { setVideoUrl(await uploadToStorage(file, 'preview')); }
    catch (err) { showError(`[video upload] ${err instanceof Error ? err.message : String(err)}`); }
    finally { setVideoBusy(false); }
  };

  const makeCover = (url: string) => {
    setUploadedUrls((prev) => [url, ...prev.filter((u) => u !== url)]);
  };

  const saveProject = async () => {
    setSaving(true);
    setBanner(null);
    try {
      const fields = {
        title,
        description,
        live_url: liveUrl,
        tech: tech.split(',').map((t) => t.trim()).filter((t) => t && t !== 'showcase'),
      };
      // Create takes the whole gallery; update takes the cover separately.
      const res = await fetch(editingId ? `/api/admin/projects/${editingId}` : '/api/admin/projects', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingId
            ? { ...fields, screenshot_url: uploadedUrls[0] || null, images: [...uploadedUrls.slice(1), ...(videoUrl ? [videoUrl] : [])] }
            : { ...fields, images: [...uploadedUrls, ...(videoUrl ? [videoUrl] : [])] }
        ),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Save failed');

      resetForm();
      showSuccess(editingId ? 'Project updated.' : 'Project saved.');
      await loadProjects();
    } catch (err: any) {
      showError(`Save failed: ${err.message}. If you were logged out, refresh and log in again.`);
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (id: string) => {
    if (!confirm('Delete this project?')) return;
    try {
      const res = await fetch(`/api/admin/projects/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Delete failed');
      if (id === editingId) resetForm();
      await loadProjects();
    } catch (err: any) {
      showError(`Delete failed: ${err.message}`);
    }
  };

  const saveLinks = async () => {
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social-links', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(links),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Save failed');
      showSuccess('Links saved.');
    } catch (err: any) {
      showError(`Save failed: ${err.message}`);
    }
  };

  return (
    <main className="min-h-screen bg-black text-white px-6 py-12 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-display">Admin</h1>
        <Link
          href="/admin/ayodeleart"
          className="text-sm text-white/70 hover:text-white border border-white/20 rounded-lg px-4 py-2"
        >
          Ayodeleart →
        </Link>
      </div>

      {banner && (
        <div
          className={`mb-6 px-4 py-3 rounded-lg text-sm ${
            banner.type === 'error' ? 'bg-red-500/15 text-red-300 border border-red-500/40' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
          }`}
        >
          {banner.text}
        </div>
      )}

      <section>
        <h2 className="text-xl font-display mb-4">Hero Pictures</h2>
        <p className="text-white/50 text-sm mb-4">
          The homepage card changes picture as it tilts. Upload 4 to 6 pictures of the same shot (turned head, eyes
          closed, different expressions), in order from left tilt to right tilt. One picture still works, without the
          change.
        </p>
        <div className="space-y-4">
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={heroUploading}
            onChange={(e) => { addHeroFrames(e.target.files); e.target.value = ''; }}
            className="text-sm"
          />
          {heroUploading && <p className="text-white/50 text-sm">Uploading…</p>}
          <div className="flex flex-wrap gap-3">
            {heroFrames.map((url, i) => (
              <div key={url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`frame ${i + 1}`} className="w-24 h-32 object-cover rounded-lg bg-white/10" />
                <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-xs">{i + 1}</span>
                <div className="mt-1 flex justify-between text-sm">
                  <button onClick={() => moveHeroFrame(i, -1)} disabled={i === 0} className="px-2 disabled:opacity-30">←</button>
                  <button onClick={() => setHeroFrames((p) => p.filter((_, k) => k !== i))} className="text-oct-pink">Remove</button>
                  <button onClick={() => moveHeroFrame(i, 1)} disabled={i === heroFrames.length - 1} className="px-2 disabled:opacity-30">→</button>
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={saveHeroImage}
            disabled={heroSaving || heroUploading || heroFrames.length === 0}
            className="bg-oct-orange px-5 py-3 rounded-lg font-medium disabled:opacity-40"
          >
            {heroSaving ? 'Saving…' : 'Save Hero Pictures'}
          </button>
        </div>
      </section>

      <section ref={formRef} className="mt-16">
        <h2 className="text-xl font-display mb-4">{editingId ? 'Edit Project' : 'Add Project'}</h2>
        <div className="space-y-4">
          <input
            placeholder="Project title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-3"
          />
          <input
            placeholder="Live website URL (shown live in the project feed)"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-3"
          />
          <input
            placeholder="Category or tools (comma separated), e.g. Client"
            value={tech}
            onChange={(e) => setTech(e.target.value)}
            className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-3"
          />

          <div>
            <label className="block text-sm text-white/50 mb-2">
              Screenshots — select multiple at once. The card shows the first three: top left,
              bottom left, then the large one on the right. Tap a screenshot to move it first.
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="text-sm"
            />
            {uploading && <p className="text-white/50 text-sm mt-2">Uploading…</p>}
            {uploadedUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {uploadedUrls.map((url, i) => (
                  <div key={url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt=""
                      onClick={() => makeCover(url)}
                      className="w-20 h-20 object-cover rounded-lg"
                    />
                    {i === 0 && (
                      <span className="absolute -top-2 -left-2 bg-white text-black text-[10px] px-1.5 py-0.5 rounded">
                        first
                      </span>
                    )}
                    <button
                      onClick={() => removeUploaded(url)}
                      className="absolute -top-2 -right-2 bg-black border border-white/30 rounded-full w-5 h-5 text-xs"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm text-white/50 mb-2">
              Preview video. A short screen recording of the live site scrolling top to bottom
              (MP4, under 50 MB, about 15 to 20 seconds). It plays inside the project card; tapping
              the card still opens the real site. The first screenshot above is used while it loads.
            </label>
            <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => handleVideo(e.target.files?.[0])} className="text-sm" />
            {videoBusy && <p className="text-white/50 text-sm mt-2">Uploading video…</p>}
            {videoUrl && (
              <div className="mt-3 flex items-center gap-3">
                <video src={videoUrl} muted playsInline controls preload="metadata" className="h-28 rounded-lg" />
                <button type="button" onClick={() => setVideoUrl(null)} className="rounded-lg border border-white/30 px-3 py-2 text-sm">Remove video</button>
              </div>
            )}
          </div>

          <textarea
            placeholder="Rough notes about the project (AI turns this into copy)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-3"
          />
          <button
            onClick={generate}
            disabled={generating || !title}
            className="bg-oct-orange px-5 py-3 rounded-lg font-medium disabled:opacity-40"
          >
            {generating ? 'Generating…' : 'Generate write-up with AI'}
          </button>

          {(description || editingId) && (
            <textarea
              placeholder="Project description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full bg-white/10 border border-oct-orange rounded-lg px-4 py-3"
            />
          )}

          <button
            onClick={saveProject}
            disabled={saving || !title || !liveUrl || uploading || videoBusy}
            className="w-full bg-white text-black py-3 rounded-lg font-medium disabled:opacity-40"
          >
            {saving ? 'Saving…' : editingId ? 'Update Project' : 'Save Project'}
          </button>
          {editingId && (
            <button onClick={resetForm} className="w-full border border-white/20 py-3 rounded-lg text-sm">
              Cancel editing
            </button>
          )}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-display mb-4">Projects</h2>
        {loadingList ? (
          <p className="text-white/50">Loading…</p>
        ) : projects.length === 0 ? (
          <p className="text-white/50">No projects yet.</p>
        ) : (
          <div className="space-y-3">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between bg-white/5 rounded-lg px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">{p.title}</p>
                  <p className="text-white/50 text-sm break-all">
                    {p.live_url} · {projectScreenshots(p).length} screenshot
                    {projectScreenshots(p).length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex shrink-0 gap-4 pl-3">
                  <button onClick={() => editProject(p)} className="text-white text-sm">
                    Edit
                  </button>
                  <button onClick={() => deleteProject(p.id)} className="text-oct-pink text-sm">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-16">
        <h2 className="text-xl font-display mb-4">Social Links</h2>
        <div className="space-y-3">
          {PLATFORMS.map((platform) => (
            <input
              key={platform}
              placeholder={`${platform} URL`}
              value={links[platform] || ''}
              onChange={(e) => setLinks((prev) => ({ ...prev, [platform]: e.target.value }))}
              className="w-full bg-white/5 border border-white/20 rounded-lg px-4 py-3"
            />
          ))}
          <button onClick={saveLinks} className="bg-white text-black px-5 py-3 rounded-lg font-medium">
            Save Links
          </button>
        </div>
      </section>
    </main>
  );
}
