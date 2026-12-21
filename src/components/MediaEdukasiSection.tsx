import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Edit3,
  Video,
  BookOpen,
  Image as ImageIcon,
  Presentation,
  Globe,
  X,
  Upload,
  Eye,
  Sparkles,
  FolderOpen,
  PlayCircle,
  RefreshCw,
  Calendar,
  Clock,
  Database
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export type PortofolioType = 'video' | 'emodul' | 'infografis' | 'presentasi' | 'tautan';

export interface PortofolioItem {
  id: string;
  judul: string;
  deskripsi?: string | null;
  kategori?: string | null;
  jenis_media?: PortofolioType | string | null;
  url?: string | null;
  thumbnailurl?: string | null;
  sumber?: string | null;
  pesanedukatif?: string | null;
  durasi?: string | null;
  tanggal?: string | null;
  created_at?: string | null;
}

interface MediaEdukasiSectionProps {
  onBack: () => void;
  onOpenSidebar?: () => void;
  user?: any;
  isTamu?: boolean;
}

const LOCAL_CACHE_KEY = 'siap_spanju_portofolio_digital_v1';
const LEGACY_LOCAL_KEY = 'siap_spanju_media_edukasi_only_v1';
const SUPABASE_TABLE = 'portofolio_digital_siap_spanju';
const STORAGE_BUCKET = 'bukti_fisik';
const STORAGE_CATALOG_PATH = 'portofolio_siap_spanju/catalog.json';

const SETUP_SQL_SCRIPT = `CREATE TABLE IF NOT EXISTS public.portofolio_digital_siap_spanju (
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
  ON public.portofolio_digital_siap_spanju FOR DELETE USING (true);`;

const PORTOFOLIO_CATEGORIES = [
  'SIAP SPANJU',
  'Sekolah Ramah Anak',
  'Karakter & Keagamaan',
  'Kesehatan & UKS',
  'Literasi & SIPENA',
  'Bimbingan Konseling',
  'Kedisiplinan & Prestasi',
  'Anti Korupsi / SPIP',
  'Pembelajaran Digital',
  'Umum'
];

const PORTOFOLIO_TYPE_META: Record<
  PortofolioType,
  { label: string; icon: React.ElementType; badgeClass: string; gradient: string }
> = {
  video: {
    label: 'Video',
    icon: Video,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    gradient: 'from-rose-500 to-pink-600'
  },
  emodul: {
    label: 'E-Modul / Flipbook',
    icon: BookOpen,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    gradient: 'from-indigo-500 to-violet-600'
  },
  infografis: {
    label: 'Infografis / Poster',
    icon: ImageIcon,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    gradient: 'from-emerald-500 to-teal-600'
  },
  presentasi: {
    label: 'Presentasi / Dokumen',
    icon: Presentation,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    gradient: 'from-amber-500 to-orange-600'
  },
  tautan: {
    label: 'Tautan Portofolio',
    icon: Globe,
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    gradient: 'from-cyan-500 to-blue-600'
  }
};

function extractYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  );
  return match && match[1] ? match[1] : null;
}

function getSafeExternalUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getEmbedUrl(url?: string | null): string | null {
  const safe = getSafeExternalUrl(url);
  if (!safe) return null;
  const ytId = extractYouTubeId(safe);
  if (ytId) return `https://www.youtube.com/embed/${ytId}`;
  const driveMatch = safe.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  if (/heyzine\.com|fliphtml5\.com|canva\.com\/design|docs\.google\.com/i.test(safe)) {
    if (/canva\.com\/design/i.test(safe) && !safe.includes('embed')) {
      return safe.includes('?') ? `${safe}&embed` : `${safe}?embed`;
    }
    return safe;
  }
  return null;
}

function detectPlatformLabel(url?: string | null): string {
  const u = (url || '').toLowerCase();
  if (extractYouTubeId(u)) return 'YouTube';
  if (u.includes('heyzine.com')) return 'Flipbook Heyzine';
  if (u.includes('fliphtml5.com')) return 'FlipHTML5';
  if (u.includes('drive.google.com')) return 'Google Drive';
  if (u.includes('sites.google.com')) return 'Google Sites';
  if (u.includes('canva.com')) return 'Canva';
  return 'Tautan Web';
}

async function compressImageToBlob(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1080;
        const maxHeight = 1080;
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve({ blob, dataUrl });
            else reject(new Error('Gagal mengompres gambar'));
          },
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal memuat berkas'));
    reader.readAsDataURL(file);
  });
}

async function fetchCatalogFromSupabaseStorage(): Promise<PortofolioItem[] | null> {
  if (!supabase) return null;
  try {
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(STORAGE_CATALOG_PATH);
    if (!data?.publicUrl) return null;
    const res = await fetch(`${data.publicUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      if (res.status === 404 || res.status === 400) return [];
      return null;
    }
    const parsed = await res.json();
    return Array.isArray(parsed) ? (parsed as PortofolioItem[]) : [];
  } catch {
    return null;
  }
}

async function saveCatalogToSupabaseStorage(list: PortofolioItem[]): Promise<boolean> {
  if (!supabase) return false;
  try {
    const jsonBlob = new Blob([JSON.stringify(list)], { type: 'application/json' });
    const { error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(STORAGE_CATALOG_PATH, jsonBlob, {
        upsert: true,
        cacheControl: '0',
        contentType: 'application/json'
      });
    if (error) {
      console.error('Gagal menyimpan catalog ke Supabase Storage:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Error menyimpan catalog ke Supabase Storage:', err);
    return false;
  }
}

export default function MediaEdukasiSection({
  onBack,
  user,
  isTamu = false
}: MediaEdukasiSectionProps) {
  const canManage = !isTamu && user?.role !== 'view';

  const [items, setItems] = useState<PortofolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [useTableMode, setUseTableMode] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [selectedType, setSelectedType] = useState<'all' | PortofolioType>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortofolioItem | null>(null);
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kategori, setKategori] = useState(PORTOFOLIO_CATEGORIES[0]);
  const [jenisMedia, setJenisMedia] = useState<PortofolioType>('video');
  const [url, setUrl] = useState('');
  const [durasi, setDurasi] = useState('');
  const [sumber, setSumber] = useState('');
  const [pesanedukatif, setPesanedukatif] = useState('');
  const [tanggal, setTanggal] = useState('');
  const [thumbnailurl, setThumbnailurl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Preview, delete confirm & SQL setup modals
  const [previewItem, setPreviewItem] = useState<PortofolioItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortofolioItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [sqlCheckMsg, setSqlCheckMsg] = useState<string | null>(null);

  const loadLocalCache = (): PortofolioItem[] => {
    try {
      const raw = localStorage.getItem(LOCAL_CACHE_KEY) || localStorage.getItem(LEGACY_LOCAL_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const saveLocalCache = (list: PortofolioItem[]) => {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
  };

  const fetchPortofolio = async () => {
    setLoading(true);
    try {
      if (!supabase) {
        setUseTableMode(false);
        setItems(loadLocalCache());
        return;
      }

      // 1. Coba tabel PostgreSQL khusus portofolio_digital_siap_spanju terlebih dahulu
      const { data: tableData, error: tableError } = await supabase
        .from(SUPABASE_TABLE)
        .select('*')
        .order('id', { ascending: false });

      if (!tableError) {
        setUseTableMode(true);
        let rows = (tableData || []) as PortofolioItem[];

        // Jika tabel baru saja dibuat (masih kosong), migrasikan otomatis data yang sebelumnya tersimpan di Storage/browser
        if (rows.length === 0) {
          const storageRows = await fetchCatalogFromSupabaseStorage();
          const legacyItems =
            storageRows && storageRows.length > 0 ? storageRows : loadLocalCache();
          if (legacyItems.length > 0) {
            const mappedRows = legacyItems.map((it) => ({
              id: it.id || `porto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              judul: it.judul || 'Portofolio SIAP SPANJU',
              deskripsi: it.deskripsi || '',
              kategori: it.kategori || 'SIAP SPANJU',
              jenis_media: it.jenis_media || 'tautan',
              url: it.url || '',
              thumbnailurl: it.thumbnailurl || null,
              sumber: it.sumber || 'Tim SIAP SPANJU',
              pesanedukatif: it.pesanedukatif || null,
              durasi: it.durasi || null,
              tanggal: it.tanggal || null,
              created_at: it.created_at || new Date().toISOString()
            }));
            const { data: migrated, error: migrateErr } = await supabase
              .from(SUPABASE_TABLE)
              .upsert(mappedRows, { onConflict: 'id' })
              .select();
            if (!migrateErr && migrated) {
              rows = migrated as PortofolioItem[];
            }
          }
        }

        setItems(rows);
        saveLocalCache(rows);
        return;
      }

      // 2. Gunakan Supabase Storage Cloud Sync (bukti_fisik/portofolio_siap_spanju/catalog.json)
      setUseTableMode(false);
      const storageRows = await fetchCatalogFromSupabaseStorage();
      if (storageRows !== null) {
        // Jika belum ada data di cloud tetapi ada data lama di browser, sinkronkan ke Supabase Storage
        if (storageRows.length === 0) {
          const cached = loadLocalCache();
          if (cached.length > 0) {
            await saveCatalogToSupabaseStorage(cached);
            setItems(cached);
            return;
          }
        }
        setItems(storageRows);
        saveLocalCache(storageRows);
      } else {
        setItems(loadLocalCache());
      }
    } catch {
      setItems(loadLocalCache());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortofolio();
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      const kat = (item.kategori || 'SIAP SPANJU').trim();
      const tipe = (item.jenis_media || 'tautan') as PortofolioType;
      const matchesKat = selectedCategory === 'Semua' || kat === selectedCategory;
      const matchesType = selectedType === 'all' || tipe === selectedType;
      const matchesSearch =
        !q ||
        (item.judul || '').toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q) ||
        kat.toLowerCase().includes(q) ||
        (item.sumber || '').toLowerCase().includes(q) ||
        (item.pesanedukatif || '').toLowerCase().includes(q);
      return matchesKat && matchesType && matchesSearch;
    });
  }, [items, searchTerm, selectedCategory, selectedType]);

  const openCreateForm = () => {
    setEditingItem(null);
    setJudul('');
    setDeskripsi('');
    setKategori(PORTOFOLIO_CATEGORIES[0]);
    setJenisMedia('video');
    setUrl('');
    setDurasi('');
    setSumber(user?.nama_lengkap || 'Tim SIAP SPANJU');
    setPesanedukatif('');
    setTanggal(new Date().toISOString().slice(0, 10));
    setThumbnailurl('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (item: PortofolioItem) => {
    setEditingItem(item);
    setJudul(item.judul || '');
    setDeskripsi(item.deskripsi || '');
    setKategori(item.kategori || PORTOFOLIO_CATEGORIES[0]);
    setJenisMedia((item.jenis_media || 'tautan') as PortofolioType);
    setUrl(item.url || '');
    setDurasi(item.durasi || '');
    setSumber(item.sumber || '');
    setPesanedukatif(item.pesanedukatif || '');
    setTanggal(item.tanggal || '');
    setThumbnailurl(item.thumbnailurl || '');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }
    setUploadingImg(true);
    setFormError(null);
    try {
      const { blob, dataUrl } = await compressImageToBlob(file);
      if (supabase) {
        const imgPath = `portofolio_siap_spanju/thumb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
        const { error: uploadErr } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(imgPath, blob, {
            upsert: true,
            contentType: 'image/jpeg',
            cacheControl: '3600'
          });
        if (!uploadErr) {
          const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(imgPath);
          if (pub?.publicUrl) {
            setThumbnailurl(pub.publicUrl);
            return;
          }
        }
      }
      setThumbnailurl(dataUrl);
    } catch {
      setFormError('Gagal memproses gambar. Coba gambar lain.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanJudul = judul.trim();
    const cleanUrl = url.trim();
    const cleanThumb = thumbnailurl.trim();

    if (!cleanJudul) {
      setFormError('Judul portofolio wajib diisi.');
      return;
    }
    if (!cleanUrl && !cleanThumb) {
      setFormError('Isi tautan URL portofolio atau unggah gambar/poster.');
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload = {
      judul: cleanJudul,
      deskripsi: deskripsi.trim(),
      kategori: kategori.trim() || 'SIAP SPANJU',
      jenis_media: jenisMedia,
      url: cleanUrl ? getSafeExternalUrl(cleanUrl) : '',
      thumbnailurl: cleanThumb || null,
      sumber: sumber.trim() || 'Tim SIAP SPANJU',
      pesanedukatif: pesanedukatif.trim() || null,
      durasi: durasi.trim() || null,
      tanggal: tanggal.trim() || null
    };

    try {
      let nextList: PortofolioItem[];

      if (useTableMode && supabase) {
        if (editingItem) {
          const { data, error } = await supabase
            .from(SUPABASE_TABLE)
            .update(payload)
            .eq('id', editingItem.id)
            .select()
            .single();
          if (error) throw error;
          nextList = items.map((it) =>
            it.id === editingItem.id ? (data as PortofolioItem) : it
          );
        } else {
          const newRow = {
            id: `porto-${Date.now()}`,
            ...payload
          };
          const { data, error } = await supabase
            .from(SUPABASE_TABLE)
            .insert([newRow])
            .select()
            .single();
          if (error) throw error;
          nextList = [data as PortofolioItem, ...items];
        }
      } else {
        // Ambil versi terbaru dari Supabase Storage agar tidak menimpa input dari perangkat lain
        const latestCloud = await fetchCatalogFromSupabaseStorage();
        const baseList = latestCloud && latestCloud.length > 0 ? latestCloud : items;

        if (editingItem) {
          nextList = baseList.map((it) =>
            it.id === editingItem.id ? { ...it, ...payload } : it
          );
        } else {
          const newItem: PortofolioItem = {
            id: `porto-${Date.now()}`,
            ...payload,
            created_at: new Date().toISOString()
          };
          nextList = [newItem, ...baseList];
        }

        const synced = await saveCatalogToSupabaseStorage(nextList);
        if (!synced) {
          throw new Error('Gagal menyimpan data ke Supabase.');
        }
      }

      setItems(nextList);
      saveLocalCache(nextList);
      setIsFormOpen(false);
      setSaveSuccessMsg(
        editingItem
          ? 'Perubahan Portofolio Digital SIAP SPANJU berhasil disimpan ke Supabase.'
          : 'Portofolio Digital SIAP SPANJU berhasil ditambahkan dan tersimpan di Supabase.'
      );
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Error saving portofolio:', err);
      setFormError(err?.message || 'Gagal menyimpan ke Supabase. Periksa koneksi internet Anda.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      let nextList: PortofolioItem[];
      if (useTableMode && supabase) {
        const { error } = await supabase
          .from(SUPABASE_TABLE)
          .delete()
          .eq('id', deleteTarget.id);
        if (error) throw error;
        nextList = items.filter((it) => it.id !== deleteTarget.id);
      } else {
        const latestCloud = await fetchCatalogFromSupabaseStorage();
        const baseList = latestCloud && latestCloud.length > 0 ? latestCloud : items;
        nextList = baseList.filter((it) => it.id !== deleteTarget.id);
        const synced = await saveCatalogToSupabaseStorage(nextList);
        if (!synced) {
          throw new Error('Gagal menghapus data di Supabase.');
        }
      }
      setItems(nextList);
      saveLocalCache(nextList);
      setDeleteTarget(null);
      setSaveSuccessMsg('Portofolio berhasil dihapus dari Supabase.');
      setTimeout(() => setSaveSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('Error deleting portofolio:', err);
      setFormError(err?.message || 'Gagal menghapus portofolio.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyUrl = async (id: string, targetUrl?: string | null) => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL_SCRIPT);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleVerifySupabaseTable = async () => {
    setSqlCheckMsg(null);
    if (!supabase) {
      setSqlCheckMsg('Koneksi Supabase belum terkonfigurasi.');
      return;
    }
    const { error } = await supabase.from(SUPABASE_TABLE).select('id').limit(1);
    if (error) {
      setSqlCheckMsg(
        'Tabel portofolio_digital_siap_spanju belum terdeteksi. Pastikan Anda sudah menekan tombol Run di SQL Editor Supabase.'
      );
      return;
    }
    setIsSqlModalOpen(false);
    await fetchPortofolio();
    setSaveSuccessMsg(
      'Tabel portofolio_digital_siap_spanju berhasil terhubung ke Supabase Table Editor.'
    );
    setTimeout(() => setSaveSuccessMsg(null), 4500);
  };

  return (
    <div className="min-h-full bg-slate-50/80 p-4 sm:p-6 md:p-10 pb-16">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Menu Aplikasi</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && !loading && !useTableMode && (
              <button
                type="button"
                onClick={() => {
                  setSqlCheckMsg(null);
                  setIsSqlModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-colors shadow-xs"
              >
                <Database size={14} />
                <span>Buat Tabel Supabase</span>
              </button>
            )}

            <button
              type="button"
              onClick={fetchPortofolio}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition-colors shadow-xs"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan</span>
            </button>

            {canManage && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-pink-200 transition-all active:scale-95"
              >
                <Plus size={16} />
                <span>Input Portofolio</span>
              </button>
            )}
          </div>
        </div>

        {/* Header Banner — Portofolio Digital SIAP SPANJU */}
        <div className="bg-gradient-to-br from-pink-600 via-rose-600 to-indigo-700 rounded-[2rem] p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[10px] font-black uppercase tracking-widest">
                <Sparkles size={12} />
                <span>SIAP SPANJU · SMP NEGERI 7 PASURUAN</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                Portofolio Digital SIAP SPANJU
              </h1>
              <p className="text-sm text-pink-100 max-w-2xl font-medium leading-relaxed">
                Koleksi karya, dokumentasi, video, infografis, e-modul, flipbook, dan portofolio digital program pembinaan siswa SIAP SPANJU SMP Negeri 7 Pasuruan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3 text-center">
                <p className="text-2xl font-black leading-none">{items.length}</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-pink-100 mt-1">
                  Total Portofolio
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white text-rose-700 hover:bg-pink-50 text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95"
                >
                  <Plus size={16} />
                  <span>Tambah Portofolio</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {saveSuccessMsg && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-3">
            <span>{saveSuccessMsg}</span>
            <button
              type="button"
              onClick={() => setSaveSuccessMsg(null)}
              className="text-emerald-600 hover:text-emerald-800"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari portofolio digital SIAP SPANJU..."
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:bg-white transition-all"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:bg-white cursor-pointer"
            >
              <option value="Semua">Semua Kategori</option>
              {PORTOFOLIO_CATEGORIES.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedType('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                selectedType === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Semua Jenis ({items.length})
            </button>
            {(Object.keys(PORTOFOLIO_TYPE_META) as PortofolioType[]).map((typeKey) => {
              const meta = PORTOFOLIO_TYPE_META[typeKey];
              const Icon = meta.icon;
              const count = items.filter((i) => (i.jenis_media || 'tautan') === typeKey).length;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setSelectedType(typeKey)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                    selectedType === typeKey
                      ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={14} />
                  <span>{meta.label}</span>
                  <span className="opacity-75">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Portofolio Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="w-10 h-10 border-4 border-pink-100 border-t-pink-600 rounded-full animate-spin mb-3" />
            <p className="text-sm font-bold">Memuat Portofolio Digital SIAP SPANJU...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-[2rem] border-2 border-dashed border-pink-200 p-10 sm:p-14 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center mx-auto">
              <FolderOpen size={30} />
            </div>
            <div className="space-y-1.5 max-w-lg mx-auto">
              <h3 className="text-lg font-black text-slate-800">
                {items.length === 0
                  ? 'Belum Ada Portofolio Digital SIAP SPANJU'
                  : 'Portofolio Tidak Ditemukan'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {items.length === 0
                  ? 'Tambahkan tautan video YouTube, flipbook Heyzine, presentasi Canva, dokumen Google Drive, atau unggah poster/dokumentasi portofolio SIAP SPANJU.'
                  : 'Coba ubah kata kunci pencarian atau pilih kategori/jenis lain.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {canManage ? (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-pink-200 transition-all"
                >
                  <Plus size={16} />
                  <span>Input Portofolio SIAP SPANJU</span>
                </button>
              ) : (
                <span className="inline-flex items-center px-4 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold">
                  Mode Lihat · Login sebagai Operator / Guru untuk menginput portofolio SIAP SPANJU
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => {
              const typeKey = (item.jenis_media || 'tautan') as PortofolioType;
              const meta = PORTOFOLIO_TYPE_META[typeKey] || PORTOFOLIO_TYPE_META.tautan;
              const TypeIcon = meta.icon;
              const ytId = extractYouTubeId(item.url);
              const platformLabel = detectPlatformLabel(item.url);
              const coverSrc =
                item.thumbnailurl ||
                (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);
              const canPreview = Boolean(item.thumbnailurl || getEmbedUrl(item.url));

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-[1.75rem] border border-pink-100 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
                >
                  <div className="relative h-44 bg-slate-100 overflow-hidden group">
                    {coverSrc ? (
                      <img
                        src={coverSrc}
                        alt={item.judul}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${meta.gradient} flex flex-col items-center justify-center text-white p-6 text-center`}
                      >
                        <TypeIcon size={42} className="opacity-90 mb-2" />
                        <span className="text-[11px] font-black uppercase tracking-widest opacity-90">
                          {meta.label}
                        </span>
                      </div>
                    )}

                    {ytId && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="absolute inset-0 bg-slate-900/25 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity"
                      >
                        <div className="w-12 h-12 rounded-full bg-white/95 text-rose-600 flex items-center justify-center shadow-lg">
                          <PlayCircle size={28} />
                        </div>
                      </button>
                    )}

                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border backdrop-blur-sm ${meta.badgeClass}`}
                      >
                        <TypeIcon size={11} />
                        {meta.label}
                      </span>
                    </div>

                    {canManage && (
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="p-2 rounded-lg bg-white/90 hover:bg-white text-slate-700 hover:text-blue-600 shadow-xs transition-colors"
                          title="Edit portofolio"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-lg bg-white/90 hover:bg-white text-slate-700 hover:text-rose-600 shadow-xs transition-colors"
                          title="Hapus portofolio"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="text-pink-700 bg-pink-50 px-2 py-0.5 rounded-md">
                          {item.kategori || 'SIAP SPANJU'}
                        </span>
                        <span className="text-slate-500">{platformLabel}</span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-slate-800 leading-snug line-clamp-2 uppercase">
                        {item.judul}
                      </h3>
                      {item.deskripsi && (
                        <p className="text-xs text-slate-500 font-medium leading-relaxed line-clamp-3">
                          {item.deskripsi}
                        </p>
                      )}
                      {item.pesanedukatif && (
                        <p className="text-[11px] font-semibold text-pink-700 bg-pink-50 border border-pink-100 rounded-xl px-3 py-2 line-clamp-2">
                          {item.pesanedukatif}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-400">
                        {item.sumber && <span>Penyusun: {item.sumber}</span>}
                        {item.durasi && (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={11} /> {item.durasi}
                          </span>
                        )}
                        {item.tanggal && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={11} /> {item.tanggal}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                      {canPreview && (
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                        >
                          <Eye size={14} />
                          <span>Pratinjau</span>
                        </button>
                      )}
                      {item.url && (
                        <a
                          href={getSafeExternalUrl(item.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${
                            canPreview
                              ? 'px-3 bg-pink-50 text-pink-700 hover:bg-pink-100 border border-pink-100'
                              : 'flex-1 px-3 bg-pink-600 text-white hover:bg-pink-700'
                          } inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors`}
                        >
                          <ExternalLink size={14} />
                          <span>Buka</span>
                        </a>
                      )}
                      {item.url && (
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(item.id, item.url)}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                          title="Salin tautan"
                        >
                          {copiedId === item.id ? (
                            <Check size={14} className="text-emerald-600" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal — Portofolio Digital SIAP SPANJU */}
      {isFormOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-pink-50 text-pink-700 text-[10px] font-black uppercase tracking-wider mb-1">
                  SIAP SPANJU · SUPABASE
                </span>
                <h2 className="text-lg font-black text-slate-800">
                  {editingItem
                    ? 'Edit Portofolio Digital SIAP SPANJU'
                    : 'Input Portofolio Digital SIAP SPANJU'}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Data dan gambar tersimpan langsung di Supabase SIAP SPANJU
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Judul Portofolio *
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Dokumentasi Kegiatan Pembinaan Karakter SIAP SPANJU"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Kategori
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  >
                    {PORTOFOLIO_CATEGORIES.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Jenis Portofolio
                  </label>
                  <select
                    value={jenisMedia}
                    onChange={(e) => setJenisMedia(e.target.value as PortofolioType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  >
                    {(Object.keys(PORTOFOLIO_TYPE_META) as PortofolioType[]).map((key) => (
                      <option key={key} value={key}>
                        {PORTOFOLIO_TYPE_META[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Tautan / URL Portofolio (YouTube, Canva, Heyzine, FlipHTML5, Google Drive, Website)
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Penyusun / Sumber
                  </label>
                  <input
                    type="text"
                    value={sumber}
                    onChange={(e) => setSumber(e.target.value)}
                    placeholder="Tim SIAP SPANJU"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Durasi (Opsional)
                  </label>
                  <input
                    type="text"
                    value={durasi}
                    onChange={(e) => setDurasi(e.target.value)}
                    placeholder="5 menit"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Gambar Poster / Dokumentasi (Opsional · Tersimpan di Supabase)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors">
                    <Upload size={15} />
                    <span>{uploadingImg ? 'Mengunggah...' : 'Unggah Gambar'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploadingImg}
                      className="hidden"
                    />
                  </label>
                  {thumbnailurl && (
                    <button
                      type="button"
                      onClick={() => setThumbnailurl('')}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      Hapus Gambar
                    </button>
                  )}
                </div>
                {thumbnailurl && (
                  <div className="mt-3 rounded-2xl overflow-hidden border border-slate-200 max-h-44">
                    <img
                      src={thumbnailurl}
                      alt="Pratinjau gambar"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Deskripsi Singkat (Opsional)
                </label>
                <textarea
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  rows={2}
                  placeholder="Jelaskan isi atau keterangan portofolio ini..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Catatan / Sorotan (Opsional)
                </label>
                <input
                  type="text"
                  value={pesanedukatif}
                  onChange={(e) => setPesanedukatif(e.target.value)}
                  placeholder="Catatan penting atau capaian utama..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImg}
                  className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Portofolio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-[100] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-pink-600">
                  PORTOFOLIO DIGITAL SIAP SPANJU · {previewItem.kategori || 'SIAP SPANJU'} ·{' '}
                  {detectPlatformLabel(previewItem.url)}
                </p>
                <h3 className="text-base sm:text-lg font-black text-slate-800 truncate uppercase">
                  {previewItem.judul}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewItem.url && (
                  <a
                    href={getSafeExternalUrl(previewItem.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold"
                  >
                    <ExternalLink size={14} />
                    <span>Buka Penuh</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-950/5 p-4 sm:p-6 flex flex-col items-center justify-center">
              {getEmbedUrl(previewItem.url) ? (
                <iframe
                  src={getEmbedUrl(previewItem.url)!}
                  title={previewItem.judul}
                  className="w-full h-[60vh] rounded-2xl border border-slate-200 bg-white"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : previewItem.thumbnailurl ? (
                <img
                  src={previewItem.thumbnailurl}
                  alt={previewItem.judul}
                  className="max-h-[68vh] w-auto rounded-2xl shadow-lg object-contain"
                />
              ) : null}
              {previewItem.deskripsi && (
                <p className="mt-4 text-sm text-slate-600 font-medium text-center max-w-2xl">
                  {previewItem.deskripsi}
                </p>
              )}
              {previewItem.pesanedukatif && (
                <p className="mt-2 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-4 py-2 rounded-xl text-center max-w-2xl">
                  {previewItem.pesanedukatif}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 text-center space-y-4 border border-slate-200">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-slate-900">Hapus Portofolio Digital?</h3>
              <p className="text-sm text-slate-500">
                Portofolio <span className="font-bold text-slate-700">"{deleteTarget.judul}"</span> akan dihapus permanen dari Supabase.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SQL Setup Modal for Supabase Table Editor */}
      {isSqlModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Database size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800">
                    Buat Tabel di Supabase Table Editor
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Tabel: <span className="font-mono font-bold text-slate-700">portofolio_digital_siap_spanju</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSqlModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside bg-slate-50 border border-slate-200 rounded-2xl p-4 font-medium">
                <li>
                  Buka dashboard Supabase proyek <span className="font-bold text-slate-800">SMPN7PAS</span>, lalu klik menu{' '}
                  <span className="font-bold text-slate-800">SQL Editor</span> (ikon <code className="px-1 py-0.5 bg-white border border-slate-200 rounded">&gt;_</code> di bawah Table Editor).
                </li>
                <li>
                  Klik <span className="font-bold text-slate-800">Salin SQL</span> di bawah, tempelkan ke SQL Editor, lalu tekan tombol <span className="font-bold text-slate-800">Run</span>.
                </li>
                <li>
                  Kembali ke sini lalu klik <span className="font-bold text-slate-800">Cek &amp; Hubungkan Tabel</span>. Tabel akan langsung tampil di Table Editor dan data lama otomatis berpindah ke tabel tersebut.
                </li>
              </ol>

              <div className="relative">
                <pre className="p-4 rounded-2xl bg-slate-900 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed max-h-64">
                  {SETUP_SQL_SCRIPT}
                </pre>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold backdrop-blur-sm transition-colors"
                >
                  {copiedSql ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copiedSql ? 'Tersalin!' : 'Salin SQL'}</span>
                </button>
              </div>

              {sqlCheckMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {sqlCheckMsg}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setIsSqlModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleVerifySupabaseTable}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-sm"
              >
                <RefreshCw size={14} />
                <span>Cek &amp; Hubungkan Tabel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
