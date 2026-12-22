import React, { useState, useEffect } from 'react';
import { supabase, fetchAllSiswa, fetchAllMasterSiswaRawMap, isValidDisplayName } from '../../lib/supabase';
import { TransaksiWithSiswa } from '../../types/sitelat';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Users, UserX, Clock, PhoneCall, Download, BarChart as BarChartIcon, ChevronDown, ChevronRight, FileText, Trophy, Star, TrendingUp, Calculator } from 'lucide-react';
import { format, subDays, parseISO, isAfter, isBefore, startOfDay, endOfDay, eachDayOfInterval } from 'date-fns';
import { publishModuleMetric } from '../../lib/siapMetricsBus';

interface SitelatFormulaMetrics {
  isSingleDay: boolean;
  hariEfektifPeriode: number;
  totalPersentaseTerlambatPeriode: number;
  rataRataKeterlambatanPeriode: number;
  rataRataKetepatanWaktuPeriode: number;
  rataRataSiswaTerlambatPerHari: number;
  rataRataSiswaTepatWaktuPerHari: number;
  tanggalHarian: string;
  isTanggalHarianEfektif: boolean;
  terlambatHarianCount: number;
  tepatWaktuHarianCount: number;
  persentaseTerlambatHarian: number;
  persentaseTepatWaktuHarian: number;
  hariEfektif30Hari: number;
  totalPersentaseTerlambat30Hari: number;
  rataRataKeterlambatan30Hari: number;
  rataRataKetepatanWaktu30Hari: number;
}

export default function Dashboard() {
  const [transaksi, setTransaksi] = useState<TransaksiWithSiswa[]>([]);
  const [totalSiswa, setTotalSiswa] = useState(0);
  const [terlambatHariIni, setTerlambatHariIni] = useState(0);
  const [perfectClasses, setPerfectClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<string>('All');
  const [selectedPeriode, setSelectedPeriode] = useState<string>('2026');
  const [availablePeriodes, setAvailablePeriodes] = useState<string[]>(['2026', '2025']);
  const [dateRange, setDateRange] = useState({
    start: format(new Date(), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });
  const [formulaMetrics, setFormulaMetrics] = useState<SitelatFormulaMetrics>({
    isSingleDay: true,
    hariEfektifPeriode: 0,
    totalPersentaseTerlambatPeriode: 0,
    rataRataKeterlambatanPeriode: 0,
    rataRataKetepatanWaktuPeriode: 0,
    rataRataSiswaTerlambatPerHari: 0,
    rataRataSiswaTepatWaktuPerHari: 0,
    tanggalHarian: format(new Date(), 'yyyy-MM-dd'),
    isTanggalHarianEfektif: true,
    terlambatHarianCount: 0,
    tepatWaktuHarianCount: 0,
    persentaseTerlambatHarian: 0,
    persentaseTepatWaktuHarian: 0,
    hariEfektif30Hari: 0,
    totalPersentaseTerlambat30Hari: 0,
    rataRataKeterlambatan30Hari: 0,
    rataRataKetepatanWaktu30Hari: 0
  });

  useEffect(() => {
    fetchData();
  }, [dateRange, selectedPeriode]);

  const handlePeriodeChange = (newPeriode: string) => {
    setSelectedPeriode(newPeriode);
    if (newPeriode !== 'ALL') {
      const year = parseInt(newPeriode, 10);
      if (!isNaN(year)) {
        const currentYear = new Date().getFullYear();
        if (year === currentYear) {
          setDateRange({
            start: format(new Date(), 'yyyy-MM-dd'),
            end: format(new Date(), 'yyyy-MM-dd')
          });
        } else {
          setDateRange({
            start: `${year}-01-01`,
            end: `${year}-12-31`
          });
        }
      }
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      const rangeStart = dateRange.start <= dateRange.end ? dateRange.start : dateRange.end;
      const rangeEnd = dateRange.start <= dateRange.end ? dateRange.end : dateRange.start;
      const thirtyDayStart = format(subDays(parseISO(rangeEnd), 29), 'yyyy-MM-dd');
      const fetchStart = thirtyDayStart < rangeStart ? thirtyDayStart : rangeStart;

      let activeSiswaList: any[] = [];
      let allWindowTransaksi: TransaksiWithSiswa[] = [];
      let todayLateIds: string[] = [];

      if (supabase) {
        const { data: siswaData } = await supabase.from('master_siswa').select('periode');
        if (siswaData && siswaData.length > 0) {
          const distinctPeriodes = Array.from(new Set(['2026', '2025', ...siswaData.map(s => s.periode || '2026')]))
            .filter(Boolean)
            .sort((a, b) => b.localeCompare(a));
          setAvailablePeriodes(distinctPeriodes);
        } else {
          setAvailablePeriodes(['2026', '2025']);
        }

        // Fetch total students for selectedPeriode using fetchAllSiswa (validated & deduplicated)
        const [allValidSiswa, rawSiswaMap] = await Promise.all([
          fetchAllSiswa(),
          fetchAllMasterSiswaRawMap()
        ]);
        const sData = selectedPeriode === 'ALL'
          ? allValidSiswa
          : allValidSiswa.filter(s => (s.periode || '2026').toString().trim() === selectedPeriode);

        activeSiswaList = sData;
        setTotalSiswa(sData.length);

        const siswaById = new Map<string, any>();
        rawSiswaMap.forEach((val, key) => siswaById.set(key, val));
        sData.forEach(s => {
          if (s?.id && isValidDisplayName(s.nama) && !siswaById.has(String(s.id))) {
            siswaById.set(String(s.id), s);
          }
        });

        const getCanonicalStudentKey = (s: any, fallbackId: string) => {
          const nis = String(s?.nis || '').trim();
          if (nis) return `NIS_${nis}`;
          const nm = String(s?.nama || '').trim().toLowerCase();
          const kls = String(s?.kelas || '').trim().toUpperCase();
          return nm ? `NAME_${nm}__${kls}` : fallbackId;
        };

        // Fetch today's latecomers (unique valid students)
        const { data: todayData } = await supabase
          .from('transaksi_terlambat')
          .select('siswa_id')
          .eq('tanggal', today);

        const todayCanonicalKeys = new Set<string>();
        todayLateIds = [];
        (todayData || []).forEach(t => {
          const matched = siswaById.get(String(t.siswa_id));
          if (!matched || !isValidDisplayName(matched.nama)) return;
          if (selectedPeriode !== 'ALL' && (matched.periode || '2026') !== selectedPeriode) return;
          todayLateIds.push(String(t.siswa_id));
          todayCanonicalKeys.add(getCanonicalStudentKey(matched, String(t.siswa_id)));
        });
        setTerlambatHariIni(todayCanonicalKeys.size);

        // Paginated fetch for union of [rangeStart, rangeEnd] and 30-day rolling window
        const pageSize = 1000;
        let from = 0;
        let hasMore = true;
        let fetchedAll: any[] = [];
        while (hasMore) {
          const { data: transChunk, error } = await supabase
            .from('transaksi_terlambat')
            .select(`*`)
            .gte('tanggal', fetchStart)
            .lte('tanggal', rangeEnd)
            .order('tanggal', { ascending: false })
            .order('jam', { ascending: false })
            .range(from, from + pageSize - 1);

          if (error) throw error;
          const chunk = transChunk || [];
          fetchedAll = fetchedAll.concat(chunk);
          hasMore = chunk.length === pageSize;
          from += pageSize;
        }

        let joinedAll = fetchedAll
          .map(t => {
            const matched = siswaById.get(String(t.siswa_id));
            if (!matched || !isValidDisplayName(matched.nama)) return null;
            return { ...t, siswa: matched };
          })
          .filter(Boolean) as TransaksiWithSiswa[];
        if (selectedPeriode !== 'ALL') {
          joinedAll = joinedAll.filter(t => ((t.siswa as any)?.periode || '2026') === selectedPeriode);
        }
        allWindowTransaksi = joinedAll;
      } else {
        // Fallback to local storage
        const localSiswa = JSON.parse(localStorage.getItem('sitelat_siswa') || '[]');
        const distinctPeriodes = Array.from(new Set(['2026', '2025', ...localSiswa.map((s: any) => s.periode || '2026')]))
          .filter(Boolean)
          .sort((a: any, b: any) => b.localeCompare(a));
        setAvailablePeriodes(distinctPeriodes as string[]);

        const filteredLocalSiswa = selectedPeriode === 'ALL'
          ? localSiswa
          : localSiswa.filter((s: any) => (s.periode || '2026') === selectedPeriode);
        activeSiswaList = filteredLocalSiswa;
        setTotalSiswa(filteredLocalSiswa.length);

        const localTrans = JSON.parse(localStorage.getItem('sitelat_transaksi') || '[]');
        const siswaById = new Map<string, any>();
        localSiswa.forEach((s: any) => {
          if (s?.id && isValidDisplayName(s.nama)) siswaById.set(String(s.id), s);
        });
        const todayTrans = localTrans.filter((t: any) => {
          const matched = siswaById.get(String(t.siswa_id));
          if (!matched || !isValidDisplayName(matched.nama)) return false;
          return t.tanggal === today && (selectedPeriode === 'ALL' || (matched.periode || '2026') === selectedPeriode);
        });
        todayLateIds = todayTrans.map((t: any) => String(t.siswa_id));
        setTerlambatHariIni(new Set(todayLateIds).size);

        let filteredTrans = localTrans
          .filter((t: any) => t.tanggal >= fetchStart && t.tanggal <= rangeEnd)
          .map((t: any) => {
            const matched = siswaById.get(String(t.siswa_id));
            if (!matched || !isValidDisplayName(matched.nama)) return null;
            return { ...t, siswa: matched };
          })
          .filter(Boolean)
          .sort((a: any, b: any) => new Date(`${b.tanggal}T${b.jam}`).getTime() - new Date(`${a.tanggal}T${a.jam}`).getTime());

        if (selectedPeriode !== 'ALL') {
          filteredTrans = filteredTrans.filter((t: any) => (t.siswa?.periode || '2026') === selectedPeriode);
        }
        allWindowTransaksi = filteredTrans as TransaksiWithSiswa[];
      }

      // Selected dateRange transactions
      const rangeTransaksi = allWindowTransaksi.filter(t => {
        const tgl = String(t.tanggal || '').slice(0, 10);
        return tgl >= rangeStart && tgl <= rangeEnd;
      });
      setTransaksi(rangeTransaksi);

      // Calculate perfect classes today
      const allUniqueClasses = Array.from(new Set(activeSiswaList.map((s: any) => s.kelas))).sort() as string[];
      const lateSiswaIdsToday = new Set(todayLateIds);
      const perfectClassesToday = allUniqueClasses.filter(kelas => {
        const siswaInClass = activeSiswaList.filter((s: any) => s.kelas === kelas);
        return !siswaInClass.some((s: any) => lateSiswaIdsToday.has(s.id));
      });
      setPerfectClasses(perfectClassesToday);

      // Fetch holidays from kalender_belajar for effective school days calculation
      const holidaySet = new Set<string>();
      try {
        if (supabase) {
          const { data: calData } = await supabase
            .from('kalender_belajar')
            .select('tanggal, libur')
            .eq('libur', true)
            .gte('tanggal', fetchStart)
            .lte('tanggal', rangeEnd);
          if (calData) {
            calData.forEach((c: any) => {
              if (c.tanggal) holidaySet.add(String(c.tanggal).slice(0, 10));
            });
          }
        } else {
          const localCal = JSON.parse(localStorage.getItem('kalender_belajar') || '[]');
          localCal.forEach((c: any) => {
            const tgl = String(c.tanggal || '').slice(0, 10);
            if (c.libur && tgl >= fetchStart && tgl <= rangeEnd) {
              holidaySet.add(tgl);
            }
          });
        }
      } catch (calErr) {
        console.warn('Gagal memuat kalender_belajar, menggunakan pengecualian hari Minggu:', calErr);
      }

      // Group unique late students per day across fetchStart..rangeEnd (merged by canonical student identity)
      const lateStudentsByDate = new Map<string, Set<string>>();
      allWindowTransaksi.forEach(t => {
        const tgl = String(t.tanggal || '').slice(0, 10);
        if (!tgl || !t.siswa || !isValidDisplayName(t.siswa.nama)) return;
        if (!lateStudentsByDate.has(tgl)) {
          lateStudentsByDate.set(tgl, new Set<string>());
        }
        const nis = String((t.siswa as any).nis || '').trim();
        const studentKey = nis
          ? `NIS_${nis}`
          : `${String(t.siswa.nama).trim().toLowerCase()}__${String(t.siswa.kelas || '').trim().toUpperCase()}`;
        lateStudentsByDate.get(tgl)!.add(studentKey);
      });

      const wajibHadirPerHari = activeSiswaList.length;

      // Helper to compute effective school days with complete data (excluding Sunday, libur, and future days when range includes today)
      const getEffectiveDays = (startStr: string, endStr: string): string[] => {
        const cappedEnd = endStr > today && startStr <= today ? today : endStr;
        if (startStr > cappedEnd) return [];
        try {
          return eachDayOfInterval({ start: parseISO(startStr), end: parseISO(cappedEnd) })
            .filter(day => {
              const dStr = format(day, 'yyyy-MM-dd');
              return day.getDay() !== 0 && !holidaySet.has(dStr);
            })
            .map(day => format(day, 'yyyy-MM-dd'));
        } catch {
          return [];
        }
      };

      const computeRangeStats = (effectiveDays: string[]) => {
        if (effectiveDays.length === 0 || wajibHadirPerHari === 0) {
          return {
            hariEfektif: effectiveDays.length,
            totalPersentaseTerlambat: 0,
            rataRataKeterlambatan: 0,
            rataRataKetepatanWaktu: 0,
            rataRataTerlambatSiswa: 0,
            rataRataTepatWaktuSiswa: wajibHadirPerHari
          };
        }
        let sumDailyLatePct = 0;
        let sumDailyLateCount = 0;
        effectiveDays.forEach(dStr => {
          const lateCount = lateStudentsByDate.get(dStr)?.size || 0;
          const dailyLatePct = Math.min(100, (lateCount / wajibHadirPerHari) * 100);
          sumDailyLatePct += dailyLatePct;
          sumDailyLateCount += lateCount;
        });
        const avgLatePct = sumDailyLatePct / effectiveDays.length;
        const avgOnTimePct = Math.max(0, 100 - avgLatePct);
        const avgLateCount = sumDailyLateCount / effectiveDays.length;
        const avgOnTimeCount = Math.max(0, Math.round(wajibHadirPerHari - avgLateCount));
        return {
          hariEfektif: effectiveDays.length,
          totalPersentaseTerlambat: sumDailyLatePct,
          rataRataKeterlambatan: avgLatePct,
          rataRataKetepatanWaktu: avgOnTimePct,
          rataRataTerlambatSiswa: Math.round(avgLateCount),
          rataRataTepatWaktuSiswa: avgOnTimeCount
        };
      };

      // A & B: Daily metrics for reference day (rangeEnd)
      const refDayDate = parseISO(rangeEnd);
      const isTanggalHarianEfektif = refDayDate.getDay() !== 0 && !holidaySet.has(rangeEnd);
      const terlambatHarianCount = lateStudentsByDate.get(rangeEnd)?.size || 0;
      const tepatWaktuHarianCount = Math.max(0, wajibHadirPerHari - terlambatHarianCount);
      const persentaseTerlambatHarian =
        wajibHadirPerHari > 0 ? Math.min(100, (terlambatHarianCount / wajibHadirPerHari) * 100) : 0;
      const persentaseTepatWaktuHarian =
        wajibHadirPerHari > 0 ? Math.max(0, (tepatWaktuHarianCount / wajibHadirPerHari) * 100) : 0;

      // Selected dateRange metrics
      const isSingleDay = rangeStart === rangeEnd;
      const effectiveDaysPeriode = getEffectiveDays(rangeStart, rangeEnd);
      const periodeStats = computeRangeStats(effectiveDaysPeriode);

      // C & D: Rolling 30-day metrics ending on rangeEnd
      const effectiveDays30 = getEffectiveDays(thirtyDayStart, rangeEnd);
      const rolling30Stats = computeRangeStats(effectiveDays30);

      setFormulaMetrics({
        isSingleDay,
        hariEfektifPeriode: periodeStats.hariEfektif,
        totalPersentaseTerlambatPeriode: periodeStats.totalPersentaseTerlambat,
        rataRataKeterlambatanPeriode: periodeStats.rataRataKeterlambatan,
        rataRataKetepatanWaktuPeriode: periodeStats.rataRataKetepatanWaktu,
        rataRataSiswaTerlambatPerHari: periodeStats.rataRataTerlambatSiswa,
        rataRataSiswaTepatWaktuPerHari: periodeStats.rataRataTepatWaktuSiswa,
        tanggalHarian: rangeEnd,
        isTanggalHarianEfektif,
        terlambatHarianCount,
        tepatWaktuHarianCount,
        persentaseTerlambatHarian,
        persentaseTepatWaktuHarian,
        hariEfektif30Hari: rolling30Stats.hariEfektif,
        totalPersentaseTerlambat30Hari: rolling30Stats.totalPersentaseTerlambat,
        rataRataKeterlambatan30Hari: rolling30Stats.rataRataKeterlambatan,
        rataRataKetepatanWaktu30Hari: rolling30Stats.rataRataKetepatanWaktu
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate chart data (last 7 days)
  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const d = subDays(new Date(), 6 - i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const count = transaksi.filter(t => t.tanggal === dateStr).length;
    return {
      name: format(d, 'dd/MM'),
      Terlambat: count
    };
  });

  // Calculate frequent latecomers (grouped by canonical student identity & excluding Unknown)
  const frequentMap = new Map<string, { id: string; nama: string; kelas: string; count: number }>();
  transaksi.forEach((t) => {
    if (!t.siswa || !isValidDisplayName(t.siswa.nama)) return;
    const nis = String((t.siswa as any).nis || '').trim();
    const key = nis
      ? `NIS_${nis}`
      : `${String(t.siswa.nama).trim().toLowerCase()}__${String(t.siswa.kelas || '').trim().toUpperCase()}`;
    const existing = frequentMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      frequentMap.set(key, {
        id: key,
        nama: String(t.siswa.nama).trim(),
        kelas: String(t.siswa.kelas || '-').trim(),
        count: 1
      });
    }
  });

  const frequentLatecomers = Array.from(frequentMap.values())
    .filter((s) => s.count > 2)
    .sort((a, b) => b.count - a.count);

  const uniqueTerlambatCount = frequentMap.size;
  const tepatWaktuCount = formulaMetrics.isSingleDay
    ? formulaMetrics.tepatWaktuHarianCount
    : formulaMetrics.rataRataSiswaTepatWaktuPerHari;
  const persentaseTerlambat = formulaMetrics.isSingleDay
    ? formulaMetrics.persentaseTerlambatHarian
    : formulaMetrics.rataRataKeterlambatanPeriode;
  const persentaseKeberhasilan = formulaMetrics.isSingleDay
    ? formulaMetrics.persentaseTepatWaktuHarian
    : formulaMetrics.rataRataKetepatanWaktuPeriode;

  useEffect(() => {
    if (loading) return;
    publishModuleMetric({
      id: 'sitelat',
      periode: selectedPeriode,
      percentage: persentaseKeberhasilan,
      hasData: totalSiswa > 0 && formulaMetrics.hariEfektifPeriode > 0,
      dateStart: dateRange.start,
      dateEnd: dateRange.end
    });
  }, [
    loading,
    selectedPeriode,
    persentaseKeberhasilan,
    totalSiswa,
    formulaMetrics.hariEfektifPeriode,
    dateRange.start,
    dateRange.end
  ]);
  const kategoriKeberhasilan =
    totalSiswa === 0
      ? { label: 'Belum Ada Data', textClass: 'text-slate-400', barClass: 'bg-slate-300' }
      : formulaMetrics.hariEfektifPeriode === 0
        ? { label: 'Hari Libur', textClass: 'text-slate-500', barClass: 'bg-slate-300' }
        : persentaseKeberhasilan >= 95
          ? { label: 'Sangat Berhasil', textClass: 'text-emerald-600', barClass: 'bg-emerald-500' }
          : persentaseKeberhasilan >= 85
            ? { label: 'Berhasil', textClass: 'text-teal-600', barClass: 'bg-teal-500' }
            : persentaseKeberhasilan >= 70
              ? { label: 'Cukup', textClass: 'text-amber-600', barClass: 'bg-amber-500' }
              : { label: 'Perlu Pembinaan', textClass: 'text-rose-600', barClass: 'bg-rose-500' };

  // Calculate late students per class for the bar chart
  const classLateCounts = transaksi.reduce((acc, t) => {
    if (t.siswa) {
      acc[t.siswa.kelas] = (acc[t.siswa.kelas] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const barChartData = Object.entries(classLateCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const softColors = [
    '#FFADAD', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF', 
    '#A0C4FF', '#BDB2FF', '#FFC6FF', '#FFFFFC', '#FFD1DC',
    '#E2F0CB', '#B5EAD7', '#C7CEEA'
  ];

  const toggleItem = (id: string) => {
    setExpandedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const allKelas = Array.from(new Set(transaksi.map(t => t.siswa?.kelas || '-'))).sort();

  const filteredTransaksi = selectedKelas === 'All' 
    ? transaksi 
    : transaksi.filter(t => t.siswa?.kelas === selectedKelas);

  // Hierarchical grouping: Kelas -> Siswa -> Alasan -> Tanggal -> Jam
  const hierarchicalData = filteredTransaksi.reduce((acc, t) => {
    const kelas = t.siswa?.kelas || 'Tanpa Kelas';
    const siswaNama = t.siswa?.nama || 'Unknown';
    const alasan = t.alasan || 'Tanpa Alasan';
    const tanggal = t.tanggal;
    const jam = t.jam;

    if (!acc[kelas]) acc[kelas] = { count: 0, children: {} };
    acc[kelas].count++;
    
    if (!acc[kelas].children[siswaNama]) acc[kelas].children[siswaNama] = { count: 0, children: {} };
    acc[kelas].children[siswaNama].count++;

    if (!acc[kelas].children[siswaNama].children[alasan]) acc[kelas].children[siswaNama].children[alasan] = { count: 0, children: {} };
    acc[kelas].children[siswaNama].children[alasan].count++;

    if (!acc[kelas].children[siswaNama].children[alasan].children[tanggal]) acc[kelas].children[siswaNama].children[alasan].children[tanggal] = { count: 0, children: [] };
    acc[kelas].children[siswaNama].children[alasan].children[tanggal].count++;
    acc[kelas].children[siswaNama].children[alasan].children[tanggal].children.push(jam);

    return acc;
  }, {} as any);

  const sortedHierarchicalKelas = Object.keys(hierarchicalData).sort();

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Ringkasan Siswa Terlambat</h2>
          <p className="text-slate-500 text-sm">Pantau kehadiran siswa secara real-time</p>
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
                className="w-full font-black text-xs sm:text-sm bg-blue-50 text-blue-800 border-2 border-blue-200 py-2 px-3 pr-8 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer appearance-none shadow-sm"
              >
                {availablePeriodes.map(p => (
                  <option key={p} value={p}>Periode {p}</option>
                ))}
                <option value="ALL">Semua Periode</option>
              </select>
              <ChevronDown size={16} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-blue-600 pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-white px-2 py-1.5 rounded-xl border border-slate-200 shadow-sm">
            <input 
              type="date" 
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="px-1 outline-none text-xs font-semibold text-slate-700 bg-transparent"
            />
            <span className="text-slate-400 text-xs">-</span>
            <input 
              type="date" 
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="px-1 outline-none text-xs font-semibold text-slate-700 bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Siswa */}
        <div className="bg-violet-50/50 border border-violet-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-violet-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-violet-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Users size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Siswa</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{totalSiswa}</p>
              <p className="text-[10px] font-bold text-violet-500 mt-0.5">Wajib hadir / hari</p>
            </div>
          </div>
        </div>

        {/* Terlambat */}
        <div className="bg-rose-50/50 border border-rose-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-rose-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-rose-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <UserX size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Terlambat</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">
                {formulaMetrics.isSingleDay ? formulaMetrics.terlambatHarianCount : uniqueTerlambatCount}
              </p>
              <p className="text-[10px] font-bold text-rose-500 mt-0.5">
                {formulaMetrics.hariEfektifPeriode > 0
                  ? `${persentaseTerlambat.toFixed(2)}% ${formulaMetrics.isSingleDay ? 'harian' : 'rata-rata/hari'}`
                  : 'Hari libur'}
              </p>
            </div>
          </div>
        </div>

        {/* Tepat Waktu */}
        <div className="bg-emerald-50/50 border border-emerald-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <Clock size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {formulaMetrics.isSingleDay ? 'Tepat Waktu' : 'Rata-Rata Tepat'}
              </p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{tepatWaktuCount}</p>
              <p className="text-[10px] font-bold text-emerald-600 mt-0.5">
                {formulaMetrics.hariEfektifPeriode > 0
                  ? `${persentaseKeberhasilan.toFixed(2)}% ${formulaMetrics.isSingleDay ? 'harian' : 'rata-rata/hari'}`
                  : '0 hari efektif'}
              </p>
            </div>
          </div>
        </div>

        {/* Persentase Keberhasilan */}
        <div className="bg-teal-50/60 border border-teal-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-teal-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-teal-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <TrendingUp size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ketepatan Waktu</p>
              <div className="flex items-baseline gap-1.5">
                <p className="text-2xl xl:text-3xl font-black text-slate-800">
                  {formulaMetrics.hariEfektifPeriode > 0 ? `${persentaseKeberhasilan.toFixed(2)}%` : '-'}
                </p>
              </div>
              <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${kategoriKeberhasilan.barClass}`}
                  style={{ width: `${Math.min(100, Math.max(0, persentaseKeberhasilan))}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-1 mt-1">
                <p className={`text-[10px] font-extrabold uppercase ${kategoriKeberhasilan.textClass}`}>
                  {kategoriKeberhasilan.label}
                </p>
                {formulaMetrics.hariEfektifPeriode > 0 && (
                  <p className="text-[10px] font-bold text-rose-600">
                    Telat {persentaseTerlambat.toFixed(2)}%
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Panggilan Ortu */}
        <div className="bg-amber-50/50 border border-amber-100 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all sm:col-span-2 lg:col-span-1">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-amber-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-11 h-11 bg-white rounded-2xl flex items-center justify-center text-amber-600 shadow-sm shrink-0 group-hover:scale-110 transition-transform">
              <PhoneCall size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Panggilan Ortu</p>
              <p className="text-2xl xl:text-3xl font-black text-slate-800">{frequentLatecomers.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Rumus Perhitungan Si-Telat (A, B, C, D) */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600 shrink-0">
              <Calculator size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-800">
                Rumus Perhitungan Si-Telat
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Acuan harian ({formulaMetrics.tanggalHarian}) &amp; rata-rata 30 hari efektif ({formulaMetrics.hariEfektif30Hari} hari efektif)
              </p>
            </div>
          </div>
          {!formulaMetrics.isSingleDay && formulaMetrics.hariEfektifPeriode > 0 && (
            <div className="text-[11px] font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
              Rentang terpilih ({formulaMetrics.hariEfektifPeriode} hari efektif): Telat{' '}
              <span className="text-rose-600">{formulaMetrics.rataRataKeterlambatanPeriode.toFixed(2)}%</span> · Tepat Waktu{' '}
              <span className="text-teal-700">{formulaMetrics.rataRataKetepatanWaktuPeriode.toFixed(2)}%</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* A. Persentase siswa terlambat harian */}
          <div className="rounded-2xl border border-rose-100 bg-rose-50/40 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-black text-slate-800">A. Persentase siswa terlambat harian</p>
              <span className="text-base font-black text-rose-600 shrink-0">
                {formulaMetrics.isTanggalHarianEfektif ? `${formulaMetrics.persentaseTerlambatHarian.toFixed(2)}%` : '-'}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 bg-white border border-rose-100 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-semibold text-slate-700">
              <span className="inline-flex flex-col items-center leading-tight">
                <span className="border-b border-slate-700 pb-0.5 px-1 text-center">
                  Jumlah siswa terlambat per hari
                </span>
                <span className="pt-0.5 px-1 text-center">
                  Jumlah siswa wajib hadir per hari
                </span>
              </span>
              <span className="font-bold">× 100%</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              {formulaMetrics.isTanggalHarianEfektif
                ? `(${formulaMetrics.terlambatHarianCount} ÷ ${totalSiswa}) × 100% = ${formulaMetrics.persentaseTerlambatHarian.toFixed(2)}%`
                : `Tanggal ${formulaMetrics.tanggalHarian} merupakan hari libur / non-efektif`}
            </p>
          </div>

          {/* B. Persentase siswa tepat waktu harian */}
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-black text-slate-800">B. Persentase siswa tepat waktu harian</p>
              <span className="text-base font-black text-emerald-600 shrink-0">
                {formulaMetrics.isTanggalHarianEfektif ? `${formulaMetrics.persentaseTepatWaktuHarian.toFixed(2)}%` : '-'}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 bg-white border border-emerald-100 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-semibold text-slate-700">
              <span className="inline-flex flex-col items-center leading-tight">
                <span className="border-b border-slate-700 pb-0.5 px-1 text-center">
                  Jumlah siswa tepat waktu per hari
                </span>
                <span className="pt-0.5 px-1 text-center">
                  Jumlah siswa wajib hadir per hari
                </span>
              </span>
              <span className="font-bold">× 100%</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              {formulaMetrics.isTanggalHarianEfektif
                ? `(${formulaMetrics.tepatWaktuHarianCount} ÷ ${totalSiswa}) × 100% = ${formulaMetrics.persentaseTepatWaktuHarian.toFixed(2)}%`
                : `Tanggal ${formulaMetrics.tanggalHarian} merupakan hari libur / non-efektif`}
            </p>
          </div>

          {/* C. Rata-rata keterlambatan selama 30 hari */}
          <div className="rounded-2xl border border-amber-100 bg-amber-50/40 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-black text-slate-800">C. Rata-rata keterlambatan selama 30 hari</p>
              <span className="text-base font-black text-amber-700 shrink-0">
                {formulaMetrics.hariEfektif30Hari > 0 ? `${formulaMetrics.rataRataKeterlambatan30Hari.toFixed(2)}%` : '-'}
              </span>
            </div>
            <div className="flex items-center justify-center bg-white border border-amber-100 rounded-xl px-3 py-2 text-[11px] sm:text-xs font-semibold text-slate-700">
              <span className="inline-flex flex-col items-center leading-tight">
                <span className="border-b border-slate-700 pb-0.5 px-1 text-center">
                  Total persentase terlambat harian
                </span>
                <span className="pt-0.5 px-1 text-center">
                  Jumlah hari efektif dengan data lengkap
                </span>
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              {formulaMetrics.hariEfektif30Hari > 0
                ? `${formulaMetrics.totalPersentaseTerlambat30Hari.toFixed(2)}% ÷ ${formulaMetrics.hariEfektif30Hari} hari efektif = ${formulaMetrics.rataRataKeterlambatan30Hari.toFixed(2)}%`
                : 'Belum ada hari efektif pada rentang 30 hari terakhir'}
            </p>
          </div>

          {/* D. Rata-rata ketepatan waktu */}
          <div className="rounded-2xl border border-teal-100 bg-teal-50/40 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-black text-slate-800">D. Rata-rata ketepatan waktu</p>
              <span className="text-base font-black text-teal-700 shrink-0">
                {formulaMetrics.hariEfektif30Hari > 0 ? `${formulaMetrics.rataRataKetepatanWaktu30Hari.toFixed(2)}%` : '-'}
              </span>
            </div>
            <div className="flex items-center justify-center bg-white border border-teal-100 rounded-xl px-3 py-3 text-xs sm:text-sm font-bold text-slate-700">
              100% − Rata-rata keterlambatan
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              {formulaMetrics.hariEfektif30Hari > 0
                ? `100% − ${formulaMetrics.rataRataKeterlambatan30Hari.toFixed(2)}% = ${formulaMetrics.rataRataKetepatanWaktu30Hari.toFixed(2)}%`
                : 'Belum ada hari efektif pada rentang 30 hari terakhir'}
            </p>
          </div>
        </div>
      </div>

      {/* Classes with 100% On-time Attendance */}
      {perfectClasses.length > 0 && (
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-6 rounded-3xl shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-500 text-white">
            <Trophy size={120} />
          </div>
          <div className="relative flex flex-col md:flex-row md:items-center gap-6">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white border border-white/30 shadow-xl">
              <Star size={32} className="animate-pulse" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                Zona Hijau: Kelas Paling Disiplin Hari Ini
                <span>🎉</span>
              </h3>
              <p className="text-emerald-50 text-sm font-medium mt-1">
                Apresiasi untuk kelas dengan tingkat kehadiran tepat waktu 100% (0 Siswa Terlambat).
              </p>
              <div className="flex flex-wrap gap-2 mt-4">
                {perfectClasses.map((kelas) => (
                  <div 
                    key={kelas} 
                    className="px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl text-white text-sm font-black flex items-center gap-2 hover:bg-white/20 transition-colors cursor-default"
                  >
                    <Trophy size={14} className="text-yellow-300" />
                    {kelas}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bar Chart: Terlambat Per Kelas */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
            <BarChartIcon size={24} />
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800">Rekap Terlambat Per Kelas</h3>
            <p className="text-sm font-medium text-slate-500">Jumlah siswa terlambat berdasarkan kelas pada periode terpilih.</p>
          </div>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barChartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#64748b', fontSize: 12, fontWeight: 600 }}
              />
              <Tooltip 
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ 
                  borderRadius: '16px', 
                  border: 'none', 
                  boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  padding: '12px'
                }}
              />
              <Bar 
                dataKey="count" 
                radius={[6, 6, 0, 0]} 
                barSize={30}
              >
                {barChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={softColors[index % softColors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pivot Table: Siswa Terlambat Per Kelas (Hierarchical) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
              <FileText size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800">Pivot Terlambat Per Kelas</h3>
              <p className="text-sm font-medium text-slate-500">Detail hirarkis siswa terlambat.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-[10px] font-black text-slate-400 uppercase">Pilih Kelas:</span>
              <select 
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="All">Semua Kelas</option>
                {allKelas.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <button 
              onClick={() => {
                const allIds: string[] = [];
                Object.keys(hierarchicalData).forEach(k => {
                  allIds.push(k);
                  Object.keys(hierarchicalData[k].children).forEach(s => {
                    allIds.push(`${k}-${s}`);
                    Object.keys(hierarchicalData[k].children[s].children).forEach(a => {
                      allIds.push(`${k}-${s}-${a}`);
                      Object.keys(hierarchicalData[k].children[s].children[a].children).forEach(d => {
                        allIds.push(`${k}-${s}-${a}-${d}`);
                      });
                    });
                  });
                });
                setExpandedItems(allIds);
              }}
              className="px-4 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
            >
              Expand All
            </button>
            <button 
              onClick={() => setExpandedItems([])}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
            >
              Collapse All
            </button>
          </div>
        </div>
        <div className="p-4 bg-slate-50/30">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="bg-cyan-600 px-4 py-2 flex items-center justify-between text-white font-bold text-sm">
              <span>Siswa Terlambat</span>
              <span>Jumlah</span>
            </div>
            <div className="p-2 space-y-1 max-h-[350px] overflow-y-auto custom-scrollbar">
              {sortedHierarchicalKelas.length === 0 ? (
                <div className="p-10 text-center text-slate-400 font-medium italic">
                  Tidak ada data untuk ditampilkan.
                </div>
              ) : (
                sortedHierarchicalKelas.map((kelas, idx) => {
                  const kData = hierarchicalData[kelas];
                  const isKExpanded = expandedItems.includes(kelas);
                  const rowColors = ['bg-blue-50/50', 'bg-emerald-50/50', 'bg-violet-50/50'];
                  const hoverColors = ['hover:bg-blue-100/50', 'hover:bg-emerald-100/50', 'hover:bg-violet-100/50'];
                  const colorIdx = idx % rowColors.length;
                  
                  return (
                    <div key={kelas} className="space-y-1">
                      {/* Level 1: Kelas */}
                      <div 
                        className={`flex items-center justify-between p-2 ${rowColors[colorIdx]} ${hoverColors[colorIdx]} rounded-lg cursor-pointer transition-colors group`}
                        onClick={() => toggleItem(kelas)}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border border-slate-300 rounded flex items-center justify-center bg-white text-slate-500">
                            {isKExpanded ? <span className="leading-none">-</span> : <span className="leading-none">+</span>}
                          </div>
                          <span className="font-black text-slate-800 text-sm">{kelas}</span>
                        </div>
                        <span className="font-black text-slate-800 text-sm">{kData.count}</span>
                      </div>

                      {isKExpanded && (
                        <div className="pl-6 space-y-1">
                          {Object.keys(kData.children).sort().map((siswa) => {
                            const sData = kData.children[siswa];
                            const sId = `${kelas}-${siswa}`;
                            const isSExpanded = expandedItems.includes(sId);

                            return (
                              <div key={siswa} className="space-y-1">
                                {/* Level 2: Siswa */}
                                <div 
                                  className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                                  onClick={() => toggleItem(sId)}
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="w-4 h-4 border border-slate-300 rounded flex items-center justify-center bg-white text-slate-500">
                                      {isSExpanded ? <span className="leading-none">-</span> : <span className="leading-none">+</span>}
                                    </div>
                                    <span className="font-bold text-slate-700 text-sm uppercase">{siswa}</span>
                                  </div>
                                  <span className="font-bold text-slate-700 text-sm">{sData.count}</span>
                                </div>

                                {isSExpanded && (
                                  <div className="pl-6 space-y-1">
                                    {Object.keys(sData.children).sort().map((alasan) => {
                                      const aData = sData.children[alasan];
                                      const aId = `${sId}-${alasan}`;
                                      const isAExpanded = expandedItems.includes(aId);

                                      return (
                                        <div key={alasan} className="space-y-1">
                                          {/* Level 3: Alasan */}
                                          <div 
                                            className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                                            onClick={() => toggleItem(aId)}
                                          >
                                            <div className="flex items-center gap-2">
                                              <div className="w-4 h-4 border border-slate-300 rounded flex items-center justify-center bg-white text-slate-500">
                                                {isAExpanded ? <span className="leading-none">-</span> : <span className="leading-none">+</span>}
                                              </div>
                                              <span className="font-medium text-slate-600 text-sm">{alasan}</span>
                                            </div>
                                            <span className="font-medium text-slate-600 text-sm">{aData.count}</span>
                                          </div>

                                          {isAExpanded && (
                                            <div className="pl-6 space-y-1">
                                              {Object.keys(aData.children).sort().map((tanggal) => {
                                                const dData = aData.children[tanggal];
                                                const dId = `${aId}-${tanggal}`;
                                                const isDExpanded = expandedItems.includes(dId);

                                                return (
                                                  <div key={tanggal} className="space-y-1">
                                                    {/* Level 4: Tanggal */}
                                                    <div 
                                                      className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                                                      onClick={() => toggleItem(dId)}
                                                    >
                                                      <div className="flex items-center gap-2">
                                                        <div className="w-4 h-4 border border-slate-300 rounded flex items-center justify-center bg-white text-slate-500">
                                                          {isDExpanded ? <span className="leading-none">-</span> : <span className="leading-none">+</span>}
                                                        </div>
                                                        <span className="font-bold text-slate-500 text-xs font-mono">{tanggal}</span>
                                                      </div>
                                                      <span className="font-bold text-slate-500 text-xs">{dData.count}</span>
                                                    </div>

                                                    {isDExpanded && (
                                                      <div className="pl-10 space-y-1">
                                                        {dData.children.map((jam: string, jIdx: number) => (
                                                          <div key={jIdx} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg transition-colors">
                                                            <span className="text-slate-400 text-xs font-mono">{jam}</span>
                                                            <span className="text-slate-400 text-xs">1</span>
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
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-50 rounded-2xl flex items-center justify-center text-orange-600">
              <PhoneCall size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800">Panggilan Orang Tua</h3>
              <p className="text-sm font-medium text-slate-500">Siswa dengan keterlambatan lebih dari 2 kali.</p>
            </div>
          </div>
        </div>
        <div className="p-6">
          <div className="overflow-hidden rounded-2xl border border-slate-100">
            <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 z-10">
                  <tr>
                    <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">Nama Siswa</th>
                    <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">Kelas</th>
                    <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest text-center">Total Terlambat</th>
                    <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {frequentLatecomers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-medium italic">
                        Tidak ada siswa yang memenuhi kriteria panggilan orang tua.
                      </td>
                    </tr>
                  ) : (
                    frequentLatecomers.map((s, idx) => {
                      const rowColors = [
                        'bg-rose-50/30', 'bg-emerald-50/30', 'bg-blue-50/30', 
                        'bg-amber-50/30', 'bg-violet-50/30', 'bg-indigo-50/30'
                      ];
                      const textColors = [
                        'text-rose-600', 'text-emerald-600', 'text-blue-600', 
                        'text-amber-600', 'text-violet-600', 'text-indigo-600'
                      ];
                      const colorIdx = idx % rowColors.length;
                      
                      return (
                        <tr key={s.id} className={`${rowColors[colorIdx]} hover:bg-white transition-colors`}>
                          <td className="px-6 py-4">
                            <p className={`font-bold ${textColors[colorIdx]} uppercase`}>{s.nama}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-3 py-1 ${rowColors[colorIdx].replace('/30', '')} ${textColors[colorIdx]} text-[10px] font-black rounded-full uppercase`}>
                              {s.kelas}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`text-lg font-black ${textColors[colorIdx]}`}>{s.count}x</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span className={`px-3 py-1 ${rowColors[colorIdx].replace('/30', '')} ${textColors[colorIdx]} text-[10px] font-black rounded-full uppercase tracking-wider`}>
                              Butuh Panggilan
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
              <Clock size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800">Laporan Mingguan Terlambat</h3>
              <p className="text-sm font-medium text-slate-500">Rekap siswa terlambat minggu ini (Kelas 7, 8, 9).</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <input 
                type="date" 
                value={dateRange.start}
                onChange={(e) => setDateRange({ start: e.target.value, end: e.target.value })}
                className="pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:ring-2 focus:ring-blue-500/20 outline-none bg-slate-50/50"
              />
            </div>
            <button className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
              <Download size={18} />
              <span>Download Excel</span>
            </button>
          </div>
        </div>

        <div className="p-6 flex flex-col gap-6 bg-slate-50/30">
          {[7, 8, 9].map((grade, gIdx) => {
            const gradeData = transaksi.filter(t => t.siswa?.kelas.startsWith(grade.toString()));
            const gradeColors = ['bg-blue-50', 'bg-emerald-50', 'bg-violet-50'];
            const gradeTextColors = ['text-blue-600', 'text-emerald-600', 'text-violet-600'];
            const gradeBorderColors = ['border-blue-100', 'border-emerald-100', 'border-violet-100'];

            return (
              <div key={grade} className={`bg-white rounded-2xl border ${gradeBorderColors[gIdx % 3]} shadow-sm flex flex-col overflow-hidden`}>
                <div className={`p-4 ${gradeColors[gIdx % 3]}/50 border-b ${gradeBorderColors[gIdx % 3]} flex items-center justify-between`}>
                  <h4 className={`font-black ${gradeTextColors[gIdx % 3]} uppercase tracking-tight`}>Kelas {grade}</h4>
                  <span className={`px-3 py-1 ${gradeColors[gIdx % 3]} ${gradeTextColors[gIdx % 3]} text-[10px] font-black rounded-full uppercase tracking-wider`}>
                    {gradeData.length} Terlambat
                  </span>
                </div>
                <div className="max-h-[280px] overflow-y-auto custom-scrollbar">
                  {gradeData.length === 0 ? (
                    <div className="p-10 text-center text-slate-400 text-xs font-medium italic">
                      Tidak ada data keterlambatan untuk kelas {grade}
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-white z-10 border-b border-slate-50">
                        <tr>
                          <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-24">Jam</th>
                          <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest w-24">Kelas</th>
                          <th className="px-6 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Nama Siswa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {gradeData.map((t, tIdx) => {
                          const rowColors = [
                            'bg-rose-50/20', 'bg-emerald-50/20', 'bg-blue-50/20', 
                            'bg-amber-50/20', 'bg-violet-50/20', 'bg-indigo-50/20',
                            'bg-cyan-50/20', 'bg-orange-50/20'
                          ];
                          const rowTextColors = [
                            'text-rose-600', 'text-emerald-600', 'text-blue-600', 
                            'text-amber-600', 'text-violet-600', 'text-indigo-600',
                            'text-cyan-600', 'text-orange-600'
                          ];
                          const cIdx = tIdx % rowColors.length;

                          return (
                            <tr key={t.id} className={`${rowColors[cIdx]} hover:bg-white transition-colors group`}>
                              <td className={`px-6 py-3 text-[10px] font-mono ${rowTextColors[cIdx]} font-bold`}>{t.jam}</td>
                              <td className="px-6 py-3">
                                <span className={`px-2 py-0.5 ${rowColors[cIdx].replace('/20', '')} ${rowTextColors[cIdx]} text-[10px] font-black rounded uppercase`}>
                                  {t.siswa?.kelas}
                                </span>
                              </td>
                              <td className="px-6 py-3">
                                <p className={`text-sm font-bold ${rowTextColors[cIdx]} transition-colors uppercase`}>
                                  {t.siswa?.nama}
                                </p>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
