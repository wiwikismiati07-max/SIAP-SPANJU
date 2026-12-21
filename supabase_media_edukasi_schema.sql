-- Schema for Media Edukasi Digital (SIAP SPANJU - SMP Negeri 7 Pasuruan)
CREATE TABLE IF NOT EXISTS public.media_edukasi_digital (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  judul TEXT NOT NULL,
  deskripsi TEXT DEFAULT '',
  kategori TEXT NOT NULL DEFAULT 'Umum',
  jenis_media TEXT NOT NULL DEFAULT 'tautan',
  url TEXT DEFAULT '',
  thumbnail_url TEXT,
  penyusun TEXT DEFAULT 'SMP Negeri 7 Pasuruan',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.media_edukasi_digital ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read media_edukasi_digital" ON public.media_edukasi_digital;
CREATE POLICY "Public read media_edukasi_digital"
  ON public.media_edukasi_digital FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert media_edukasi_digital" ON public.media_edukasi_digital;
CREATE POLICY "Public insert media_edukasi_digital"
  ON public.media_edukasi_digital FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public update media_edukasi_digital" ON public.media_edukasi_digital;
CREATE POLICY "Public update media_edukasi_digital"
  ON public.media_edukasi_digital FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public delete media_edukasi_digital" ON public.media_edukasi_digital;
CREATE POLICY "Public delete media_edukasi_digital"
  ON public.media_edukasi_digital FOR DELETE USING (true);
