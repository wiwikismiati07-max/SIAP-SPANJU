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
  Database,
  PlayCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export type MediaType = 'video' | 'emodul' | 'infografis' | 'presentasi' | 'tautan';

export interface MediaEdukasiItem {
  id: string;
  judul: string;
  deskripsi: string;
  kategori: string;
  jenis_media: MediaType;
  url: string;
  thumbnail_url?: string | null;
  penyusun?: string | null;
  created_at: string;
}

interface MediaEdukasiSectionProps {
  onBack: () => void;
  onOpenSidebar?: () => void;
  user?: any;
  isTamu?: boolean;
}

const LOCAL_STORAGE_KEY = 'siap_spanju_media_edukasi_v1';

const KATEGORI_OPTIONS = [
  'Sekolah Ramah Anak',
  'Anti Perundungan',
  'Kesehatan & UKS',
  'Karakter & Keagamaan',
  'Literasi & Numerasi',
  'Bimbingan Konseling',
  'Anti Korupsi / SPIP',
  'Pembelajaran Digital',
  'Umum'
];

const MEDIA_TYPE_META: Record<
  MediaType,
  { label: string; icon: React.ElementType; badgeClass: string; gradient: string }
> = {
  video: {
    label: 'Video Edukasi',
    icon: Video,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    gradient: 'from-rose-500 to-pink-600'
  },
  emodul: {
    label: 'E-Modul / Flipbook',
    icon: BookOpen,
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    gradient: 'from-indigo-500 to-blue-600'
  },
  infografis: {
    label: 'Infografis / Poster',
    icon: ImageIcon,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    gradient: 'from-emerald-500 to-teal-600'
  },
  presentasi: {
    label: 'Presentasi / Bahan Ajar',
    icon: Presentation,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    gradient: 'from-amber-500 to-orange-600'
  },
  tautan: {
    label: 'Tautan Edukasi',
    icon: Globe,
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    gradient: 'from-cyan-500 to-blue-600'
  }
};

const SQL_SETUP_SCRIPT = `CREATE TABLE IF NOT EXISTS public.media_edukasi_digital (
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
  ON public.media_edukasi_digital FOR DELETE USING (true);`;

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  ];
  for (const regex of patterns) {
    const match = url.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
}

function getSafeExternalUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getEmbedUrl(url: string): string | null {
  const safe = getSafeExternalUrl(url);
  if (!safe) return null;
  const ytId = extractYouTubeId(safe);
  if (ytId) return `https://www.youtube.com/embed/${ytId}`;
  const driveMatch = safe.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  if (/heyzine\.com|canva\.com\/design|docs\.google\.com/i.test(safe)) {
    if (/canva\.com\/design/i.test(safe) && !safe.includes('embed')) {
      return safe.includes('?') ? `${safe}&embed` : `${safe}?embed`;
    }
    return safe;
  }
  return null;
}

async function compressImageFile(file: File): Promise<string> {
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
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Gagal membaca gambar'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal memuat berkas'));
    reader.readAsDataURL(file);
  });
}

export default function MediaEdukasiSection({
  onBack,
  user,
  isTamu = false
}: MediaEdukasiSectionProps) {
  const canManage = !isTamu && user?.role !== 'view';

  const [items, setItems] = useState<MediaEdukasiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [selectedType, setSelectedType] = useState<'all' | MediaType>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add/Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaEdukasiItem | null>(null);
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [kategori, setKategori] = useState(KATEGORI_OPTIONS[0]);
  const [jenisMedia, setJenisMedia] = useState<MediaType>('video');
  const [url, setUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [penyusun, setPenyusun] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Preview, delete confirm, and SQL helper modals
  const [previewItem, setPreviewItem] = useState<MediaEdukasiItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaEdukasiItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const loadFromLocal = (): MediaEdukasiItem[] => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const saveToLocal = (nextItems: MediaEdukasiItem[]) => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(nextItems));
    } catch (e) {
      console.error('Failed saving local media edukasi:', e);
    }
  };

  const fetchMedia = async () => {
    setLoading(true);
    try {
      if (!supabase) {
        setUsingLocalFallback(true);
        setItems(loadFromLocal());
        return;
      }

      const { data, error } = await supabase
        .from('media_edukasi_digital')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('media_edukasi_digital fallback to local:', error.message);
        setUsingLocalFallback(true);
        setItems(loadFromLocal());
      } else {
        setUsingLocalFallback(false);
        const list = (data || []) as MediaEdukasiItem[];
        setItems(list);
        saveToLocal(list);
      }
    } catch (err) {
      console.warn('Error fetching media edukasi:', err);
      setUsingLocalFallback(true);
      setItems(loadFromLocal());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCategory = selectedCategory === 'Semua' || item.kategori === selectedCategory;
      const matchesType = selectedType === 'all' || item.jenis_media === selectedType;
      const matchesSearch =
        !q ||
        item.judul.toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q) ||
        (item.penyusun || '').toLowerCase().includes(q);
      return matchesCategory && matchesType && matchesSearch;
    });
  }, [items, searchTerm, selectedCategory, selectedType]);

  const openCreateModal = () => {
    setEditingItem(null);
    setJudul('');
    setDeskripsi('');
    setKategori(KATEGORI_OPTIONS[0]);
    setJenisMedia('video');
    setUrl('');
    setThumbnailUrl('');
    setPenyusun(user?.nama_lengkap || 'Tim SIAP SPANJU');
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (item: MediaEdukasiItem) => {
    setEditingItem(item);
    setJudul(item.judul);
    setDeskripsi(item.deskripsi || '');
    setKategori(item.kategori || KATEGORI_OPTIONS[0]);
    setJenisMedia(item.jenis_media || 'tautan');
    setUrl(item.url || '');
    setThumbnailUrl(item.thumbnail_url || '');
    setPenyusun(item.penyusun || user?.nama_lengkap || 'Tim SIAP SPANJU');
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
    try {
      setFormError(null);
      const dataUrl = await compressImageFile(file);
      setThumbnailUrl(dataUrl);
    } catch {
      setFormError('Gagal memproses gambar. Coba gambar lain.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanJudul = judul.trim();
    const cleanUrl = url.trim();
    const cleanThumb = thumbnailUrl.trim();

    if (!cleanJudul) {
      setFormError('Judul media wajib diisi.');
      return;
    }
    if (!cleanUrl && !cleanThumb) {
      setFormError('Isi tautan URL media atau unggah gambar/poster.');
      return;
    }

    setSaving(true);
    setFormError(null);

    const payload = {
      judul: cleanJudul,
      deskripsi: deskripsi.trim(),
      kategori,
      jenis_media: jenisMedia,
      url: cleanUrl ? getSafeExternalUrl(cleanUrl) : '',
      thumbnail_url: cleanThumb || null,
      penyusun: penyusun.trim() || 'SMP Negeri 7 Pasuruan'
    };

    try {
      if (!usingLocalFallback && supabase) {
        if (editingItem) {
          const { data, error } = await supabase
            .from('media_edukasi_digital')
            .update(payload)
            .eq('id', editingItem.id)
            .select()
            .single();
          if (error) throw error;
          const updatedList = items.map((it) => (it.id === editingItem.id ? (data as MediaEdukasiItem) : it));
          setItems(updatedList);
          saveToLocal(updatedList);
        } else {
          const { data, error } = await supabase
            .from('media_edukasi_digital')
            .insert([payload])
            .select()
            .single();
          if (error) throw error;
          const nextList = [data as MediaEdukasiItem, ...items];
          setItems(nextList);
          saveToLocal(nextList);
        }
      } else {
        if (editingItem) {
          const updatedList = items.map((it) =>
            it.id === editingItem.id ? { ...it, ...payload } : it
          );
          setItems(updatedList);
          saveToLocal(updatedList);
        } else {
          const localItem: MediaEdukasiItem = {
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            ...payload,
            created_at: new Date().toISOString()
          };
          const nextList = [localItem, ...items];
          setItems(nextList);
          saveToLocal(nextList);
        }
      }
      setIsFormOpen(false);
    } catch (err: any) {
      console.warn('Supabase write failed, saving locally:', err?.message);
      setUsingLocalFallback(true);
      if (editingItem) {
        const updatedList = items.map((it) =>
          it.id === editingItem.id ? { ...it, ...payload } : it
        );
        setItems(updatedList);
        saveToLocal(updatedList);
      } else {
        const localItem: MediaEdukasiItem = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...payload,
          created_at: new Date().toISOString()
        };
        const nextList = [localItem, ...items];
        setItems(nextList);
        saveToLocal(nextList);
      }
      setIsFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (!usingLocalFallback && supabase && !deleteTarget.id.startsWith('local-')) {
        const { error } = await supabase
          .from('media_edukasi_digital')
          .delete()
          .eq('id', deleteTarget.id);
        if (error) throw error;
      }
      const nextList = items.filter((it) => it.id !== deleteTarget.id);
      setItems(nextList);
      saveToLocal(nextList);
      setDeleteTarget(null);
    } catch (err) {
      console.warn('Delete fallback local:', err);
      const nextList = items.filter((it) => it.id !== deleteTarget.id);
      setItems(nextList);
      saveToLocal(nextList);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyUrl = async (item: MediaEdukasiItem) => {
    if (!item.url) return;
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SETUP_SCRIPT);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      // ignore
    }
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
            {canManage && usingLocalFallback && (
              <button
                type="button"
                onClick={() => setShowSqlModal(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-bold transition-colors"
                title="Aktifkan sinkronisasi tabel Supabase"
              >
                <Database size={15} />
                <span>Setup Tabel Supabase</span>
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-blue-200 transition-all active:scale-95"
              >
                <Plus size={16} />
                <span>Tambah Media Edukasi</span>
              </button>
            )}
          </div>
        </div>

        {/* Header Banner */}
        <div className="bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-700 rounded-[2rem] p-6 sm:p-8 md:p-10 text-white shadow-xl relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 bg-cyan-300/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-[10px] font-black uppercase tracking-widest">
                <Sparkles size={12} />
                <span>SIAP SPANJU · SMP NEGERI 7 PASURUAN</span>
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight leading-tight">
                Media Edukasi Digital
              </h1>
              <p className="text-sm text-sky-100 max-w-2xl font-medium leading-relaxed">
                Pusat koleksi video edukasi, infografis, e-modul, flipbook, dan bahan ajar digital pembinaan karakter serta pembelajaran siswa SMP Negeri 7 Pasuruan.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="bg-white/15 backdrop-blur-md border border-white/20 rounded-2xl px-5 py-3.5 text-center">
                <p className="text-2xl sm:text-3xl font-black leading-none">{items.length}</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-sky-100 mt-1">
                  Total Media
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari judul, topik, kategori, atau penyusun media edukasi..."
                className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white cursor-pointer"
            >
              <option value="Semua">Semua Kategori</option>
              {KATEGORI_OPTIONS.map((kat) => (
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
            {(Object.keys(MEDIA_TYPE_META) as MediaType[]).map((typeKey) => {
              const meta = MEDIA_TYPE_META[typeKey];
              const Icon = meta.icon;
              const count = items.filter((i) => i.jenis_media === typeKey).length;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setSelectedType(typeKey)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                    selectedType === typeKey
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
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

        {/* Media Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <div className="w-10 h-10 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mb-3" />
            <p className="text-sm font-bold">Memuat Media Edukasi Digital...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-[2rem] border-2 border-dashed border-slate-200 p-10 sm:p-14 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
              <FolderOpen size={30} />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-black text-slate-800">
                {items.length === 0
                  ? 'Belum Ada Media Edukasi Digital'
                  : 'Media Tidak Ditemukan'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {items.length === 0
                  ? 'Tambahkan tautan video YouTube, flipbook Heyzine, presentasi Canva, modul Google Drive, atau unggah poster infografis edukasi untuk siswa dan wali murid.'
                  : 'Coba ubah kata kunci pencarian atau filter kategori/jenis media.'}
              </p>
            </div>
            {canManage && items.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-blue-200 transition-all"
              >
                <Plus size={16} />
                <span>Tambah Media Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => {
              const meta = MEDIA_TYPE_META[item.jenis_media] || MEDIA_TYPE_META.tautan;
              const TypeIcon = meta.icon;
              const ytId = extractYouTubeId(item.url);
              const coverSrc =
                item.thumbnail_url ||
                (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null);
              const canPreview = Boolean(item.thumbnail_url || getEmbedUrl(item.url));

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-[1.75rem] border border-slate-200/80 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
                >
                  {/* Cover */}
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
                        <span className="text-[11px] font-black uppercase tracking-widest opacity-85">
                          {meta.label}
                        </span>
                      </div>
                    )}

                    {ytId && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="absolute inset-0 bg-slate-900/25 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity"
                        aria-label={`Putar ${item.judul}`}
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
                          onClick={() => openEditModal(item)}
                          className="p-2 rounded-lg bg-white/90 hover:bg-white text-slate-700 hover:text-blue-600 shadow-xs transition-colors"
                          title="Edit media"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded-lg bg-white/90 hover:bg-white text-slate-700 hover:text-rose-600 shadow-xs transition-colors"
                          title="Hapus media"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                          {item.kategori}
                        </span>
                        {item.penyusun && (
                          <span className="truncate max-w-[140px]">{item.penyusun}</span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-slate-800 leading-snug line-clamp-2">
                        {item.judul}
                      </h3>
                      {item.deskripsi && (
                        <p className="text-xs text-slate-500 font-medium leading-relaxed line-clamp-3">
                          {item.deskripsi}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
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
                              ? 'px-3 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-100'
                              : 'flex-1 px-3 bg-blue-600 text-white hover:bg-blue-700'
                          } inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors`}
                        >
                          <ExternalLink size={14} />
                          <span>Buka</span>
                        </a>
                      )}
                      {item.url && (
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(item)}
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

      {/* Add / Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h2 className="text-lg font-black text-slate-800">
                  {editingItem ? 'Edit Media Edukasi Digital' : 'Tambah Media Edukasi Digital'}
                </h2>
                <p className="text-xs text-slate-500 font-medium">
                  Lengkapi detail media edukasi yang akan dibagikan di SIAP SPANJU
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
                  Judul Media *
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Poster Pencegahan Perundungan di Sekolah"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {KATEGORI_OPTIONS.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Jenis Media
                  </label>
                  <select
                    value={jenisMedia}
                    onChange={(e) => setJenisMedia(e.target.value as MediaType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {(Object.keys(MEDIA_TYPE_META) as MediaType[]).map((key) => (
                      <option key={key} value={key}>
                        {MEDIA_TYPE_META[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Tautan / URL Media (YouTube, Canva, Heyzine, Google Drive, Website)
                </label>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Gambar Poster / Thumbnail (Opsional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors">
                    <Upload size={15} />
                    <span>Unggah Gambar</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  {thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => setThumbnailUrl('')}
                      className="text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      Hapus Gambar
                    </button>
                  )}
                </div>
                {thumbnailUrl && (
                  <div className="mt-3 rounded-2xl overflow-hidden border border-slate-200 max-h-44">
                    <img
                      src={thumbnailUrl}
                      alt="Pratinjau gambar"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Deskripsi Singkat
                </label>
                <textarea
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  rows={3}
                  placeholder="Jelaskan isi atau manfaat media edukasi ini..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
                  Penyusun / Sumber
                </label>
                <input
                  type="text"
                  value={penyusun}
                  onChange={(e) => setPenyusun(e.target.value)}
                  placeholder="Tim BK / UKS / Guru Mapel"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-md"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Media'}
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
                <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">
                  {previewItem.kategori}
                </p>
                <h3 className="text-base sm:text-lg font-black text-slate-800 truncate">
                  {previewItem.judul}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewItem.url && (
                  <a
                    href={getSafeExternalUrl(previewItem.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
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
              ) : previewItem.thumbnail_url ? (
                <img
                  src={previewItem.thumbnail_url}
                  alt={previewItem.judul}
                  className="max-h-[68vh] w-auto rounded-2xl shadow-lg object-contain"
                />
              ) : null}
              {previewItem.deskripsi && (
                <p className="mt-4 text-sm text-slate-600 font-medium text-center max-w-2xl">
                  {previewItem.deskripsi}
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
              <h3 className="text-lg font-black text-slate-900">Hapus Media Edukasi?</h3>
              <p className="text-sm text-slate-500">
                Media <span className="font-bold text-slate-700">"{deleteTarget.judul}"</span> akan dihapus permanen.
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

      {/* Optional Supabase SQL Setup Modal */}
      {showSqlModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-800">
                SQL Tabel Supabase: media_edukasi_digital
              </h3>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Saat ini data tersimpan di browser lokal karena tabel <code className="font-mono font-bold text-slate-700">media_edukasi_digital</code> belum dibuat di Supabase. Jalankan SQL berikut di SQL Editor Supabase agar data tersinkron ke semua perangkat:
            </p>
            <pre className="bg-slate-900 text-slate-100 p-4 rounded-2xl text-[11px] overflow-x-auto max-h-64 font-mono">
              {SQL_SETUP_SCRIPT}
            </pre>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                {sqlCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>{sqlCopied ? 'SQL Disalin' : 'Salin SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSqlModal(false);
                  fetchMedia();
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Muat Ulang Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
