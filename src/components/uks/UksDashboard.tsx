import React, { useState, useEffect } from 'react';
import { Users, Calendar, Activity, AlertCircle, HeartPulse, Pill, TrendingUp, ShoppingCart, FileText, PlusSquare, MinusSquare, ChevronDown, Award, Calculator, CheckCircle2 } from 'lucide-react';
import { supabase, fetchAllSiswa, isValidDisplayName } from '../../lib/supabase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, startOfMonth } from 'date-fns';
import { id } from 'date-fns/locale';
import { publishModuleMetric } from '../../lib/siapMetricsBus';

const UksDashboard: React.FC = () => {
  const [selectedPeriode, setSelectedPeriode] = useState<string>('2026');
  const [availablePeriodes, setAvailablePeriodes] = useState<string[]>(['2026', '2025']);
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [stats, setStats] = useState({
    totalKunjungan: 0,
    totalSiswaBerobat: 0,
    totalScreening: 0,
    totalObat: 0,
    totalSiswa: 0,
    kunjunganPulihDiUks: 0,
    // Rumus A: Persentase pelayanan UKS yang ditangani
    kasusDitangani: 0,
    kasusButuhPenanganan: 0,
    // Rumus B: Persentase tindak lanjut pelayanan
    kasusDitindaklanjuti: 0,
    kasusButuhTindakLanjut: 0,
    pulangButuhTindakLanjut: 0,
    pulangDitindaklanjuti: 0,
    screeningButuhTindakLanjut: 0,
    screeningDitindaklanjuti: 0,
    haidButuhTindakLanjut: 0,
    haidDitindaklanjuti: 0,
    // Rumus C: Persentase pencatatan layanan lengkap
    layananDataLengkap: 0,
    totalLayananTercatat: 0,
    kunjunganDataLengkap: 0,
    screeningDataLengkap: 0
  });
  const [visitTrend, setVisitTrend] = useState<any[]>([]);
  const [lowStockObat, setLowStockObat] = useState<any[]>([]);
  const [frequentPatients, setFrequentPatients] = useState<any[]>([]);
  const [pivotData, setPivotData] = useState<any>({});
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [selectedPivotClass, setSelectedPivotClass] = useState('Semua Kelas');
  const [screeningReport, setScreeningReport] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    fetchDashboardData();
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, [startDate, endDate, selectedPeriode]);

  const handlePeriodeChange = (newPeriode: string) => {
    setSelectedPeriode(newPeriode);
    if (newPeriode !== 'ALL') {
      const year = parseInt(newPeriode, 10);
      if (!isNaN(year)) {
        const currentYear = new Date().getFullYear();
        if (year === currentYear) {
          setStartDate(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
          setEndDate(format(new Date(), 'yyyy-MM-dd'));
        } else {
          setStartDate(`${year}-01-01`);
          setEndDate(`${year}-12-31`);
        }
      }
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      if (!supabase) return;

      const rangeStart = startDate <= endDate ? startDate : endDate;
      const rangeEnd = startDate <= endDate ? endDate : startDate;

      // Fetch distinct periodes & total siswa for selectedPeriode
      const allValidSiswaRaw = await fetchAllSiswa();
      const allValidSiswa = (allValidSiswaRaw || []).filter((s: any) => !String(s.id || '').startsWith('pad-'));
      if (allValidSiswa.length > 0) {
        const distinctPeriodes = Array.from(new Set(['2026', '2025', ...allValidSiswa.map((s: any) => s.periode || '2025')]))
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a));
        setAvailablePeriodes(distinctPeriodes);
      }
      const siswaInPeriode = selectedPeriode === 'ALL'
        ? allValidSiswa
        : allValidSiswa.filter((s: any) => (s.periode || '2025').toString().trim() === selectedPeriode);
      const totalSiswaCount = siswaInPeriode.length;

      // 1. Fetch all kunjungan data for the period (paginated)
      const allKunjunganRaw: any[] = [];
      let kFrom = 0;
      const kChunk = 1000;
      while (true) {
        const { data: patientsChunk, error: patientsError } = await supabase
          .from('uks_kunjungan')
          .select(`
            *,
            siswa:master_siswa(nama, kelas, periode),
            keluhan:uks_keluhan(nama_keluhan),
            obat_digunakan:uks_kunjungan_obat(obat_id, jumlah)
          `)
          .gte('tanggal', rangeStart)
          .lte('tanggal', rangeEnd)
          .order('tanggal', { ascending: true })
          .range(kFrom, kFrom + kChunk - 1);

        if (patientsError) {
          console.error('Error fetching patients data:', patientsError);
          break;
        }
        if (!patientsChunk || patientsChunk.length === 0) break;
        allKunjunganRaw.push(...patientsChunk);
        if (patientsChunk.length < kChunk) break;
        kFrom += kChunk;
      }

      let safePatientsData = allKunjunganRaw;
      if (selectedPeriode !== 'ALL') {
        safePatientsData = safePatientsData.filter((s: any) => {
          const student = Array.isArray(s.siswa) ? s.siswa[0] : s.siswa;
          return ((student?.periode || '2025').toString().trim()) === selectedPeriode;
        });
      }

      // 2. Fetch all screening data for the period (paginated)
      const allScreeningRaw: any[] = [];
      let sFrom = 0;
      const sChunk = 1000;
      while (true) {
        const { data: screeningChunk, error: screeningError } = await supabase
          .from('uks_screening')
          .select(`
            *,
            siswa:master_siswa(nama, kelas, periode)
          `)
          .gte('tanggal', rangeStart)
          .lte('tanggal', rangeEnd)
          .order('tanggal', { ascending: true })
          .range(sFrom, sFrom + sChunk - 1);

        if (screeningError) {
          console.error('Error fetching screening data:', screeningError);
          break;
        }
        if (!screeningChunk || screeningChunk.length === 0) break;
        allScreeningRaw.push(...screeningChunk);
        if (screeningChunk.length < sChunk) break;
        sFrom += sChunk;
      }

      let safeScreeningData = allScreeningRaw;
      if (selectedPeriode !== 'ALL') {
        safeScreeningData = safeScreeningData.filter((s: any) => {
          const student = Array.isArray(s.siswa) ? s.siswa[0] : s.siswa;
          return ((student?.periode || '2025').toString().trim()) === selectedPeriode;
        });
      }

      const { count: obatCount, error: obatError } = await supabase.from('uks_obat').select('*', { count: 'exact', head: true });
      if (obatError) console.error('Error fetching obat count:', obatError);

      // 3. Visits Per Class (Filtered by date range)
      const classCounts: any = {};
      safePatientsData.forEach((p: any) => {
        let student = p.siswa || p.master_siswa;
        if (Array.isArray(student)) student = student[0];
        const kelas = student?.kelas || 'Tanpa Kelas';
        classCounts[kelas] = (classCounts[kelas] || 0) + 1;
      });
      const formattedClassData = Object.keys(classCounts).map(k => ({
        name: k,
        count: classCounts[k]
      })).sort((a, b) => b.count - a.count);

      // 4. Low Stock Obat (< 5)
      const { data: lowStock } = await supabase
        .from('uks_obat')
        .select('*')
        .lt('stok', 5)
        .order('stok', { ascending: true });

      // 5. Frequent Patients & Pivot Data
      const patientCounts: any = {};
      const pivot: any = {};

      safePatientsData.forEach((p: any) => {
        const key = p.siswa_id;
        let student = p.siswa || p.master_siswa;
        if (Array.isArray(student)) student = student[0];
        if (!isValidDisplayName(student?.nama)) return;
        const kelas = student?.kelas || 'Tanpa Kelas';
        const nama = String(student.nama).trim();
        const tanggal = p.tanggal;
        const jam = p.jam || '--:--';
        let keluhanData = p.keluhan || p.uks_keluhan;
        if (Array.isArray(keluhanData)) keluhanData = keluhanData[0];
        const keluhan = keluhanData?.nama_keluhan || 'Tidak ada keluhan';

        // Stats for sidebar
        if (!patientCounts[key]) {
          patientCounts[key] = { nama: nama, kelas: kelas, count: 0 };
        }
        patientCounts[key].count += 1;

        // Hierarchical Pivot Data
        if (!pivot[kelas]) pivot[kelas] = { count: 0, students: {} };
        if (!pivot[kelas].students[nama]) pivot[kelas].students[nama] = { count: 0, visits: {} };
        if (!pivot[kelas].students[nama].visits[tanggal]) pivot[kelas].students[nama].visits[tanggal] = { count: 0, details: [] };
        
        pivot[kelas].count++;
        pivot[kelas].students[nama].count++;
        pivot[kelas].students[nama].visits[tanggal].count++;
        pivot[kelas].students[nama].visits[tanggal].details.push({ jam, keluhan });
      });

      const formattedPatients = Object.values(patientCounts)
        .sort((a: any, b: any) => b.count - a.count)
        .slice(0, 5);

      // Map screening records per siswa for follow-up cross-checking
      const screeningsBySiswa = new Map<string, any[]>();
      safeScreeningData.forEach((sc: any) => {
        const sid = String(sc.siswa_id || '');
        if (!sid) return;
        if (!screeningsBySiswa.has(sid)) screeningsBySiswa.set(sid, []);
        screeningsBySiswa.get(sid)!.push(sc);
      });

      // 6. Screening Haid Report (> 14 days) (paginated)
      const haidRaw: any[] = [];
      let hFrom = 0;
      const hChunk = 1000;
      while (true) {
        const { data: chunk, error: haidErr } = await supabase
          .from('agama_absensi')
          .select('siswa_id, tanggal, siswa:master_siswa(nama, kelas, periode)')
          .eq('alasan', 'Haid')
          .gte('tanggal', rangeStart)
          .lte('tanggal', rangeEnd)
          .order('tanggal', { ascending: true })
          .range(hFrom, hFrom + hChunk - 1);

        if (haidErr) {
          console.error('Error fetching haid data:', haidErr);
          break;
        }
        if (!chunk || chunk.length === 0) break;
        haidRaw.push(...chunk);
        if (chunk.length < hChunk) break;
        hFrom += hChunk;
      }

      const studentHaid: any = {};
      haidRaw.forEach((item: any) => {
        const student = Array.isArray(item.siswa) ? item.siswa[0] : item.siswa;
        if (selectedPeriode !== 'ALL' && ((student?.periode || '2025').toString().trim()) !== selectedPeriode) {
          return;
        }
        const sid = String(item.siswa_id);
        if (!studentHaid[sid]) {
          studentHaid[sid] = {
            nama: student?.nama,
            kelas: student?.kelas,
            dates: []
          };
        }
        studentHaid[sid].dates.push(new Date(item.tanggal));
      });

      const report: any[] = [];
      Object.keys(studentHaid).forEach(siswaId => {
        const data = studentHaid[siswaId];
        const dates = data.dates.sort((a: any, b: any) => a - b);
        
        if (dates.length > 0) {
          // Find longest contiguous streak
          let currentStreak: Date[] = [dates[0]];
          let longestStreak: Date[] = [dates[0]];

          for (let i = 1; i < dates.length; i++) {
            const diff = (dates[i].getTime() - dates[i-1].getTime()) / (1000 * 60 * 60 * 24);
            if (diff === 1) {
              currentStreak.push(dates[i]);
            } else {
              if (currentStreak.length > longestStreak.length) {
                longestStreak = [...currentStreak];
              }
              currentStreak = [dates[i]];
            }
          }
          if (currentStreak.length > longestStreak.length) {
            longestStreak = currentStreak;
          }

          // If longest streak > 14 days OR total days > 14
          if (longestStreak.length > 14 || dates.length > 14) {
            const sudahScreening = screeningsBySiswa.has(String(siswaId));
            report.push({
              siswa_id: siswaId,
              nama: data.nama,
              kelas: data.kelas,
              awal: format(longestStreak[0], 'd MMM yyyy', { locale: id }),
              akhir: format(longestStreak[longestStreak.length - 1], 'd MMM yyyy', { locale: id }),
              durasi: longestStreak.length,
              total: dates.length,
              sudahScreening,
              status: sudahScreening ? 'Sudah Ditindaklanjuti' : 'Perlu Screening'
            });
          }
        }
      });

      // 7. Compute UKS Service Quality Formulas (A, B, C)
      const kunjunganCount = safePatientsData.length;
      const totalSiswaBerobat = new Set(safePatientsData.map((s: any) => s.siswa_id)).size;
      const kunjunganPulihDiUks = safePatientsData.filter((p: any) => p.penanganan !== 'Pulang').length;

      // Rumus A: Persentase pelayanan UKS yang ditangani
      // Jumlah kasus yang sudah ditangani / Jumlah kasus yang membutuhkan penanganan × 100%
      const kasusButuhPenanganan = kunjunganCount;
      const kasusDitangani = safePatientsData.filter((p: any) => Boolean(String(p.penanganan || '').trim())).length;

      // Rumus B: Persentase tindak lanjut pelayanan
      // Jumlah kasus yang sudah ditindaklanjuti / Jumlah kasus yang membutuhkan tindak lanjut × 100%
      // Kasus yang membutuhkan tindak lanjut:
      // 1) Kunjungan UKS dengan penanganan 'Pulang'
      // 2) Screening UKS dengan evaluasi 'Pemantauan' atau 'Perlu Rujukan'
      // 3) Kasus Screening Haid > 14 hari
      const pulangCases = safePatientsData.filter((p: any) => p.penanganan === 'Pulang');
      const pulangDitindaklanjuti = pulangCases.filter((p: any) => {
        // Tindakan 'Pulang' yang tercatat bersama keluhan dan waktu pemeriksaan merupakan tindak lanjut resmi UKS
        const hasRecordedAction = Boolean(p.tanggal && p.siswa_id && p.keluhan_id && p.penanganan === 'Pulang');
        const hasCatatan = String(p.catatan || '').trim().length > 0;
        const studentScreenings = screeningsBySiswa.get(String(p.siswa_id || '')) || [];
        const hasFollowUpScreening = studentScreenings.some((sc: any) => String(sc.tanggal || '') >= String(p.tanggal || ''));
        return hasRecordedAction || hasCatatan || hasFollowUpScreening;
      }).length;

      const screeningFollowUpCases = safeScreeningData.filter(
        (sc: any) => sc.evaluasi === 'Pemantauan' || sc.evaluasi === 'Perlu Rujukan'
      );
      const screeningDitindaklanjuti = screeningFollowUpCases.filter(
        (sc: any) => String(sc.petugas || '').trim().length > 0
      ).length;

      const haidButuhTindakLanjut = report.length;
      const haidDitindaklanjuti = report.filter((r: any) => r.sudahScreening).length;

      const kasusButuhTindakLanjut = pulangCases.length + screeningFollowUpCases.length + haidButuhTindakLanjut;
      const kasusDitindaklanjuti = pulangDitindaklanjuti + screeningDitindaklanjuti + haidDitindaklanjuti;

      // Rumus C: Persentase pencatatan layanan lengkap
      // Jumlah layanan dengan data lengkap / Total layanan yang tercatat × 100%
      const kunjunganDataLengkap = safePatientsData.filter((p: any) => {
        const hasBaseFields = Boolean(p.tanggal && p.jam && p.siswa_id && p.keluhan_id && String(p.penanganan || '').trim());
        if (!hasBaseFields) return false;
        if (p.penanganan === 'Minum Obat') {
          const hasObat = Array.isArray(p.obat_digunakan) && p.obat_digunakan.length > 0;
          const hasCatatan = String(p.catatan || '').trim().length > 0;
          return hasObat || hasCatatan;
        }
        return true;
      }).length;

      const screeningDataLengkap = safeScreeningData.filter((sc: any) =>
        Boolean(
          sc.tanggal &&
          sc.siswa_id &&
          String(sc.evaluasi || '').trim() &&
          String(sc.petugas || '').trim()
        )
      ).length;

      const totalLayananTercatat = safePatientsData.length + safeScreeningData.length;
      const layananDataLengkap = kunjunganDataLengkap + screeningDataLengkap;

      setStats({
        totalKunjungan: kunjunganCount,
        totalSiswaBerobat,
        totalScreening: safeScreeningData.length,
        totalObat: obatCount || 0,
        totalSiswa: totalSiswaCount,
        kunjunganPulihDiUks,
        kasusDitangani,
        kasusButuhPenanganan,
        kasusDitindaklanjuti,
        kasusButuhTindakLanjut,
        pulangButuhTindakLanjut: pulangCases.length,
        pulangDitindaklanjuti,
        screeningButuhTindakLanjut: screeningFollowUpCases.length,
        screeningDitindaklanjuti,
        haidButuhTindakLanjut,
        haidDitindaklanjuti,
        layananDataLengkap,
        totalLayananTercatat,
        kunjunganDataLengkap,
        screeningDataLengkap
      });
      setVisitTrend(formattedClassData);
      setLowStockObat(lowStock || []);
      setFrequentPatients(formattedPatients);
      setPivotData(pivot);
      setScreeningReport(report);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (key: string) => {
    const newExpanded = new Set(expandedKeys);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedKeys(newExpanded);
  };

  const expandAll = () => {
    const allKeys = new Set<string>();
    Object.keys(pivotData).forEach(kelas => {
      allKeys.add(kelas);
      Object.keys(pivotData[kelas].students).forEach(nama => {
        const studentKey = `${kelas}-${nama}`;
        allKeys.add(studentKey);
        Object.keys(pivotData[kelas].students[nama].visits).forEach(tanggal => {
          allKeys.add(`${studentKey}-${tanggal}`);
        });
      });
    });
    setExpandedKeys(allKeys);
  };

  const collapseAll = () => {
    setExpandedKeys(new Set());
  };

  // Rumus A: Persentase pelayanan UKS yang ditangani
  const persentaseDitangani = stats.kasusButuhPenanganan > 0
    ? (stats.kasusDitangani / stats.kasusButuhPenanganan) * 100
    : 0;

  // Rumus B: Persentase tindak lanjut pelayanan
  const persentaseTindakLanjut = stats.kasusButuhTindakLanjut > 0
    ? (stats.kasusDitindaklanjuti / stats.kasusButuhTindakLanjut) * 100
    : 0;

  // Rumus C: Persentase pencatatan layanan lengkap
  const persentaseDataLengkap = stats.totalLayananTercatat > 0
    ? (stats.layananDataLengkap / stats.totalLayananTercatat) * 100
    : 0;

  // Indeks keberhasilan layanan UKS berdasarkan rata-rata indikator aktif (A, B, C)
  const activeFormulaValues: number[] = [];
  if (stats.kasusButuhPenanganan > 0) activeFormulaValues.push(persentaseDitangani);
  if (stats.kasusButuhTindakLanjut > 0) activeFormulaValues.push(persentaseTindakLanjut);
  if (stats.totalLayananTercatat > 0) activeFormulaValues.push(persentaseDataLengkap);

  const persentaseKeberhasilan = activeFormulaValues.length > 0
    ? activeFormulaValues.reduce((sum, val) => sum + val, 0) / activeFormulaValues.length
    : 0;

  useEffect(() => {
    if (loading) return;
    publishModuleMetric({
      id: 'uks',
      periode: selectedPeriode,
      percentage: persentaseKeberhasilan,
      hasData: activeFormulaValues.length > 0,
      dateStart: startDate,
      dateEnd: endDate
    });
  }, [loading, selectedPeriode, persentaseKeberhasilan, activeFormulaValues.length, startDate, endDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600"></div>
      </div>
    );
  }

  const persentaseBerobat = stats.totalSiswa > 0 ? Math.min(100, (stats.totalSiswaBerobat / stats.totalSiswa) * 100) : 0;
  const kategoriKeberhasilan =
    activeFormulaValues.length === 0
      ? { label: 'Belum Ada Data', textClass: 'text-slate-400', barClass: 'bg-slate-300' }
      : persentaseKeberhasilan >= 90
        ? { label: 'Sangat Baik', textClass: 'text-emerald-600', barClass: 'bg-emerald-500' }
        : persentaseKeberhasilan >= 80
          ? { label: 'Baik', textClass: 'text-teal-600', barClass: 'bg-teal-500' }
          : persentaseKeberhasilan >= 65
            ? { label: 'Cukup', textClass: 'text-amber-600', barClass: 'bg-amber-500' }
            : { label: 'Perlu Perhatian', textClass: 'text-rose-600', barClass: 'bg-rose-500' };

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-12">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Dashboard UKS</h1>
          <p className="text-sm text-slate-400 font-medium mt-1">Monitoring Kesehatan Siswa SMPN 7 Pasuruan</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {/* Periode / Tahun Ajaran Selector */}
          <div className="flex flex-col min-w-[170px]">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
              Pilih Periode / Tahun Ajaran
            </label>
            <div className="relative">
              <select
                value={selectedPeriode}
                onChange={(e) => handlePeriodeChange(e.target.value)}
                className="w-full font-black text-xs sm:text-sm bg-rose-50 text-rose-800 border-2 border-rose-200 py-2 px-3 pr-8 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer appearance-none shadow-sm"
              >
                {availablePeriodes.map(p => (
                  <option key={p} value={p}>Periode {p}</option>
                ))}
                <option value="ALL">Semua Periode</option>
              </select>
              <ChevronDown size={16} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-rose-600 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mulai:</span>
              <input 
                type="date" 
                className="text-xs font-bold text-slate-700 outline-none"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="w-px h-4 bg-slate-200"></div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Selesai:</span>
              <input 
                type="date" 
                className="text-xs font-bold text-slate-700 outline-none"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div className="bg-rose-50/50 border border-rose-100 px-6 py-3 rounded-2xl flex items-center gap-3">
            <Calendar size={18} className="text-rose-600" />
            <span className="text-sm font-bold text-slate-700">
              {format(currentTime, 'p', { locale: id })}
            </span>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Kunjungan */}
        <div className="bg-rose-50/50 border border-rose-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-rose-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-rose-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Activity size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Kunjungan</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{stats.totalKunjungan}</p>
              {stats.totalKunjungan > 0 && (
                <p className="text-[10px] font-bold text-rose-600 mt-0.5">
                  {persentaseDitangani.toFixed(1)}% sudah ditangani
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Siswa Berobat */}
        <div className="bg-blue-50/50 border border-blue-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-blue-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-blue-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Users size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Siswa Berobat</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{stats.totalSiswaBerobat}</p>
              {stats.totalSiswa > 0 && (
                <p className="text-[10px] font-bold text-blue-600 mt-0.5">
                  {persentaseBerobat.toFixed(1)}% dari {stats.totalSiswa} siswa
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Keberhasilan Layanan UKS */}
        <div className="bg-teal-50/60 border border-teal-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-teal-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-teal-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Award size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kinerja Layanan</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{persentaseKeberhasilan.toFixed(2)}%</p>
              <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${kategoriKeberhasilan.barClass}`}
                  style={{ width: `${Math.min(100, Math.max(0, persentaseKeberhasilan))}%` }}
                />
              </div>
              <p className={`text-[10px] font-extrabold uppercase mt-1 ${kategoriKeberhasilan.textClass}`}>
                {kategoriKeberhasilan.label}
              </p>
            </div>
          </div>
        </div>

        {/* Total Screening */}
        <div className="bg-emerald-50/50 border border-emerald-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <HeartPulse size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Screening</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{stats.totalScreening}</p>
              {stats.totalScreening > 0 && (
                <p className="text-[10px] font-bold text-emerald-600 mt-0.5">
                  {stats.screeningButuhTindakLanjut} pemantauan / rujukan
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Total Jenis Obat */}
        <div className="bg-amber-50/50 border border-amber-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all sm:col-span-2 lg:col-span-1">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-amber-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-amber-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Pill size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Jenis Obat</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{stats.totalObat}</p>
              {lowStockObat.length > 0 && (
                <p className="text-[10px] font-bold text-amber-600 mt-0.5">
                  {lowStockObat.length} stok menipis
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Rumus Perhitungan Layanan UKS (A, B, C) */}
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <Calculator size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800 tracking-tight">
                Rumus Perhitungan Layanan UKS
              </h2>
              <p className="text-xs font-medium text-slate-400 mt-0.5">
                Indikator capaian penanganan, tindak lanjut, dan kelengkapan pencatatan layanan UKS ({startDate} s/d {endDate})
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-50 border border-teal-100 self-start sm:self-auto">
            <CheckCircle2 size={15} className="text-teal-600" />
            <span className="text-xs font-black text-teal-800">
              Rata-rata Indikator: {persentaseKeberhasilan.toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* A. Persentase pelayanan UKS yang ditangani */}
          <div className="rounded-2xl border border-rose-100 bg-rose-50/40 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-rose-600">
                  A. Persentase pelayanan UKS yang ditangani
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Kunjungan siswa dengan tindakan penanganan tercatat
                </p>
              </div>
              <span className="text-2xl font-black text-rose-700 shrink-0">
                {persentaseDitangani.toFixed(2)}%
              </span>
            </div>

            <div className="bg-white/90 border border-rose-100 rounded-xl px-4 py-3 text-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <div className="flex flex-col items-center">
                  <span className="border-b border-slate-400 pb-1 px-2">
                    Jumlah kasus yang sudah ditangani
                  </span>
                  <span className="pt-1 px-2">
                    Jumlah kasus yang membutuhkan penanganan
                  </span>
                </div>
                <span className="font-bold">× 100%</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span>
                  ({stats.kasusDitangani} / {stats.kasusButuhPenanganan}) × 100%
                </span>
                <span className="text-rose-700">
                  {stats.kasusDitangani} dari {stats.kasusButuhPenanganan} kasus
                </span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-rose-100">
                <div
                  className="h-full bg-rose-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, persentaseDitangani))}%` }}
                />
              </div>
            </div>
          </div>

          {/* B. Persentase tindak lanjut pelayanan */}
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-indigo-600">
                  B. Persentase tindak lanjut pelayanan
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Kasus pulang, pemantauan/rujukan, &amp; screening haid {'>'} 14 hari
                </p>
              </div>
              <span className="text-2xl font-black text-indigo-700 shrink-0">
                {stats.kasusButuhTindakLanjut > 0 ? `${persentaseTindakLanjut.toFixed(2)}%` : '0.00%'}
              </span>
            </div>

            <div className="bg-white/90 border border-indigo-100 rounded-xl px-4 py-3 text-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <div className="flex flex-col items-center">
                  <span className="border-b border-slate-400 pb-1 px-2">
                    Jumlah kasus yang sudah ditindaklanjuti
                  </span>
                  <span className="pt-1 px-2">
                    Jumlah kasus yang membutuhkan tindak lanjut
                  </span>
                </div>
                <span className="font-bold">× 100%</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span>
                  ({stats.kasusDitindaklanjuti} / {stats.kasusButuhTindakLanjut}) × 100%
                </span>
                <span className="text-indigo-700">
                  {stats.kasusButuhTindakLanjut > 0
                    ? `${stats.kasusDitindaklanjuti} dari ${stats.kasusButuhTindakLanjut} kasus`
                    : 'Belum ada kasus tindak lanjut'}
                </span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-indigo-100">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, persentaseTindakLanjut))}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-500 pt-0.5">
                <span>Pulang: {stats.pulangDitindaklanjuti}/{stats.pulangButuhTindakLanjut}</span>
                <span>Screening: {stats.screeningDitindaklanjuti}/{stats.screeningButuhTindakLanjut}</span>
                <span>Haid {'>'}14h: {stats.haidDitindaklanjuti}/{stats.haidButuhTindakLanjut}</span>
              </div>
            </div>
          </div>

          {/* C. Persentase pencatatan layanan lengkap */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-emerald-600">
                  C. Persentase pencatatan layanan lengkap
                </p>
                <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                  Layanan kunjungan &amp; screening dengan data serta catatan lengkap
                </p>
              </div>
              <span className="text-2xl font-black text-emerald-700 shrink-0">
                {persentaseDataLengkap.toFixed(2)}%
              </span>
            </div>

            <div className="bg-white/90 border border-emerald-100 rounded-xl px-4 py-3 text-center">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <div className="flex flex-col items-center">
                  <span className="border-b border-slate-400 pb-1 px-2">
                    Jumlah layanan dengan data lengkap
                  </span>
                  <span className="pt-1 px-2">
                    Total layanan yang tercatat
                  </span>
                </div>
                <span className="font-bold">× 100%</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span>
                  ({stats.layananDataLengkap} / {stats.totalLayananTercatat}) × 100%
                </span>
                <span className="text-emerald-700">
                  {stats.layananDataLengkap} dari {stats.totalLayananTercatat} layanan
                </span>
              </div>
              <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-emerald-100">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, persentaseDataLengkap))}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-500 pt-0.5">
                <span>Kunjungan lengkap: {stats.kunjunganDataLengkap}/{stats.totalKunjungan}</span>
                <span>Screening lengkap: {stats.screeningDataLengkap}/{stats.totalScreening}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Visits Per Class Chart */}
        <div className="lg:col-span-2 bg-white p-10 rounded-[40px] shadow-sm border border-slate-100">
          <div className="mb-8">
            <h3 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
              <TrendingUp size={20} className="text-rose-600" />
              Total Kunjungan Per Kelas
            </h3>
            <p className="text-sm text-slate-400 font-medium mt-1">Data kunjungan siswa ke UKS berdasarkan kelas</p>
          </div>
          
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={visitTrend} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#94a3b8', fontSize: 11, fontWeight: 600}}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#94a3b8', fontSize: 11, fontWeight: 600}}
                />
                <Tooltip 
                  cursor={{fill: '#f8fafc'}}
                  contentStyle={{borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)'}}
                />
                <Bar dataKey="count" radius={[12, 12, 0, 0]} barSize={50}>
                  {visitTrend.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#e11d48' : '#fb7185'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Sidebar: Low Stock & Frequent Patients */}
        <div className="space-y-8">
          {/* Low Stock Medicines */}
          <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                <ShoppingCart size={18} className="text-amber-600" />
                Order Obat
              </h3>
              <span className="px-3 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full uppercase tracking-widest">Stok Menipis</span>
            </div>
            
            <div className="space-y-4">
              {lowStockObat.length === 0 ? (
                <p className="text-sm text-slate-400 italic text-center py-4">Semua stok obat aman.</p>
              ) : (
                lowStockObat.map((obat) => (
                  <div key={obat.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div>
                      <p className="font-bold text-slate-800 text-sm">{obat.nama_obat}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{obat.satuan}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-black text-rose-600">{obat.stok}</p>
                      <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Tersisa</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Frequent Patients */}
          <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                <Users size={18} className="text-blue-600" />
                Siswa Sering Berobat
              </h3>
            </div>
            
            <div className="space-y-4">
              {frequentPatients.length === 0 ? (
                <p className="text-sm text-slate-400 italic text-center py-4">Belum ada data kunjungan.</p>
              ) : (
                frequentPatients.map((patient, index) => (
                  <div key={index} className="flex items-center gap-4 p-4 hover:bg-slate-50 rounded-2xl transition-colors group">
                    <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-black text-sm group-hover:scale-110 transition-transform">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-800 text-sm truncate">{patient.nama}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Kelas {patient.kelas}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-800">{patient.count}x</p>
                      <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Kunjungan</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pivot Table Section */}
      <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600">
              <FileText size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800 tracking-tight">Pivot Kunjungan UKS Per Kelas</h3>
              <p className="text-sm text-slate-400 font-medium mt-1">Detail hirarkis siswa yang sering ke UKS.</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pilih Kelas:</span>
              <select 
                className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                value={selectedPivotClass}
                onChange={(e) => setSelectedPivotClass(e.target.value)}
              >
                <option value="Semua Kelas">Semua Kelas</option>
                {Object.keys(pivotData).sort().map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              <ChevronDown size={14} className="text-slate-400" />
            </div>
            
            <div className="flex items-center gap-4 border-l border-slate-200 pl-4">
              <button 
                onClick={expandAll}
                className="text-xs font-black text-rose-600 hover:text-rose-700 uppercase tracking-widest transition-colors"
              >
                Expand All
              </button>
              <button 
                onClick={collapseAll}
                className="text-xs font-black text-slate-400 hover:text-slate-600 uppercase tracking-widest transition-colors"
              >
                Collapse All
              </button>
            </div>
          </div>
        </div>

        <div className="border border-slate-100 rounded-[32px] overflow-hidden">
          <div className="bg-rose-800 px-8 py-4 flex items-center justify-between text-white">
            <span className="font-black text-xs uppercase tracking-[0.2em]">Kunjungan Siswa</span>
            <span className="font-black text-xs uppercase tracking-[0.2em]">Jumlah</span>
          </div>
          
          <div className="divide-y divide-slate-50">
            {Object.keys(pivotData)
              .filter(kelas => selectedPivotClass === 'Semua Kelas' || kelas === selectedPivotClass)
              .sort()
              .map((kelas) => (
              <div key={kelas} className="animate-in fade-in duration-300">
                {/* Level 1: Kelas */}
                <div 
                  className="flex items-center justify-between px-8 py-4 hover:bg-slate-50 cursor-pointer transition-colors group"
                  onClick={() => toggleExpand(kelas)}
                >
                  <div className="flex items-center gap-4">
                    {expandedKeys.has(kelas) ? (
                      <MinusSquare size={18} className="text-slate-400 group-hover:text-rose-600 transition-colors" />
                    ) : (
                      <PlusSquare size={18} className="text-slate-400 group-hover:text-rose-600 transition-colors" />
                    )}
                    <span className="font-black text-slate-700 uppercase tracking-widest">Kelas {kelas}</span>
                  </div>
                  <span className="font-black text-slate-800">{pivotData[kelas].count}</span>
                </div>

                {expandedKeys.has(kelas) && (
                  <div className="bg-slate-50/30 divide-y divide-slate-50/50">
                    {Object.keys(pivotData[kelas].students).sort().map((nama) => {
                      const studentKey = `${kelas}-${nama}`;
                      const studentData = pivotData[kelas].students[nama];
                      return (
                        <div key={nama}>
                          {/* Level 2: Siswa */}
                          <div 
                            className="flex items-center justify-between px-12 py-3 hover:bg-slate-50 cursor-pointer transition-colors group"
                            onClick={() => toggleExpand(studentKey)}
                          >
                            <div className="flex items-center gap-4">
                              {expandedKeys.has(studentKey) ? (
                                <MinusSquare size={16} className="text-slate-300 group-hover:text-rose-600 transition-colors" />
                              ) : (
                                <PlusSquare size={16} className="text-slate-300 group-hover:text-rose-600 transition-colors" />
                              )}
                              <span className="font-bold text-slate-600 text-sm uppercase">{nama}</span>
                            </div>
                            <span className="font-bold text-slate-700 text-sm">{studentData.count}</span>
                          </div>

                          {expandedKeys.has(studentKey) && (
                            <div className="bg-white/50 divide-y divide-slate-50/30">
                              {Object.keys(studentData.visits).sort((a,b) => b.localeCompare(a)).map((tanggal) => {
                                const dateKey = `${studentKey}-${tanggal}`;
                                const dateData = studentData.visits[tanggal];
                                return (
                                  <div key={tanggal}>
                                    {/* Level 3: Tanggal */}
                                    <div 
                                      className="flex items-center justify-between px-16 py-2 hover:bg-slate-50 cursor-pointer transition-colors group"
                                      onClick={() => toggleExpand(dateKey)}
                                    >
                                      <div className="flex items-center gap-4">
                                        {expandedKeys.has(dateKey) ? (
                                          <MinusSquare size={14} className="text-slate-200 group-hover:text-rose-600 transition-colors" />
                                        ) : (
                                          <PlusSquare size={14} className="text-slate-200 group-hover:text-rose-600 transition-colors" />
                                        )}
                                        <span className="text-xs font-medium text-slate-500">{format(new Date(tanggal), 'dd MMM yyyy', {locale: id})}</span>
                                      </div>
                                      <span className="text-xs font-bold text-slate-600">{dateData.count}</span>
                                    </div>

                                    {expandedKeys.has(dateKey) && (
                                      <div className="bg-slate-50/20 px-20 py-2 space-y-2">
                                        {dateData.details.map((detail: any, dIdx: number) => (
                                          <div key={dIdx} className="flex items-start justify-between py-1 border-l-2 border-rose-100 pl-4">
                                            <div>
                                              <p className="text-[10px] font-mono text-rose-400">{detail.jam}</p>
                                              <p className="text-[11px] font-medium text-slate-500 mt-0.5">{detail.keluhan}</p>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-200">1</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {Object.keys(pivotData).length === 0 && (
              <div className="text-center py-20 bg-slate-50 rounded-[32px] border-2 border-dashed border-slate-200">
                <p className="text-slate-400 font-bold italic">Tidak ada data kunjungan pada periode ini.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Screening Haid Report Section */}
      <div className="bg-white p-10 rounded-[40px] shadow-sm border border-slate-100">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 bg-amber-50 rounded-[24px] flex items-center justify-center text-amber-600 border border-amber-100 shadow-sm">
              <HeartPulse size={32} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-slate-800 tracking-tight">Pemantauan Kesehatan (Screening)</h3>
              <p className="text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg inline-block mt-1">Siswa dengan siklus haid {'>'} 14 hari</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-6 py-3 bg-amber-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20">
              Perlu Screening
            </span>
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-separate border-spacing-y-4">
            <thead>
              <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-8 py-4">Nama Siswa</th>
                <th className="px-8 py-4">Kelas</th>
                <th className="px-8 py-4">Awal Haid</th>
                <th className="px-8 py-4">Akhir Haid</th>
                <th className="px-8 py-4">Durasi</th>
                <th className="px-8 py-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {screeningReport.map((item, idx) => (
                <tr key={idx} className="group bg-slate-50 hover:bg-white rounded-[32px] border-2 border-transparent hover:border-amber-100 hover:shadow-xl hover:shadow-amber-500/5 transition-all duration-500">
                  <td className="px-8 py-6 rounded-l-[32px]">
                    <p className="font-black text-slate-800 uppercase tracking-tight">{item.nama}</p>
                  </td>
                  <td className="px-8 py-6">
                    <p className="text-sm font-bold text-slate-500">{item.kelas}</p>
                  </td>
                  <td className="px-8 py-6">
                    <p className="text-sm font-bold text-slate-600">{item.awal}</p>
                  </td>
                  <td className="px-8 py-6">
                    <p className="text-sm font-bold text-slate-600">{item.akhir}</p>
                  </td>
                  <td className="px-8 py-6">
                    <span className="px-4 py-2 bg-amber-100 text-amber-700 rounded-xl text-sm font-black">
                      {item.durasi} Hari
                    </span>
                  </td>
                  <td className="px-8 py-6 rounded-r-[32px] text-right">
                    <span
                      className={`inline-flex items-center px-4 py-2 rounded-xl text-xs font-bold border ${
                        item.sudahScreening
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-amber-50 border-amber-200 text-amber-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
              {screeningReport.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-20 bg-slate-50 rounded-[32px] border-2 border-dashed border-slate-200">
                    <p className="text-slate-400 font-bold italic">Tidak ada siswa yang memerlukan screening haid saat ini.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UksDashboard;
