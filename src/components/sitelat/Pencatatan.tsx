import React, { useState, useEffect } from 'react';
import { supabase, fetchAllSiswa } from '../../lib/supabase';
import { safeUUID } from '../../lib/safeUuid';
import { Siswa } from '../../types/sitelat';
import { CheckCircle2, ArrowLeft, Database, AlertCircle, ChevronDown, Search, X, Check, ListChecks } from 'lucide-react';
import { format } from 'date-fns';

export const SITELAT_ALASAN_OPTIONS = [
  'Bangun kesiangan',
  'Tidur terlalu malam',
  'Terlambat bersiap-siap ke sekolah',
  'Membantu pekerjaan orang tua di rumah',
  'Mengantar atau menjaga adik',
  'Menunggu orang tua mengantar',
  'Kendaraan yang digunakan mengalami kendala',
  'Tidak mendapatkan kendaraan atau transportasi',
  'Terjebak kemacetan di perjalanan',
  'Jarak rumah ke sekolah cukup jauh',
  'Kondisi cuaca buruk (hujan deras)',
  'Sarapan atau makan pagi terlalu lama',
  'Mencari atau menyiapkan perlengkapan sekolah',
  'Ada keperluan keluarga mendadak',
  'Kondisi kesehatan kurang baik',
  'Kurang memperhatikan waktu keberangkatan',
  'Sengaja berangkat terlambat karena kurang disiplin',
  'Bermain atau berkumpul dengan teman sebelum berangkat sekolah',
  'Menunggu teman untuk berangkat bersama'
];

const KELAS_OPTIONS = [
  ...Array.from({length: 8}, (_, i) => `7${String.fromCharCode(65+i)}`),
  ...Array.from({length: 8}, (_, i) => `8${String.fromCharCode(65+i)}`),
  ...Array.from({length: 8}, (_, i) => `9${String.fromCharCode(65+i)}`)
];

export default function Pencatatan() {
  const [step, setStep] = useState(1);
  const [siswaList, setSiswaList] = useState<Siswa[]>([]);
  const [loading, setLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Selection State
  const [selectedPeriode, setSelectedPeriode] = useState('2026');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedSiswa, setSelectedSiswa] = useState<Siswa | null>(null);
  const [selectedAlasan, setSelectedAlasan] = useState('');
  const [alasanLainnya, setAlasanLainnya] = useState('');

  // Popup State for Alasan Keterlambatan
  const [isAlasanPopupOpen, setIsAlasanPopupOpen] = useState(false);
  const [alasanSearch, setAlasanSearch] = useState('');

  // Extract available periods
  const availablePeriodes = Array.from(new Set(['2026', ...siswaList.map(s => s.periode || '2026')])).sort((a,b) => b.localeCompare(a));

  useEffect(() => {
    fetchSiswa();
  }, []);

  const fetchSiswa = async () => {
    setLoading(true);
    try {
      if (supabase) {
        const sData = await fetchAllSiswa();
        setIsConnected(true);
        if (sData) setSiswaList(sData);
      } else {
        setIsConnected(false);
        const localSiswa = JSON.parse(localStorage.getItem('sitelat_siswa') || '[]');
        setSiswaList(localSiswa);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectKelas = (kelas: string) => {
    setSelectedKelas(kelas);
    setStep(2);
  };

  const handleSelectSiswa = (siswa: Siswa) => {
    setSelectedSiswa(siswa);
    setSelectedAlasan('');
    setAlasanLainnya('');
    setAlasanSearch('');
    setStep(3);
  };

  const handlePickAlasanFromPopup = (alasan: string) => {
    setSelectedAlasan(alasan);
    setAlasanLainnya('');
    setIsAlasanPopupOpen(false);
    setAlasanSearch('');
  };

  const handleSubmit = async () => {
    if (!selectedSiswa || !selectedAlasan) return;
    
    const finalAlasan = selectedAlasan === 'Lainnya' ? alasanLainnya.trim() : selectedAlasan;
    if (selectedAlasan === 'Lainnya' && !finalAlasan) {
      setStatusMsg({ type: 'error', text: 'Mohon ketik alasan lainnya sebelum menyimpan!' });
      return;
    }

    setLoading(true);
    setStatusMsg(null);
    const newRecordId = safeUUID();
    const nowJam = format(new Date(), 'HH:mm:ss');
    const nowTgl = format(new Date(), 'yyyy-MM-dd');

    const newRecord = {
      id: newRecordId,
      siswa_id: selectedSiswa.id,
      tanggal: nowTgl,
      jam: nowJam,
      alasan: finalAlasan
    };

    try {
      if (supabase) {
        const { error } = await supabase.from('transaksi_terlambat').insert([{
          id: newRecord.id,
          siswa_id: selectedSiswa.id,
          tanggal: nowTgl,
          jam: nowJam,
          alasan: finalAlasan
        }]);
        if (error) {
          console.error("Supabase insert error:", error);
          setStatusMsg({ type: 'error', text: `Gagal menyimpan data: ${error.message || 'Kesalahan database'}` });
          setLoading(false);
          return;
        }
      } else {
        try {
          const localTrans = JSON.parse(localStorage.getItem('sitelat_transaksi') || '[]');
          localTrans.push(newRecord);
          // Keep at most 200 items in local fallback to protect mobile memory
          if (localTrans.length > 200) {
            localTrans.splice(0, localTrans.length - 200);
          }
          localStorage.setItem('sitelat_transaksi', JSON.stringify(localTrans));
        } catch (storageErr) {
          console.warn('Gagal menyimpan cache offline sitelat:', storageErr);
        }
      }
      
      setStatusMsg({ type: 'success', text: `Data keterlambatan untuk ${selectedSiswa.nama} berhasil dicatat!` });
      resetForm();
    } catch (error: any) {
      console.error('Error saving:', error);
      setStatusMsg({ type: 'error', text: `Terjadi kesalahan: ${error.message || 'Gagal menyimpan data'}` });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStep(1);
    setSelectedKelas('');
    setSelectedSiswa(null);
    setSelectedAlasan('');
    setAlasanLainnya('');
    setIsAlasanPopupOpen(false);
    setAlasanSearch('');
  };

  const filteredSiswaList = siswaList.filter(s => (s.periode || '2026') === selectedPeriode && s.kelas === selectedKelas);

  const filteredAlasanOptions = SITELAT_ALASAN_OPTIONS.map((label, index) => ({
    number: index + 1,
    label
  })).filter(opt => {
    const q = alasanSearch.trim().toLowerCase();
    if (!q) return true;
    return opt.label.toLowerCase().includes(q) || String(opt.number) === q;
  });

  const selectedAlasanIndex = SITELAT_ALASAN_OPTIONS.indexOf(selectedAlasan);

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden min-h-[600px] flex flex-col relative">
      {/* Connection Status */}
      <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-100 text-xs font-medium">
        <Database size={14} className={isConnected ? "text-emerald-500" : "text-amber-500"} />
        <span className={isConnected ? "text-emerald-700" : "text-amber-700"}>
          {isConnected ? 'Terhubung dengan Supabase' : 'Mode Lokal (Offline)'}
        </span>
      </div>

      <div className="p-8 md:p-12 text-center space-y-4 border-b border-slate-100">
        <h2 className="text-3xl font-black text-slate-800 tracking-tight">Input Kehadiran Mandiri</h2>
        <p className="text-slate-500">Silakan pilih Periode Tahun Ajaran, Kelas, dan Nama Siswa.</p>
        
        {/* Stepper */}
        <div className="flex items-center justify-center gap-4 mt-8">
          {[1, 2, 3].map((num) => (
            <React.Fragment key={num}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-colors ${
                step === num ? 'bg-blue-600 text-white shadow-md' : 
                step > num ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'
              }`}>
                {step > num ? <CheckCircle2 size={20} /> : num}
              </div>
              {num < 3 && (
                <div className={`w-12 h-1 rounded-full transition-colors ${
                  step > num ? 'bg-emerald-500' : 'bg-slate-100'
                }`} />
              )}
            </React.Fragment>
          ))}
        </div>

        {statusMsg && (
          <div className={`mt-4 p-4 rounded-2xl flex items-center gap-3 text-sm font-bold animate-in fade-in ${
            statusMsg.type === 'success' 
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' 
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}>
            {statusMsg.type === 'success' ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span className="flex-1 text-left">{statusMsg.text}</span>
            <button 
              type="button" 
              onClick={() => setStatusMsg(null)}
              className="text-xs opacity-60 hover:opacity-100 font-normal underline"
            >
              Tutup
            </button>
          </div>
        )}
      </div>

      <div className="p-8 md:p-12 flex-1 flex flex-col">
        {step > 1 && (
          <button 
            onClick={() => setStep(step - 1)}
            className="self-start mb-6 flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft size={16} /> Kembali
          </button>
        )}

        {step === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Periode Selector Header */}
            <div className="max-w-xs mx-auto mb-6">
              <label className="block text-center text-xs font-black uppercase text-slate-400 tracking-wider mb-2">
                Pilih Periode / Tahun Ajaran
              </label>
              <select
                value={selectedPeriode}
                onChange={(e) => setSelectedPeriode(e.target.value)}
                className="w-full text-center font-black text-sm bg-blue-50 text-blue-800 border-2 border-blue-200 py-2.5 px-4 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availablePeriodes.map(p => (
                  <option key={p} value={p}>Periode {p}</option>
                ))}
              </select>
            </div>

            <h3 className="text-xl font-bold text-center text-slate-800 uppercase tracking-widest mb-8">Pilih Kelas Kamu</h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-4">
              {KELAS_OPTIONS.map(k => (
                <button
                  key={k}
                  onClick={() => handleSelectKelas(k)}
                  className="py-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 text-slate-700 font-bold text-lg transition-all hover:scale-105 hover:shadow-md active:scale-95"
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-xl font-bold text-center text-slate-800 uppercase tracking-widest mb-8">Pilih Nama Kamu</h3>
            {filteredSiswaList.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                <p>Belum ada data siswa untuk kelas {selectedKelas}.</p>
                <p className="text-sm mt-2">Silakan hubungi operator untuk menambahkan data.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {filteredSiswaList.map(s => (
                  <button
                    key={s.id}
                    onClick={() => handleSelectSiswa(s)}
                    className="p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 text-left transition-all hover:scale-105 hover:shadow-md active:scale-95 flex flex-col gap-1"
                  >
                    <span className="font-bold text-slate-800">{s.nama}</span>
                    <span className="text-xs font-medium text-slate-500">Kelas {s.kelas}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-2xl mx-auto w-full">
            <div className="text-center space-y-2 mb-6">
              <h3 className="text-xl font-bold text-slate-800 uppercase tracking-widest">
                Pilih Alasan Keterlambatan
              </h3>
              {selectedSiswa && (
                <p className="text-sm font-semibold text-blue-600">
                  {selectedSiswa.nama} · Kelas {selectedSiswa.kelas}
                </p>
              )}
            </div>

            {/* Popup Selector Trigger */}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setAlasanSearch('');
                setIsAlasanPopupOpen(true);
              }}
              className={`w-full p-5 rounded-2xl border-2 transition-all flex items-center justify-between gap-4 text-left shadow-xs hover:shadow-md active:scale-[0.99] disabled:opacity-50 ${
                selectedAlasan && selectedAlasan !== 'Lainnya'
                  ? 'border-blue-500 bg-blue-50/70 text-blue-900'
                  : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/30 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-black text-sm ${
                    selectedAlasan && selectedAlasan !== 'Lainnya'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-blue-50 text-blue-600'
                  }`}
                >
                  {selectedAlasanIndex >= 0 ? selectedAlasanIndex + 1 : <ListChecks size={20} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Alasan Keterlambatan (19 Pilihan)
                  </p>
                  <p className="text-sm sm:text-base font-bold truncate mt-0.5">
                    {selectedAlasan && selectedAlasan !== 'Lainnya'
                      ? selectedAlasan
                      : 'Klik untuk memilih alasan keterlambatan...'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-blue-600 shrink-0 shadow-2xs">
                <span>{selectedAlasan && selectedAlasan !== 'Lainnya' ? 'Ubah' : 'Pilih'}</span>
                <ChevronDown size={15} />
              </div>
            </button>
            
            <div 
              className={`mt-4 p-6 rounded-2xl border-2 transition-colors space-y-4 cursor-pointer ${
                selectedAlasan === 'Lainnya' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-slate-50 hover:border-blue-500 hover:bg-blue-50'
              }`}
              onClick={() => setSelectedAlasan('Lainnya')}
            >
              <div className="flex items-center justify-between">
                <h4 className={`font-bold ${selectedAlasan === 'Lainnya' ? 'text-blue-700' : 'text-slate-700'}`}>Alasan Lainnya</h4>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  selectedAlasan === 'Lainnya' ? 'border-blue-500' : 'border-slate-300'
                }`}>
                  {selectedAlasan === 'Lainnya' && <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />}
                </div>
              </div>
              
              {selectedAlasan === 'Lainnya' && (
                <div className="flex gap-2 animate-in fade-in slide-in-from-top-2" onClick={e => e.stopPropagation()}>
                  <input 
                    type="text" 
                    placeholder="Ketik alasan manual..." 
                    value={alasanLainnya}
                    onChange={(e) => setAlasanLainnya(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 outline-none"
                    autoFocus
                  />
                </div>
              )}
            </div>

            <button 
              onClick={handleSubmit}
              disabled={loading || !selectedAlasan || (selectedAlasan === 'Lainnya' && !alasanLainnya.trim())}
              className="w-full mt-8 px-6 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:bg-slate-300 shadow-sm text-lg"
            >
              {loading ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        )}
      </div>

      {/* Popup Pilihan Alasan Keterlambatan */}
      {isAlasanPopupOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsAlasanPopupOpen(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h4 className="text-lg font-black text-slate-800 tracking-tight">
                  Pilih Alasan Keterlambatan
                </h4>
                <p className="text-xs font-medium text-slate-500 mt-0.5">
                  Pilih salah satu dari 19 alasan keterlambatan siswa berikut
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAlasanPopupOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label="Tutup popup alasan"
              >
                <X size={20} />
              </button>
            </div>

            <div className="px-6 pt-4 pb-3 border-b border-slate-100 bg-slate-50/70">
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={alasanSearch}
                  onChange={(e) => setAlasanSearch(e.target.value)}
                  placeholder="Cari alasan atau ketik nomor (1-19)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredAlasanOptions.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400 font-medium">
                  Alasan tidak ditemukan. Coba kata kunci lain atau pilih Alasan Lainnya.
                </div>
              ) : (
                filteredAlasanOptions.map((opt) => {
                  const isSelected = selectedAlasan === opt.label;
                  return (
                    <button
                      key={opt.number}
                      type="button"
                      onClick={() => handlePickAlasanFromPopup(opt.label)}
                      className={`w-full px-4 py-3.5 rounded-2xl border-2 text-left transition-all flex items-center gap-3.5 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-xs'
                          : 'border-slate-100 bg-white hover:border-blue-300 hover:bg-blue-50/40 text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {opt.number}
                      </span>
                      <span className="flex-1 text-sm font-bold leading-snug">
                        {opt.label}
                      </span>
                      {isSelected && (
                        <Check size={18} className="text-blue-600 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedAlasan('Lainnya');
                  setIsAlasanPopupOpen(false);
                }}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
              >
                Tulis Alasan Lainnya
              </button>
              <button
                type="button"
                onClick={() => setIsAlasanPopupOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

