import React, { useState, useEffect } from 'react';
import { Users, FileText, TrendingUp, AlertCircle, ChevronDown } from 'lucide-react';
import { supabase, fetchAllSiswa, isValidDisplayName } from '../../lib/supabase';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { TransaksiDispensasi, SiswaSeringDispensasi } from '../../types/dispensasi';
import { format, subDays } from 'date-fns';

const COLORS = ['#3b82f6', '#ec4899', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];

const DispDashboard: React.FC = () => {
  const [selectedPeriode, setSelectedPeriode] = useState<string>('2026');
  const [availablePeriodes, setAvailablePeriodes] = useState<string[]>(['2026', '2025']);
  const [dateRange, setDateRange] = useState({
    start: format(new Date(), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });
  const [stats, setStats] = useState({
    totalSiswa: 0,
    totalDispensasi: 0,
    persentase: 0
  });
  const [classData, setClassData] = useState<any[]>([]);
  const [typeData, setTypeData] = useState<any[]>([]);
  const [topStudents, setTopStudents] = useState<SiswaSeringDispensasi[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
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

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch available periodes
      if (supabase) {
        const { data: siswaPeriodeData } = await supabase.from('master_siswa').select('periode');
        if (siswaPeriodeData && siswaPeriodeData.length > 0) {
          const distinctPeriodes = Array.from(new Set(['2026', '2025', ...siswaPeriodeData.map(s => s.periode || '2026')]))
            .filter(Boolean)
            .sort((a, b) => b.localeCompare(a));
          setAvailablePeriodes(distinctPeriodes);
        }
      }

      // 1. Total Siswa for selectedPeriode using fetchAllSiswa
      const allValidSiswa = await fetchAllSiswa();
      const sDataForPeriode = selectedPeriode === 'ALL'
        ? allValidSiswa
        : allValidSiswa.filter(s => (s.periode || '2026').toString().trim() === selectedPeriode);
      const totalSiswa = sDataForPeriode.length;
      
      // 2. Total Dispensasi (Filtered by date)
      let dispData: any[] = [];
      if (supabase) {
        const { data: fetchedDisp, error: dispError } = await supabase
          .from('disp_transaksi')
          .select(`
            *,
            siswa:master_siswa(nama, kelas, periode),
            jenis:disp_master_jenis(nama_jenis)
          `)
          .gte('tanggal', dateRange.start)
          .lte('tanggal', dateRange.end);
        
        if (dispError) console.error('Error fetching disp_transaksi:', dispError);
        dispData = fetchedDisp || [];
      }

      let filteredDispData = dispData || [];
      if (selectedPeriode !== 'ALL') {
        filteredDispData = filteredDispData.filter(d => (d.siswa?.periode || '2026') === selectedPeriode);
      }

      const totalDisp = filteredDispData.length;
      const persentase = totalSiswa > 0 ? (totalDisp / totalSiswa) * 100 : 0;

      setStats({
        totalSiswa,
        totalDispensasi: totalDisp,
        persentase
      });

      // 3. Data per Kelas
      const classMap: any = {};
      filteredDispData.forEach(d => {
        const className = d.kelas || 'Unknown';
        classMap[className] = (classMap[className] || 0) + 1;
      });
      const classChartData = Object.keys(classMap).map(k => ({ name: k, total: classMap[k] })).sort((a,b) => a.name.localeCompare(b.name));
      setClassData(classChartData);

      // 4. Data per Jenis
      const typeMap: any = {};
      dispData?.forEach(d => {
        const typeName = d.jenis?.nama_jenis || 'Lain-lain';
        typeMap[typeName] = (typeMap[typeName] || 0) + 1;
      });
      const typeChartData = Object.keys(typeMap).map(k => ({ name: k, value: typeMap[k] }));
      setTypeData(typeChartData);

      // 5. Top Students
      const studentMap: any = {};
      dispData?.forEach(d => {
        if (!isValidDisplayName(d.siswa?.nama)) return;
        const sid = d.siswa_id;
        if (!studentMap[sid]) {
          studentMap[sid] = {
            siswa_id: sid,
            nama: String(d.siswa.nama).trim(),
            kelas: d.kelas,
            jumlah: 0,
            jenis: {}
          };
        }
        studentMap[sid].jumlah += 1;
        const tname = d.jenis?.nama_jenis || 'Lain-lain';
        studentMap[sid].jenis[tname] = (studentMap[sid].jenis[tname] || 0) + 1;
      });

      const topList = Object.values(studentMap).map((s: any) => {
        const jenisKeys = Object.keys(s.jenis);
        const bestType = jenisKeys.length > 0 
          ? jenisKeys.reduce((a, b) => s.jenis[a] > s.jenis[b] ? a : b)
          : 'Lain-lain';
        return {
          ...s,
          jenis_terbanyak: bestType
        };
      }).sort((a, b) => b.jumlah - a.jumlah).slice(0, 5) as SiswaSeringDispensasi[];

      setTopStudents(topList);

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Dashboard Overview</h2>
          <p className="text-slate-500 text-sm">Statistik dispensasi siswa periode terpilih</p>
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Siswa */}
        <div className="bg-blue-50/50 border border-blue-100 p-6 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-blue-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-blue-600 shadow-sm group-hover:scale-110 transition-transform">
              <Users size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Siswa</p>
              <p className="text-3xl font-black text-slate-800">{stats.totalSiswa}</p>
            </div>
          </div>
        </div>

        {/* Total Dispensasi */}
        <div className="bg-pink-50/50 border border-pink-100 p-6 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-pink-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-pink-600 shadow-sm group-hover:scale-110 transition-transform">
              <FileText size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Dispensasi</p>
              <p className="text-3xl font-black text-slate-800">{stats.totalDispensasi}</p>
            </div>
          </div>
        </div>

        {/* % Siswa Dispensasi */}
        <div className="bg-emerald-50/50 border border-emerald-100 p-6 rounded-3xl shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-100/50 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
          <div className="relative flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm group-hover:scale-110 transition-transform">
              <TrendingUp size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">% Siswa Dispensasi</p>
              <p className="text-3xl font-black text-slate-800">{stats.persentase.toFixed(2)}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Statistik Jenis Dispensasi</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {typeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2">
            {typeData.map((entry, index) => (
              <div key={index} className="flex items-center space-x-2 text-xs">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="text-slate-600 truncate">{entry.name}</span>
                <span className="font-bold text-slate-800 ml-auto">{((entry.value / stats.totalDispensasi) * 100).toFixed(0)}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Grafik Dispensasi per Kelas</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                  {classData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Students */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <h3 className="text-lg font-bold text-slate-800 mb-6">Siswa Sering Dispensasi</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-50">
                <th className="pb-4">Nama Siswa</th>
                <th className="pb-4">Kelas</th>
                <th className="pb-4">Jumlah Dispensasi</th>
                <th className="pb-4">Jenis Terbanyak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {topStudents.map((s, i) => (
                <tr key={i} className="group hover:bg-slate-50 transition-colors">
                  <td className="py-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">
                        {s.nama.charAt(0)}
                      </div>
                      <span className="text-sm font-medium text-slate-700">{s.nama}</span>
                    </div>
                  </td>
                  <td className="py-4">
                    <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded-md text-[10px] font-bold uppercase">{s.kelas}</span>
                  </td>
                  <td className="py-4">
                    <span className="px-3 py-1 bg-pink-50 text-pink-600 rounded-full text-[10px] font-bold">{s.jumlah} kali</span>
                  </td>
                  <td className="py-4">
                    <span className="text-xs text-slate-500">{s.jenis_terbanyak}</span>
                  </td>
                </tr>
              ))}
              {topStudents.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400 text-sm">Belum ada data rekap</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DispDashboard;
