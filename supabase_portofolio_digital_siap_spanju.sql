-- Tabel opsional PostgreSQL khusus Portofolio Digital SIAP SPANJU
-- (Aplikasi juga sudah tersinkronisasi otomatis via Supabase Storage bukti_fisik/portofolio_siap_spanju/)
CREATE TABLE IF NOT EXISTS public.portofolio_digital_siap_spanju (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  deskripsi TEXT DEFAULT '',
  kategori TEXT NOT NULL DEFAULT 'SIAP SPANJU',
  jenis_media TEXT NOT NULL DEFAULT 'video',
  url TEXT DEFAULT '',
  thumbnailurl TEXT,
  sumber TEXT DEFAULT 'Tim SIAP SPANJU',
  pesanedukatif TEXT,
  durasi TEXT,
  tanggal TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.portofolio_digital_siap_spanju ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read portofolio_digital_siap_spanju" ON public.portofolio_digital_siap_spanju;
CREATE POLICY "Public read portofolio_digital_siap_spanju"
  ON public.portofolio_digital_siap_spanju FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert portofolio_digital_siap_spanju" ON public.portofolio_digital_siap_spanju;
CREATE POLICY "Public insert portofolio_digital_siap_spanju"
  ON public.portofolio_digital_siap_spanju FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public update portofolio_digital_siap_spanju" ON public.portofolio_digital_siap_spanju;
CREATE POLICY "Public update portofolio_digital_siap_spanju"
  ON public.portofolio_digital_siap_spanju FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public delete portofolio_digital_siap_spanju" ON public.portofolio_digital_siap_spanju;
CREATE POLICY "Public delete portofolio_digital_siap_spanju"
  ON public.portofolio_digital_siap_spanju FOR DELETE USING (true);
