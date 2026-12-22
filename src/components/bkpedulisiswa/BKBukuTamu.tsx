import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Save,
  Trash2,
  Edit2,
  Search,
  Printer,
  CheckCircle2,
  RotateCcw,
  PenTool,
  Clock,
  Calendar,
  Phone,
  Building2,
  MapPin,
  UserCheck,
  Download,
  X,
  AlertCircle,
  LogOut as LogOutIcon,
  Database,
  Copy,
  Check,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { sabdaService, BukuTamuBK, GURU_BK_OPTIONS, getDefaultGuruBK } from '../../lib/sabdaBkService';
import { getStoredSupabaseConfig } from '../../lib/supabase';
import BKKopSurat, { printBKReport } from './BKKopSurat';
import BKSignaturePadModal from './BKSignaturePadModal';

const HARI_INDONESIA = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_INDONESIA = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const getHariFromDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return HARI_INDONESIA[d.getDay()] || '';
};

const formatHariTanggal = (dateStr: string, storedHari?: string): string => {
  if (!dateStr) return '-';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return storedHari ? `${storedHari}, ${dateStr}` : dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const hari = storedHari || HARI_INDONESIA[d.getDay()] || '';
  return `${hari}, ${parts[2]} ${BULAN_INDONESIA[parts[1] - 1]} ${parts[0]}`;
};

const getTodayISO = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const getCurrentHHMM = (): string => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const INSTANSI_SUGGESTIONS = [
  'Orang Tua / Wali Siswa',
  'Dinas Pendidikan & Kebudayaan Kota Pasuruan',
  'Puskesmas Gadingrejo',
  'Polsek / Bhabinkamtibmas',
  'Kelurahan / Kecamatan',
  'Komite Sekolah',
  'Alumni SMPN 7 Pasuruan',
  'Tamu Umum'
];

const TUJUAN_SUGGESTIONS = [
  ...GURU_BK_OPTIONS.map((g) => `${g} (Guru BK)`),
  'Kepala Sekolah (Drs. Edy Suprayitno, M.M.)',
  'Waka Kesiswaan',
  'Wali Kelas',
  'Tim TPPK / Satgas SRA'
];

export default function BKBukuTamu({ user }: { user?: any }) {
  const isAdmin = user?.role === 'full';
  const [records, setRecords] = useState<BukuTamuBK[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState({ start: '', end: '' });
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isSignModalOpen, setIsSignModalOpen] = useState(false);
  const [signTargetRecord, setSignTargetRecord] = useState<BukuTamuBK | null>(null);
  const [showPrintAllModal, setShowPrintAllModal] = useState(false);
  const [printSingleItem, setPrintSingleItem] = useState<BukuTamuBK | null>(null);
  const [tableReady, setTableReady] = useState<boolean | null>(null);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [verifyingTable, setVerifyingTable] = useState(false);
  const [sqlFeedback, setSqlFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const supabaseProjectRef = useMemo(() => {
    const url = getStoredSupabaseConfig().url || 'https://ltfwkunozemldjivnqfq.supabase.co';
    const match = url.match(/https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
    return match?.[1] || 'ltfwkunozemldjivnqfq';
  }, []);
  const supabaseSqlEditorUrl = `https://supabase.com/dashboard/project/${supabaseProjectRef}/sql/new`;
  const supabaseTableEditorUrl = `https://supabase.com/dashboard/project/${supabaseProjectRef}/editor`;

  const createEmptyForm = () => {
    const today = getTodayISO();
    return {
      tanggal: today,
      hari: getHariFromDate(today),
      nama_pengunjung: '',
      instansi_asal: '',
      alamat: '',
      no_hp: '',
      keperluan: '',
      tujuan_pihak: `${getDefaultGuruBK(user)} (Guru BK)`,
      waktu_datang: getCurrentHHMM(),
      waktu_pulang: '',
      tanda_tangan: ''
    };
  };

  const [formData, setFormData] = useState(createEmptyForm);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [data, exists] = await Promise.all([
        sabdaService.getBukuTamu(),
        sabdaService.checkBukuTamuTableExists()
      ]);
      setRecords(data);
      setTableReady(exists);
    } catch (err) {
      console.error('Gagal memuat Buku Tamu BK:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sabdaService.bukuTamuSqlSchema);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleVerifySupabaseTable = async () => {
    setVerifyingTable(true);
    setSqlFeedback(null);
    try {
      const res = await sabdaService.verifyAndSyncBukuTamuTable();
      if (!res.exists) {
        setTableReady(false);
        setSqlFeedback({
          type: 'error',
          text:
            res.errorMessage ||
            `Tabel ${sabdaService.bukuTamuTableName} belum terdeteksi di Supabase. Pastikan Anda sudah menekan Run di SQL Editor.`
        });
        return;
      }
      setTableReady(true);
      await loadData();
      setIsSqlModalOpen(false);
      setStatusMsg({
        type: 'success',
        text:
          res.syncedCount > 0
            ? `Tabel ${sabdaService.bukuTamuTableName} aktif di Supabase Table Editor dan ${res.syncedCount} data SIAP SPANJU berhasil disinkronkan!`
            : `Tabel ${sabdaService.bukuTamuTableName} berhasil terhubung ke Supabase Table Editor (terpisah dari buku_tamu Sahabat Siswa).`
      });
      setTimeout(() => setStatusMsg(null), 5000);
    } catch (err: any) {
      setSqlFeedback({
        type: 'error',
        text: err?.message || 'Gagal memverifikasi tabel Supabase.'
      });
    } finally {
      setVerifyingTable(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData(createEmptyForm());
  };

  const handleTanggalChange = (newDate: string) => {
    setFormData((prev) => ({
      ...prev,
      tanggal: newDate,
      hari: getHariFromDate(newDate)
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tanggal || !formData.nama_pengunjung.trim() || !formData.keperluan.trim() || !formData.tujuan_pihak.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Mohon lengkapi Hari/Tanggal, Nama Pengunjung, Keperluan Kunjungan, dan Tujuan/Pihak yang Ditemui.'
      });
      return;
    }

    setSaving(true);
    setStatusMsg(null);
    try {
      const record: BukuTamuBK = {
        id: editingId || `bt-siap-${Date.now()}`,
        sumber_aplikasi: 'SIAP_SPANJU',
        hari: formData.hari || getHariFromDate(formData.tanggal),
        tanggal: formData.tanggal,
        nama_pengunjung: formData.nama_pengunjung.trim(),
        instansi_asal: formData.instansi_asal.trim() || '-',
        alamat: formData.alamat.trim() || '-',
        no_hp: formData.no_hp.trim() || '-',
        keperluan: formData.keperluan.trim(),
        tujuan_pihak: formData.tujuan_pihak.trim(),
        waktu_datang: formData.waktu_datang || getCurrentHHMM(),
        waktu_pulang: formData.waktu_pulang || '',
        tanda_tangan: formData.tanda_tangan || '',
        created_at: editingId
          ? records.find((r) => r.id === editingId)?.created_at || new Date().toISOString()
          : new Date().toISOString()
      };

      const updated = await sabdaService.saveBukuTamu(record);
      setRecords(updated);
      setStatusMsg({
        type: 'success',
        text: editingId
          ? 'Catatan kunjungan / tamu berhasil diperbarui!'
          : 'Catatan kunjungan / tamu berhasil disimpan ke Buku Tamu BK!'
      });
      resetForm();
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || 'Gagal menyimpan catatan kunjungan / tamu.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item: BukuTamuBK) => {
    setEditingId(item.id);
    setFormData({
      tanggal: item.tanggal || getTodayISO(),
      hari: item.hari || getHariFromDate(item.tanggal || getTodayISO()),
      nama_pengunjung: item.nama_pengunjung || '',
      instansi_asal: item.instansi_asal === '-' ? '' : item.instansi_asal || '',
      alamat: item.alamat === '-' ? '' : item.alamat || '',
      no_hp: item.no_hp === '-' ? '' : item.no_hp || '',
      keperluan: item.keperluan || '',
      tujuan_pihak: item.tujuan_pihak || '',
      waktu_datang: item.waktu_datang || '',
      waktu_pulang: item.waktu_pulang || '',
      tanda_tangan: item.tanda_tangan || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickCheckout = async (item: BukuTamuBK) => {
    const nowTime = getCurrentHHMM();
    try {
      const updated = await sabdaService.saveBukuTamu({
        ...item,
        waktu_pulang: nowTime
      });
      setRecords(updated);
      setStatusMsg({
        type: 'success',
        text: `Waktu pulang untuk ${item.nama_pengunjung} dicatat pukul ${nowTime} WIB.`
      });
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'Gagal mencatat waktu pulang.' });
    }
  };

  const handleSaveSignature = async (sigUrl: string) => {
    if (signTargetRecord) {
      const updated = await sabdaService.saveBukuTamu({
        ...signTargetRecord,
        tanda_tangan: sigUrl
      });
      setRecords(updated);
      setSignTargetRecord(null);
      setStatusMsg({
        type: 'success',
        text: `Tanda tangan ${signTargetRecord.nama_pengunjung} berhasil disimpan.`
      });
      setTimeout(() => setStatusMsg(null), 3500);
    } else {
      setFormData((prev) => ({ ...prev, tanda_tangan: sigUrl }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      const updated = await sabdaService.deleteBukuTamu(deleteConfirmId);
      setRecords(updated);
      if (editingId === deleteConfirmId) resetForm();
      setDeleteConfirmId(null);
      setStatusMsg({ type: 'success', text: 'Catatan kunjungan / tamu berhasil dihapus.' });
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'Gagal menghapus data.' });
      setDeleteConfirmId(null);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((item) => {
      if (dateFilter.start && item.tanggal < dateFilter.start) return false;
      if (dateFilter.end && item.tanggal > dateFilter.end) return false;
      if (!q) return true;
      return (
        (item.nama_pengunjung || '').toLowerCase().includes(q) ||
        (item.instansi_asal || '').toLowerCase().includes(q) ||
        (item.alamat || '').toLowerCase().includes(q) ||
        (item.no_hp || '').toLowerCase().includes(q) ||
        (item.keperluan || '').toLowerCase().includes(q) ||
        (item.tujuan_pihak || '').toLowerCase().includes(q) ||
        (item.hari || '').toLowerCase().includes(q) ||
        (item.tanggal || '').toLowerCase().includes(q)
      );
    });
  }, [records, searchTerm, dateFilter]);

  const todayISO = getTodayISO();
  const todayCount = records.filter((r) => r.tanggal === todayISO).length;
  const activeVisitsCount = records.filter((r) => !r.waktu_pulang).length;
  const signedCount = records.filter((r) => Boolean(r.tanda_tangan)).length;

  const handleExportExcel = () => {
    if (filteredRecords.length === 0) return;
    const rows = filteredRecords.map((item, idx) => ({
      No: idx + 1,
      'Hari & Tanggal Kunjungan': formatHariTanggal(item.tanggal, item.hari),
      'Nama Pengunjung': item.nama_pengunjung,
      'Instansi / Asal Pengunjung': item.instansi_asal,
      Alamat: item.alamat,
      'Nomor HP / WhatsApp': item.no_hp,
      'Keperluan Kunjungan': item.keperluan,
      'Tujuan / Pihak yang Ditemui': item.tujuan_pihak,
      'Waktu Datang': item.waktu_datang || '-',
      'Waktu Pulang': item.waktu_pulang || 'Belum pulang',
      'Status Tanda Tangan': item.tanda_tangan ? 'Sudah Tanda Tangan' : 'Belum'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Buku_Tamu_BK');
    XLSX.writeFile(wb, `Buku_Catatan_Kunjungan_Tamu_BK_${todayISO}.xlsx`);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-200 shrink-0">
            <BookOpen size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Buku Catatan Kunjungan / Tamu
              </h2>
              <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black uppercase tracking-wider">
                LAYANAN BK
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              Pencatatan tamu, orang tua/wali, instansi mitra, dan kunjungan ruang BK SMPN 7 Pasuruan
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSqlFeedback(null);
              setIsSqlModalOpen(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
              tableReady === false
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
            }`}
            title="Lihat SQL dan status tabel bk_buku_tamu_siap_spanju di Supabase Table Editor"
          >
            <Database size={14} />
            <span>{tableReady === false ? 'Buat Tabel Supabase' : 'SQL Tabel Supabase'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors disabled:opacity-50"
          >
            <Download size={14} />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintAllModal(true)}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50"
          >
            <Printer size={14} />
            <span>Cetak Buku Tamu</span>
          </button>
        </div>
      </div>

      {/* Info Banner if bk_buku_tamu_siap_spanju not yet created in Supabase Table Editor */}
      {tableReady === false && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Database size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-black">Tabel Supabase khusus SIAP SPANJU belum dibuat di Table Editor:</span>{' '}
              Jalankan SQL tabel{' '}
              <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-200">
                bk_buku_tamu_siap_spanju
              </code>{' '}
              agar inputan tamu SIAP SPANJU tampil di Table Editor dan terpisah 100% dari tabel{' '}
              <code className="font-mono font-bold bg-white px-1 py-0.5 rounded border border-amber-200">
                buku_tamu
              </code>{' '}
              milik Aplikasi Sahabat Siswa.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSqlFeedback(null);
              setIsSqlModalOpen(true);
            }}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition-colors"
          >
            <Database size={14} />
            <span>Salin SQL &amp; Buat Tabel</span>
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Kunjungan</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{records.length}</p>
        </div>
        <div className="bg-blue-50/70 rounded-2xl p-4 border border-blue-100 shadow-2xs">
          <p className="text-[10px] font-black uppercase tracking-wider text-blue-600">Tamu Hari Ini</p>
          <p className="text-2xl font-black text-blue-900 mt-1">{todayCount}</p>
        </div>
        <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-100 shadow-2xs">
          <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Belum Catat Pulang</p>
          <p className="text-2xl font-black text-amber-900 mt-1">{activeVisitsCount}</p>
        </div>
        <div className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-100 shadow-2xs">
          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Bertanda Tangan</p>
          <p className="text-2xl font-black text-emerald-900 mt-1">{signedCount}</p>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-bold animate-in fade-in ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMsg.type === 'success' ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-800">
              {editingId ? 'Edit Catatan Kunjungan / Tamu' : 'Formulir Catatan Kunjungan / Tamu Baru'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Lengkapi 10 data kunjungan tamu termasuk tanda tangan pengunjung secara digital
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              <RotateCcw size={13} />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        {/* Row 1: 1. Hari & Tanggal, 8. Waktu Datang, 9. Waktu Pulang */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              1. HARI DAN TANGGAL KUNJUNGAN *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={formData.hari}
                onChange={(e) => setFormData({ ...formData, hari: e.target.value })}
                placeholder="Hari"
                className="px-3.5 py-2.5 bg-blue-50/60 border border-blue-200 rounded-xl text-sm font-black text-blue-900 outline-none focus:border-blue-500"
                required
              />
              <input
                type="date"
                value={formData.tanggal}
                onChange={(e) => handleTanggalChange(e.target.value)}
                className="col-span-2 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              8. WAKTU DATANG *
            </label>
            <input
              type="time"
              value={formData.waktu_datang}
              onChange={(e) => setFormData({ ...formData, waktu_datang: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              9. WAKTU PULANG
            </label>
            <input
              type="time"
              value={formData.waktu_pulang}
              onChange={(e) => setFormData({ ...formData, waktu_pulang: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        {/* Row 2: 2. Nama Pengunjung, 3. Instansi/Asal, 5. No HP/WA */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              2. NAMA PENGUNJUNG *
            </label>
            <input
              type="text"
              value={formData.nama_pengunjung}
              onChange={(e) => setFormData({ ...formData, nama_pengunjung: e.target.value })}
              placeholder="Nama lengkap tamu / pengunjung"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              3. INSTANSI / ASAL PENGUNJUNG *
            </label>
            <input
              type="text"
              list="bk-instansi-list"
              value={formData.instansi_asal}
              onChange={(e) => setFormData({ ...formData, instansi_asal: e.target.value })}
              placeholder="Contoh: Orang Tua Siswa / Dinas / Instansi"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
              required
            />
            <datalist id="bk-instansi-list">
              {INSTANSI_SUGGESTIONS.map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              5. NOMOR HP / WHATSAPP
            </label>
            <input
              type="tel"
              value={formData.no_hp}
              onChange={(e) => setFormData({ ...formData, no_hp: e.target.value })}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        {/* Row 3: 4. Alamat & 7. Tujuan/Pihak yang Ditemui */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              4. ALAMAT
            </label>
            <input
              type="text"
              value={formData.alamat}
              onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
              placeholder="Alamat lengkap pengunjung / instansi"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
              7. TUJUAN / PIHAK YANG DITEMUI *
            </label>
            <input
              type="text"
              list="bk-tujuan-list"
              value={formData.tujuan_pihak}
              onChange={(e) => setFormData({ ...formData, tujuan_pihak: e.target.value })}
              placeholder="Contoh: WIWIK ISMIATI, S.Pd (Guru BK)"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 outline-none"
              required
            />
            <datalist id="bk-tujuan-list">
              {TUJUAN_SUGGESTIONS.map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Row 4: 6. Keperluan Kunjungan */}
        <div>
          <label className="block text-[11px] font-black uppercase text-slate-600 mb-1.5">
            6. KEPERLUAN KUNJUNGAN *
          </label>
          <textarea
            rows={2}
            value={formData.keperluan}
            onChange={(e) => setFormData({ ...formData, keperluan: e.target.value })}
            placeholder="Jelaskan keperluan atau maksud kunjungan ke layanan BK..."
            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 outline-none resize-none"
            required
          />
        </div>

        {/* Row 5: 10. Tanda Tangan Pengunjung */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-black uppercase text-slate-700 tracking-wider">
              10. TANDA TANGAN PENGUNJUNG
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {formData.tanda_tangan
                ? 'Tanda tangan digital pengunjung sudah terlampir.'
                : 'Klik tombol di samping agar pengunjung dapat membubuhkan tanda tangan secara langsung.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {formData.tanda_tangan && (
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 flex items-center gap-2">
                <img
                  src={formData.tanda_tangan}
                  alt="Tanda tangan pengunjung"
                  className="h-12 max-w-[140px] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, tanda_tangan: '' }))}
                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                  title="Hapus tanda tangan"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setSignTargetRecord(null);
                setIsSignModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all active:scale-95"
            >
              <PenTool size={15} />
              <span>{formData.tanda_tangan ? 'Ubah Tanda Tangan' : 'Bubuhkan Tanda Tangan'}</span>
            </button>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold"
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 disabled:opacity-60 ${
              editingId
                ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-200'
                : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200'
            }`}
          >
            <Save size={16} />
            <span>{saving ? 'Menyimpan...' : editingId ? 'Update Catatan Tamu' : 'Simpan Catatan Kunjungan'}</span>
          </button>
        </div>
      </form>

      {/* Daftar Catatan Kunjungan / Tamu */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-800">
              Daftar Buku Catatan Kunjungan / Tamu ({filteredRecords.length})
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Tersinkronisasi otomatis dengan Cloud Supabase
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama, instansi, keperluan..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:bg-white focus:border-blue-500 outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <input
                type="date"
                value={dateFilter.start}
                onChange={(e) => setDateFilter((prev) => ({ ...prev, start: e.target.value }))}
                className="text-xs font-semibold text-slate-700 bg-transparent outline-none"
              />
              <span className="text-[10px] font-bold text-slate-400">s/d</span>
              <input
                type="date"
                value={dateFilter.end}
                onChange={(e) => setDateFilter((prev) => ({ ...prev, end: e.target.value }))}
                className="text-xs font-semibold text-slate-700 bg-transparent outline-none"
              />
              {(dateFilter.start || dateFilter.end) && (
                <button
                  type="button"
                  onClick={() => setDateFilter({ start: '', end: '' })}
                  className="text-slate-400 hover:text-slate-600"
                  title="Reset filter tanggal"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm font-bold">
            Memuat data Buku Catatan Kunjungan / Tamu...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <BookOpen size={36} className="mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-500">
              {records.length === 0
                ? 'Belum ada catatan kunjungan / tamu BK.'
                : 'Tidak ada data yang cocok dengan filter pencarian.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 text-center w-10">No</th>
                  <th className="px-4 py-3">Hari &amp; Tanggal</th>
                  <th className="px-4 py-3">Pengunjung &amp; Instansi</th>
                  <th className="px-4 py-3">Alamat &amp; HP/WA</th>
                  <th className="px-4 py-3">Keperluan &amp; Tujuan</th>
                  <th className="px-4 py-3 text-center">Datang / Pulang</th>
                  <th className="px-4 py-3 text-center">Tanda Tangan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="px-4 py-3.5 text-center font-bold text-slate-400">{idx + 1}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <Calendar size={12} className="text-blue-600 shrink-0" />
                        <span>{formatHariTanggal(item.tanggal, item.hari)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-black text-slate-900 uppercase">{item.nama_pengunjung}</p>
                      <p className="text-[11px] font-semibold text-blue-700 flex items-center gap-1 mt-0.5">
                        <Building2 size={11} className="shrink-0" />
                        <span>{item.instansi_asal}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5 max-w-[200px]">
                      <p className="text-slate-600 flex items-start gap-1 leading-snug">
                        <MapPin size={11} className="text-slate-400 shrink-0 mt-0.5" />
                        <span>{item.alamat || '-'}</span>
                      </p>
                      {item.no_hp && item.no_hp !== '-' && (
                        <p className="text-emerald-700 font-bold flex items-center gap-1 mt-1">
                          <Phone size={11} className="shrink-0" />
                          <span>{item.no_hp}</span>
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 max-w-[250px]">
                      <p className="font-semibold text-slate-800 leading-snug">{item.keperluan}</p>
                      <p className="text-[11px] font-bold text-indigo-700 flex items-center gap-1 mt-1">
                        <UserCheck size={11} className="shrink-0" />
                        <span>Menemui: {item.tujuan_pihak}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold">
                          <Clock size={10} />
                          Datang: {item.waktu_datang || '-'}
                        </span>
                        {item.waktu_pulang ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                            Pulang: {item.waktu_pulang}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickCheckout(item)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-800 font-black transition-colors"
                            title="Catat waktu pulang sekarang"
                          >
                            <LogOutIcon size={10} />
                            <span>Catat Pulang</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {item.tanda_tangan ? (
                        <div className="inline-flex flex-col items-center gap-1">
                          <img
                            src={item.tanda_tangan}
                            alt={`TTD ${item.nama_pengunjung}`}
                            className="h-11 max-w-[100px] object-contain bg-white border border-slate-200 rounded-lg p-1"
                          />
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setSignTargetRecord(item);
                                setIsSignModalOpen(true);
                              }}
                              className="text-[10px] font-bold text-indigo-600 hover:underline"
                            >
                              Ubah TTD
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSignTargetRecord(item);
                            setIsSignModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold"
                        >
                          <PenTool size={11} />
                          <span>Tanda Tangan</span>
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintSingleItem(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                          title="Cetak Bukti Kunjungan"
                        >
                          <Printer size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Edit Catatan"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(item.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus Catatan"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Digital Signature Pad Modal */}
      <BKSignaturePadModal
        isOpen={isSignModalOpen}
        title="Tanda Tangan Digital Pengunjung"
        signerName={
          signTargetRecord
            ? signTargetRecord.nama_pengunjung
            : formData.nama_pengunjung || 'Pengunjung / Tamu BK'
        }
        signerRole="sasaran"
        onClose={() => {
          setIsSignModalOpen(false);
          setSignTargetRecord(null);
        }}
        onSave={handleSaveSignature}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 size={24} />
            </div>
            <div>
              <h4 className="text-base font-black text-slate-900">Hapus Catatan Kunjungan?</h4>
              <p className="text-xs text-slate-500 mt-1">
                Data catatan kunjungan tamu ini akan dihapus permanen dari Buku Tamu BK.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Full Buku Tamu Modal */}
      {showPrintAllModal && (
        <div
          className="fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowPrintAllModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-6xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <h4 className="font-black text-slate-800 text-sm sm:text-base">
                Pratinjau Cetak Buku Catatan Kunjungan / Tamu BK
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printBKReport('bk-buku-tamu-print-all', 'Buku Catatan Kunjungan / Tamu BK')
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Printer size={14} />
                  <span>Cetak Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintAllModal(false)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-200"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-6 bg-white">
              <div id="bk-buku-tamu-print-all" className="bg-white text-black">
                <BKKopSurat subtitle="LAYANAN BIMBINGAN DAN KONSELING (BK PEDULI SISWA)" />
                <h2 className="text-center text-sm font-black uppercase tracking-wider underline mb-2">
                  BUKU CATATAN KUNJUNGAN / TAMU
                </h2>
                <table className="w-full border-collapse border border-black text-[11px] mt-4">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-black px-2 py-1.5 text-center">No</th>
                      <th className="border border-black px-2 py-1.5">Hari / Tanggal</th>
                      <th className="border border-black px-2 py-1.5">Nama Pengunjung</th>
                      <th className="border border-black px-2 py-1.5">Instansi / Asal</th>
                      <th className="border border-black px-2 py-1.5">Alamat</th>
                      <th className="border border-black px-2 py-1.5">No. HP / WA</th>
                      <th className="border border-black px-2 py-1.5">Keperluan Kunjungan</th>
                      <th className="border border-black px-2 py-1.5">Tujuan / Pihak Ditemui</th>
                      <th className="border border-black px-2 py-1.5 text-center">Datang</th>
                      <th className="border border-black px-2 py-1.5 text-center">Pulang</th>
                      <th className="border border-black px-2 py-1.5 text-center">TTD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                        <td className="border border-black px-2 py-1.5">
                          {formatHariTanggal(item.tanggal, item.hari)}
                        </td>
                        <td className="border border-black px-2 py-1.5 font-bold">
                          {item.nama_pengunjung}
                        </td>
                        <td className="border border-black px-2 py-1.5">{item.instansi_asal}</td>
                        <td className="border border-black px-2 py-1.5">{item.alamat}</td>
                        <td className="border border-black px-2 py-1.5">{item.no_hp}</td>
                        <td className="border border-black px-2 py-1.5">{item.keperluan}</td>
                        <td className="border border-black px-2 py-1.5">{item.tujuan_pihak}</td>
                        <td className="border border-black px-2 py-1.5 text-center">
                          {item.waktu_datang || '-'}
                        </td>
                        <td className="border border-black px-2 py-1.5 text-center">
                          {item.waktu_pulang || '-'}
                        </td>
                        <td className="border border-black px-2 py-1 text-center">
                          {item.tanda_tangan ? (
                            <img
                              src={item.tanda_tangan}
                              alt="TTD"
                              className="h-9 max-w-[75px] object-contain mx-auto"
                            />
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Print Single Visit Card Modal */}
      {printSingleItem && (
        <div
          className="fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPrintSingleItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <h4 className="font-black text-slate-800 text-sm sm:text-base">
                Pratinjau Lembar Catatan Kunjungan Tamu
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printBKReport(
                      'bk-buku-tamu-print-single',
                      `Catatan Kunjungan - ${printSingleItem.nama_pengunjung}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Printer size={14} />
                  <span>Cetak Lembar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSingleItem(null)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-slate-200"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-6 bg-white">
              <div id="bk-buku-tamu-print-single" className="bg-white text-black space-y-4">
                <BKKopSurat subtitle="LAYANAN BIMBINGAN DAN KONSELING UPT SMPN 7 PASURUAN" />
                <h2 className="text-center text-sm font-black uppercase tracking-wider underline">
                  LEMBAR CATATAN KUNJUNGAN / TAMU
                </h2>

                <table className="w-full border-collapse border border-black text-xs">
                  <tbody>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold w-56 bg-slate-50">
                        1. Hari dan Tanggal Kunjungan
                      </td>
                      <td className="border border-black px-3 py-2">
                        {formatHariTanggal(printSingleItem.tanggal, printSingleItem.hari)}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        2. Nama Pengunjung
                      </td>
                      <td className="border border-black px-3 py-2 font-bold">
                        {printSingleItem.nama_pengunjung}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        3. Instansi / Asal Pengunjung
                      </td>
                      <td className="border border-black px-3 py-2">
                        {printSingleItem.instansi_asal}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        4. Alamat
                      </td>
                      <td className="border border-black px-3 py-2">{printSingleItem.alamat}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        5. Nomor HP / WhatsApp
                      </td>
                      <td className="border border-black px-3 py-2">{printSingleItem.no_hp}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        6. Keperluan Kunjungan
                      </td>
                      <td className="border border-black px-3 py-2">{printSingleItem.keperluan}</td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        7. Tujuan / Pihak yang Ditemui
                      </td>
                      <td className="border border-black px-3 py-2">
                        {printSingleItem.tujuan_pihak}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        8. Waktu Datang
                      </td>
                      <td className="border border-black px-3 py-2">
                        {printSingleItem.waktu_datang ? `${printSingleItem.waktu_datang} WIB` : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-black px-3 py-2 font-bold bg-slate-50">
                        9. Waktu Pulang
                      </td>
                      <td className="border border-black px-3 py-2">
                        {printSingleItem.waktu_pulang ? `${printSingleItem.waktu_pulang} WIB` : '-'}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center">
                  <div>
                    <p>Pihak yang Ditemui / Petugas BK,</p>
                    <div className="h-20" />
                    <p className="font-bold underline">{printSingleItem.tujuan_pihak}</p>
                  </div>
                  <div>
                    <p>Pasuruan, {formatHariTanggal(printSingleItem.tanggal, printSingleItem.hari)}</p>
                    <p>Pengunjung / Tamu,</p>
                    <div className="h-20 flex items-center justify-center">
                      {printSingleItem.tanda_tangan && (
                        <img
                          src={printSingleItem.tanda_tangan}
                          alt="Tanda tangan pengunjung"
                          className="h-16 max-w-[160px] object-contain"
                        />
                      )}
                    </div>
                    <p className="font-bold underline">{printSingleItem.nama_pengunjung}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Dedicated SQL & Table Editor Modal for bk_buku_tamu_siap_spanju */}
      {isSqlModalOpen && (
        <div
          className="fixed inset-0 z-[90] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsSqlModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Database size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    SQL &amp; Table Editor Supabase — Buku Tamu SIAP SPANJU
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Tabel:{' '}
                    <span className="font-mono font-bold text-blue-700">
                      public.{sabdaService.bukuTamuTableName}
                    </span>{' '}
                    (Terpisah dari <span className="font-mono font-semibold">buku_tamu</span> Sahabat Siswa)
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
              <div className="rounded-2xl bg-blue-50/80 border border-blue-200 p-4 text-xs text-slate-700 space-y-1.5">
                <div className="font-black text-blue-900">
                  Pemisahan Data SIAP SPANJU vs Aplikasi Sahabat Siswa
                </div>
                <p className="leading-relaxed">
                  Input data Buku Catatan Kunjungan / Tamu di <strong>SIAP SPANJU</strong> disimpan khusus pada tabel{' '}
                  <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-blue-200">
                    public.bk_buku_tamu_siap_spanju
                  </code>{' '}
                  dengan penanda <code className="font-mono font-bold">sumber_aplikasi = &apos;SIAP_SPANJU&apos;</code>, sehingga tidak pernah tercampur dengan tabel{' '}
                  <code className="font-mono font-bold bg-white px-1 py-0.5 rounded border border-blue-200">
                    public.buku_tamu
                  </code>{' '}
                  milik Aplikasi Sahabat Siswa.
                </p>
              </div>

              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside bg-slate-50 border border-slate-200 rounded-2xl p-4 font-medium">
                <li>
                  Buka dashboard Supabase proyek <span className="font-bold text-slate-800">SMPN7PAS</span>, lalu buka menu{' '}
                  <span className="font-bold text-slate-800">SQL Editor</span> (ikon <code className="px-1 py-0.5 bg-white border border-slate-200 rounded">&gt;_</code> di bawah Table Editor).
                </li>
                <li>
                  Klik tombol <span className="font-bold text-slate-800">Salin SQL</span> di bawah, tempelkan ke New Query, lalu klik <span className="font-bold text-slate-800">Run</span>.
                </li>
                <li>
                  Kembali ke sini lalu klik <span className="font-bold text-slate-800">Cek &amp; Hubungkan Table Editor</span>. Tabel{' '}
                  <code className="font-mono font-bold text-slate-800">bk_buku_tamu_siap_spanju</code> akan tampil di Table Editor dan data lama otomatis tersinkronisasi.
                </li>
              </ol>

              <div className="relative">
                <pre className="p-4 rounded-2xl bg-slate-900 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed max-h-64">
                  {sabdaService.bukuTamuSqlSchema}
                </pre>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-xs transition-colors"
                >
                  {copiedSql ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copiedSql ? 'Tersalin!' : 'Salin SQL'}</span>
                </button>
              </div>

              {sqlFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold ${
                    sqlFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {sqlFeedback.text}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  {copiedSql ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  <span>{copiedSql ? 'SQL Tersalin' : 'Salin SQL'}</span>
                </button>
                <a
                  href={supabaseSqlEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700"
                >
                  <ExternalLink size={14} />
                  <span>Buka SQL Editor</span>
                </a>
                <a
                  href={supabaseTableEditorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-600"
                >
                  <ExternalLink size={14} />
                  <span>Table Editor</span>
                </a>
              </div>

              <div className="flex items-center gap-2">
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
                  disabled={verifyingTable}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-colors"
                >
                  <RefreshCw size={14} className={verifyingTable ? 'animate-spin' : ''} />
                  <span>{verifyingTable ? 'Memeriksa...' : 'Cek & Hubungkan Table Editor'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
