/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import { 
  Plus, 
  Trash2, 
  ExternalLink, 
  Download, 
  Upload, 
  LayoutDashboard,
  GraduationCap,
  X,
  Globe,
  Shield,
  Book,
  Users,
  Activity,
  FileText,
  Calendar,
  MessageSquare,
  Briefcase,
  Zap,
  Search,
  ClipboardList,
  FileCheck,
  Award,
  ChevronLeft,
  ChevronRight,
  Menu,
  Settings,
  Sparkles,
  Clock,
  UserCheck,
  Trophy,
  HeartPulse,
  Library,
  ShieldCheck,
  LogOut,
  Phone,
  BookOpen,
  Youtube,
  Instagram,
  Database,
  BarChart3,
  Lock,
  MonitorPlay
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from './lib/supabase';
import { SupabaseConfigModal } from './components/common/SupabaseConfigModal';

// --- Types & Constants ---

interface AppLink {
  id: string;
  title: string;
  url: string;
  displayMode: 'iframe' | 'new_tab';
  color: string;
  icon: string;
}

const ICON_MAP: Record<string, React.ElementType> = {
  Globe, Shield, Book, Users, Activity, FileText, Calendar, 
  MessageSquare, Briefcase, Zap, Search, ClipboardList, 
  FileCheck, Award, LayoutDashboard, Sparkles, Youtube, Instagram, BarChart3, MonitorPlay
};

const COLORS = [
  "from-blue-600 to-blue-800",
  "from-slate-800 to-black",
  "from-slate-300 to-slate-100",
  "from-red-600 to-red-800",
  "from-pink-500 to-pink-700",
  "from-emerald-600 to-emerald-800",
  "from-amber-700 to-amber-900"
];

const EXTERNAL_APPS = [
  { id: "buku-manual-siap-spanju", title: "Buku Manual Panduan Penggunaan Aplikasi Siap Spanju", url: "https://heyzine.com/flip-book/2107951e5e.html", icon: "Book", color: "from-indigo-500 to-blue-600" },
  { id: "8-program-prioritas-spanju", title: "Arsip Digital 8 Program Prioritas Spanju", url: "https://7-kaih-nine.vercel.app/", icon: "LayoutDashboard", color: "from-blue-400 to-blue-600" }
];

const LOGO_URL = "https://iili.io/KDFk4fI.png";
const IMAGE_KILAS = "https://i.ibb.co/1J2CvZVh/kilas-siap-spanju.png";
const IMAGE_8_PROGRAM = "https://i.ibb.co/hJH9B3vQ/8-program-prioritas.png";
const IMAGE_SPIP_1 = "https://i.ibb.co/FbrL78ws/1.png";
const IMAGE_SPIP_2 = "https://i.ibb.co/Y4cpFsdC/2.png";
const IMAGE_SPIP_3 = "https://i.ibb.co/DDqRQwCr/3.png";
const IMAGE_KORELASI_SPIP = "https://i.ibb.co/nM7xrHj6/korelasi-8-program-dg-15-indikator-pip-anti-korupsi.png";
const IMAGE_KORELASI_SRA = "https://i.ibb.co/svM8w1FY/korelasi-integrasi-siap-spanju-dg-sekolah-ramah-anak.jpg";

const SiTelatApp = lazy(() => import('./components/sitelat/SiTelatApp'));
const IzinSiswaApp = lazy(() => import('./components/izinsiswa/IzinSiswaApp'));
const DispensasiApp = lazy(() => import('./components/dispensasi/DispensasiApp'));
const PrestasiApp = lazy(() => import('./components/siprestasi/PrestasiApp'));
const KeagamaanApp = lazy(() => import('./components/keagamaan/KeagamaanApp'));
const UksApp = lazy(() => import('./components/uks/UksApp'));
const PengaduanWaliApp = lazy(() => import('./components/pengaduan/PengaduanWaliApp'));
const SipenaApp = lazy(() => import('./components/sipena/SipenaApp'));
const SurveyApp = lazy(() => import('./components/survey/SurveyApp'));
const DisiplinSiswaApp = lazy(() => import('./components/disiplinsiswa/DisiplinSiswaApp'));
const BKPeduliSiswaApp = lazy(() => import('./components/bkpedulisiswa/BKPeduliSiswaApp'));
const JurnalPembelajaranApp = lazy(() => import('./components/jurnalpembelajaran/JurnalPembelajaranApp'));
const KelulusanApp = lazy(() => import('./components/kelulusan/KelulusanApp'));
const KelulusanAdmin = lazy(() => import('./components/kelulusan/KelulusanAdmin'));
const KelulusanSetup = lazy(() => import('./components/kelulusan/KelulusanSetup'));
const AlumniTracingApp = lazy(() => import('./components/alumni/AlumniTracingApp'));
const AlumniTracingAdmin = lazy(() => import('./components/alumni/AlumniTracingAdmin'));
import GlobalLogin from './components/GlobalLogin';
import InfografisLanding from './components/infografis/InfografisLanding';
const ManagementLogin = lazy(() => import('./components/ManagementLogin'));
const HotlineSection = lazy(() => import('./components/HotlineSection'));
const ManagementSiswaApp = lazy(() => import('./components/management/ManagementSiswaApp'));
const TutorialSection = lazy(() => import('./components/TutorialSection'));
const MediaEdukasiSection = lazy(() => import('./components/MediaEdukasiSection'));
import InstallPWA from './components/pwa/InstallPWA';
const SraPrimeAnalysis = lazy(() => import('./components/common/SraPrimeAnalysis'));

const ModuleLoaderFallback = () => (
  <div className="flex-1 h-full min-h-[320px] flex flex-col items-center justify-center p-8 text-center bg-white/80">
    <div className="w-11 h-11 border-4 border-pink-100 border-t-pink-500 rounded-full animate-spin mb-3" />
    <p className="text-sm font-black text-slate-700 tracking-tight">Memuat Layanan SIAP SPANJU...</p>
    <p className="text-[11px] text-slate-400 font-medium mt-1">Menyiapkan modul dan sinkronisasi data</p>
  </div>
);

// --- Components ---

export default function App() {
  const [isDashboard, setIsDashboard] = useState(false);
  const [userLinks, setUserLinks] = useState<AppLink[]>([]);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<'kilas' | 'program' | 'spip' | 'korelasi_program' | 'korelasi_sra' | 'analisis_keberhasilan' | 'menu_aplikasi' | 'app' | 'sitelat' | 'izinsiswa' | 'disiplinsiswa' | 'sabda_bk' | 'dispensasi' | 'prestasi' | 'keagamaan' | 'uks' | 'pengaduan' | 'sipena' | 'jurnal_pembelajaran' | 'survey' | 'hotline' | 'kelulusan' | 'setup_kelulusan' | 'tracing_alumni' | 'tutorial_aplikasi' | 'media_edukasi_digital' | 'management_siswa' | 'management_login' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showInfografisLanding, setShowInfografisLanding] = useState(true);
  const [showKelulusanPublic, setShowKelulusanPublic] = useState(false);
  const [showTracingPublic, setShowTracingPublic] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [lockedMenuNotice, setLockedMenuNotice] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  // Responsive handling & restore session
  useEffect(() => {
    const savedUser = localStorage.getItem('app_user');
    if (savedUser) {
      try {
        const userData = JSON.parse(savedUser);
        if (userData && typeof userData === 'object') {
          setUser(userData);
          setIsLoggedIn(true);
          setIsDashboard(true);
          setActiveSection('menu_aplikasi');
        }
      } catch (e) {
        console.error("Failed to parse saved user", e);
        localStorage.removeItem('app_user');
      }
    }

    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setIsSidebarOpen(true);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Data persistence with Supabase
  useEffect(() => {
    const fetchLinks = async () => {
      const defaultLinks: AppLink[] = [];

      const getFallbackLinks = () => {
        const saved = localStorage.getItem('dashboard_links');
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              return parsed.filter((l: any) => l.id !== '1' && !l.title?.toLowerCase().includes('survey') && !l.url?.includes('survey-kepuasan'));
            }
          } catch (e) {
            console.error("Failed to parse local links", e);
          }
        }
        return defaultLinks;
      };

      // Check if supabase is configured
      if (!supabase) {
        setUserLinks(getFallbackLinks());
        return;
      }

      try {
        const { data, error } = await supabase.from('app_links').select('*');
        if (error) {
          console.warn('Notice fetching app_links from Supabase (using local fallback):', error.message);
          setUserLinks(getFallbackLinks());
          return;
        }
        if (data && data.length > 0) {
          const filtered = data.filter((l: any) => l.id !== '1' && !l.title?.toLowerCase().includes('survey') && !l.url?.includes('survey-kepuasan'));
          setUserLinks(filtered);
        } else {
          setUserLinks(getFallbackLinks());
        }
      } catch (error: any) {
        console.warn('Notice fetching app_links from Supabase (using local fallback):', error?.message || error);
        setUserLinks(getFallbackLinks());
      }
    };
    fetchLinks();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('dashboard_links', JSON.stringify(userLinks));
    } catch (e) {
      console.warn('Gagal menyimpan cache dashboard_links:', e);
    }
  }, [userLinks]);

  // Loading simulation for iframe
  useEffect(() => {
    if (selectedLinkId) {
      setIsLoading(true);
      const timer = setTimeout(() => setIsLoading(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [selectedLinkId]);

  const handleAppSelect = (link: AppLink) => {
    setActiveSection('app');
    if (link.displayMode === 'new_tab') {
      window.open(link.url, '_blank');
    }
    setSelectedLinkId(link.id);
    if (isMobile) setIsSidebarOpen(false);
  };

  const selectedLink = userLinks.find(l => l.id === selectedLinkId);

  const fadeInVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" }
    })
  };

  const handleLogout = () => {
    localStorage.removeItem('app_user');
    setUser(null);
    setIsLoggedIn(false);
    setActiveSection(null);
  };

  const currentUserRole = (user?.role === 'view' || user?.role === 'entry') ? user.role : 'full';

  // Cek apakah user saat ini adalah akun Tamu / Wali Murid
  const isTamu = 
    (user?.username || '').toLowerCase().trim() === 'tamu' || 
    (user?.role || '').toLowerCase().trim() === 'tamu' || 
    user?.id === 'user_tamu_walimurid' ||
    (user?.nama_lengkap || '').toLowerCase().includes('wali murid') ||
    (user?.nama_lengkap || '').toLowerCase().includes('tamu');

  const sidebarItems = [
    { id: 'menu_aplikasi', title: 'MENU APLIKASI', subtitle: 'DAFTAR SEMUA APLIKASI', icon: LayoutDashboard, color: 'from-pink-500 to-rose-600', shadow: 'shadow-pink-200', prominent: true, extraLarge: true, roles: ['view', 'entry', 'full'] },
    { id: 'tutorial_aplikasi', title: 'TUTORIAL APLIKASI', subtitle: 'PANDUAN VIDEO INTERAKTIF', icon: Youtube, color: 'from-pink-500 to-rose-600', shadow: 'shadow-pink-200', prominent: true, extraLarge: true, roles: ['view', 'entry', 'full'] },
    { id: 'hotline', title: 'HOTLINE', subtitle: 'LAYANAN BANTUAN & PENGADUAN', icon: Phone, color: 'from-amber-400 to-orange-600', shadow: 'shadow-orange-200', prominent: true, extraLarge: true, roles: ['view', 'entry', 'full'] },
    { id: 'survey', title: 'SURVEY APLIKASI', subtitle: 'SURVEY KEPUASAN PENGGUNA', icon: ClipboardList, color: 'from-slate-800 to-black', shadow: 'shadow-slate-400', prominent: true, extraLarge: true, roles: ['view', 'entry', 'full'] },
    { id: 'management_login', title: 'MANAGEMENT LOGIN', subtitle: 'KELOLA AKSES USER', icon: ShieldCheck, color: 'from-emerald-500 to-emerald-600', shadow: 'shadow-emerald-200', adminOnly: true, roles: ['full'] },
    { id: 'management_siswa', title: 'MANAGEMENT SISWA', subtitle: 'DATABASE SISWA & PERIODE', icon: Users, color: 'from-blue-600 to-indigo-700', shadow: 'shadow-blue-300', roles: ['view', 'entry', 'full'] },
    { id: 'setup_kelulusan', title: 'SETUP KELULUSAN', subtitle: 'UPLOAD/CLEAR DATA', icon: Settings, color: 'from-indigo-500 to-indigo-600', shadow: 'shadow-indigo-200', adminOnly: true, roles: ['full'] },
    { id: 'sitelat', title: 'SI-TELAT', subtitle: 'SISTEM KETERLAMBATAN SISWA', icon: Clock, color: 'from-blue-500 to-blue-600', shadow: 'shadow-blue-200', roles: ['view', 'entry', 'full'] },
    { id: 'izinsiswa', title: 'IZIN SISWA', subtitle: 'SISTEM PERIZINAN SISWA', icon: UserCheck, color: 'from-emerald-500 to-emerald-600', shadow: 'shadow-emerald-200', roles: ['view', 'entry', 'full'] },
    { id: 'jurnal_pembelajaran', title: 'JURNAL PEMBELAJARAN', subtitle: 'AGENDA & EVALUASI GURU (BARU)', icon: BookOpen, color: 'from-amber-500 to-orange-600', shadow: 'shadow-amber-200', roles: ['view', 'entry', 'full'] },
    { id: 'sipena', title: 'SIPENA', subtitle: 'SISTEM INFORMASI PERPUSTAKAAN (BARU)', icon: Library, color: 'from-slate-800 to-black', shadow: 'shadow-slate-300', roles: ['view', 'entry', 'full'] },
    { id: 'pengaduan', title: 'PENGADUAN WALI MURID', subtitle: 'LAYANAN PENGADUAN (BARU)', icon: MessageSquare, color: 'from-pink-500 to-rose-600', shadow: 'shadow-pink-200', roles: ['view', 'entry', 'full'] },
    { id: 'dispensasi', title: 'SI-DISPENSASI', subtitle: 'DISPENSASI SISWA (BARU)', icon: FileCheck, color: 'from-indigo-500 to-indigo-600', shadow: 'shadow-indigo-200', roles: ['view', 'entry', 'full'] },
    { id: 'prestasi', title: 'SI-PRESTASI', subtitle: 'PRESTASI SISWA (BARU)', icon: Trophy, color: 'from-purple-500 to-purple-600', shadow: 'shadow-purple-200', roles: ['view', 'entry', 'full'] },
    { id: 'keagamaan', title: 'KEAGAMAAN', subtitle: 'KEGIATAN KEAGAMAAN (BARU)', icon: Book, color: 'from-teal-500 to-teal-600', shadow: 'shadow-teal-200', roles: ['view', 'entry', 'full'] },
    { id: 'uks', title: 'UKS SMPN7', subtitle: 'UNIT KESEHATAN SEKOLAH (BARU)', icon: HeartPulse, color: 'from-rose-500 to-rose-600', shadow: 'shadow-rose-200', roles: ['view', 'entry', 'full'] },
    { id: 'kelulusan', title: 'CEK KELULUSAN', subtitle: 'KELULUSAN KELAS 9', icon: GraduationCap, color: 'from-blue-600 to-indigo-700', shadow: 'shadow-blue-300', roles: ['view', 'entry', 'full'] },
    { id: 'tracing_alumni', title: 'TRACING ALUMNI', subtitle: 'PENELUSURAN ALUMNI', icon: Users, color: 'from-indigo-600 to-purple-600', shadow: 'shadow-indigo-300', roles: ['view', 'entry', 'full'] },
    { id: 'sabda_bk', title: 'BK PEDULI SISWA', subtitle: 'ADMINISTRASI BK DIGITAL (BARU)', icon: BarChart3, color: 'from-purple-600 to-indigo-700', shadow: 'shadow-purple-200', roles: ['view', 'entry', 'full'] },
    { id: 'disiplinsiswa', title: 'DISIPLIN SISWA', subtitle: 'KASUS RINGAN (GURU)', icon: ClipboardList, color: 'from-blue-500 to-blue-600', shadow: 'shadow-blue-200', roles: ['view', 'entry', 'full'] },
    { id: 'kilas', title: 'KILAS APLIKASI', subtitle: 'REFERENSI DASAR', icon: Book, color: 'from-amber-500 to-amber-600', shadow: 'shadow-amber-200', roles: ['view', 'entry', 'full'] },
    { id: 'program', title: 'Arsip Digital 8 Program Prioritas Spanju', subtitle: 'SMPN 7 PASURUAN', icon: LayoutDashboard, color: 'from-cyan-500 to-cyan-600', shadow: 'shadow-cyan-200', roles: ['view', 'entry', 'full'] },
    { id: 'spip', title: '15 INDIKATOR SPIP', subtitle: 'ANTI KORUPSI', icon: Shield, color: 'from-violet-500 to-violet-600', shadow: 'shadow-violet-200', roles: ['view', 'entry', 'full'] },
    { id: 'korelasi_program', title: 'KORELASI PROGRAM', subtitle: 'SPIP & SIAP SPANJU', icon: ClipboardList, color: 'from-orange-500 to-orange-600', shadow: 'shadow-orange-200', roles: ['view', 'entry', 'full'] },
    { id: 'korelasi_sra', title: 'KORELASI SRA', subtitle: 'SEKOLAH RAMAH ANAK', icon: Activity, color: 'from-emerald-500 to-emerald-600', shadow: 'shadow-emerald-200', roles: ['view', 'entry', 'full'] },
    { id: 'analisis_keberhasilan', title: 'ANALISIS KEBERHASILAN', subtitle: 'SIAP SPANJU · SRA × PRIME', icon: Award, color: 'from-indigo-600 to-violet-700', shadow: 'shadow-indigo-200', roles: ['view', 'entry', 'full'] },
  ];

  // Menu yang diizinkan untuk login Tamu: Menu Aplikasi, Dashboard/Beranda pada aplikasi SIAP SPANJU (kecuali Jurnal Pembelajaran), Form Wali Murid (Izin Siswa), Form Pengaduan Wali Murid, serta layanan umum (Tutorial, Hotline, Cek Kelulusan, Tracking Alumni, Arsip Digital)
  const TAMU_ALLOWED_SECTIONS = new Set([
    'menu_aplikasi',
    'tutorial_aplikasi',
    'media_edukasi_digital',
    'hotline',
    'kelulusan',
    'tracing_alumni',
    'program',
    'analisis_keberhasilan',
    'sitelat',
    'izinsiswa',
    'sipena',
    'pengaduan',
    'dispensasi',
    'prestasi',
    'keagamaan',
    'uks',
    'disiplinsiswa',
    'survey',
  ]);
  const TAMU_PUBLIC_SECTIONS = new Set([
    'menu_aplikasi',
    'tutorial_aplikasi',
    'media_edukasi_digital',
    'hotline',
    'kelulusan',
    'tracing_alumni',
    'program',
  ]);
  const isSectionLockedForTamu = (sectionId: string) => isTamu && !TAMU_ALLOWED_SECTIONS.has(sectionId);
  const openLockedNotice = (menuTitle?: string) => {
    const isJurnal = menuTitle?.toUpperCase().includes('JURNAL');
    setLockedMenuNotice(
      isJurnal
        ? `Menu "${menuTitle}" terkunci. Form Jurnal Pembelajaran hanya diperuntukkan bagi Guru dan Operator / Admin.`
        : menuTitle
          ? `Menu "${menuTitle}" terkunci. Hanya Operator / Admin yang dapat membuka menu ini. Akun Tamu dapat melihat Beranda/Dashboard pada aplikasi SIAP SPANJU (kecuali Jurnal Pembelajaran), mengisi Form Wali Murid (Izin Siswa) & Form Pengaduan Wali Murid, serta mengakses Tutorial, Hotline, Cek Kelulusan, Tracking Alumni, Buku Manual, dan Arsip Digital.`
          : 'Menu ini terkunci. Hanya Operator / Admin yang dapat membukanya.'
    );
  };

  // Filter menu berdasarkan role user (untuk Tamu tetap ditampilkan dalam kondisi terkunci kecuali yang diizinkan)
  const visibleSidebarItems = sidebarItems.filter(item => {
    if (!item.roles.includes(currentUserRole)) return false;
    return true;
  });

  if (!isLoggedIn) {
    if (showKelulusanPublic) {
      return (
        <Suspense fallback={<ModuleLoaderFallback />}>
          <KelulusanApp onBack={() => setShowKelulusanPublic(false)} />
        </Suspense>
      );
    }
    if (showTracingPublic) {
      return (
        <Suspense fallback={<ModuleLoaderFallback />}>
          <AlumniTracingApp onBack={() => setShowTracingPublic(false)} />
        </Suspense>
      );
    }
    if (showInfografisLanding) {
      return (
        <InfografisLanding 
          onEnterAksesTerpusat={() => setShowInfografisLanding(false)}
          onShowKelulusan={() => setShowKelulusanPublic(true)}
          onShowTracing={() => setShowTracingPublic(true)}
        />
      );
    }
    return <GlobalLogin 
      onLoginSuccess={(userData) => {
        setUser(userData);
        setIsLoggedIn(true);
        setIsDashboard(true);
        setActiveSection('menu_aplikasi');
      }} 
      onShowKelulusan={() => setShowKelulusanPublic(true)}
      onShowTracing={() => setShowTracingPublic(true)}
      onShowInfografis={() => setShowInfografisLanding(true)}
    />;
  }

  if (!isDashboard) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-blue-50 flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
        <div className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-pink-300/30 rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40rem] h-[40rem] bg-blue-300/30 rounded-full blur-[100px]" />
        <div className="absolute top-[40%] left-[40%] w-64 h-64 bg-purple-300/20 rounded-full blur-[80px]" />
        
        <motion.div 
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="relative z-10 flex flex-col items-center text-center max-w-2xl"
        >
          <motion.div 
            initial={{ rotate: -10, scale: 0.8 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", bounce: 0.5, duration: 1, delay: 0.2 }}
            className="w-32 h-32 md:w-40 md:h-40 bg-white/60 rounded-[2.5rem] shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] flex items-center justify-center p-4 mb-8 border border-white/50 backdrop-blur-2xl"
          >
            <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain drop-shadow-md" referrerPolicy="no-referrer" />
          </motion.div>
          
          <h1 className="text-4xl md:text-7xl font-black text-slate-800 tracking-tight mb-4 font-display leading-[0.9]">SIAP SPANJU</h1>
          <p className="text-base md:text-xl font-bold text-slate-600 uppercase tracking-[0.2em] mb-8">Sistem Integrasi Aplikasi Pembinaan Siswa</p>
          <p className="text-slate-500 text-base md:text-lg max-w-lg mb-12 leading-relaxed font-medium">
            Platform terpadu untuk mempermudah pendataan, pemantauan, dan tindak lanjut permasalahan siswa di SMP Negeri 7 Pasuruan.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <motion.button
              whileHover={{ scale: 1.05, translateY: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setIsDashboard(true);
                setActiveSection('menu_aplikasi');
              }}
              className="group relative px-8 py-4 md:px-12 md:py-5 bg-gradient-to-r from-pink-500 to-blue-500 text-white rounded-full font-bold text-lg md:text-xl shadow-[0_10px_40px_-10px_rgba(236,72,153,0.5)] border border-white/50 overflow-hidden"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-in-out" />
              <span className="relative flex items-center gap-3">
                Menu Dashboard <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
              </span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, translateY: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setIsDashboard(true);
                setActiveSection('hotline');
              }}
              className="group px-8 py-4 md:px-12 md:py-5 bg-white text-slate-800 hover:bg-slate-50 rounded-full font-bold text-lg md:text-xl shadow-xl border border-white/50 flex items-center gap-3 transition-all"
            >
              <Phone className="w-6 h-6 text-amber-500 group-hover:rotate-12 transition-transform" />
              <span>Hotline Bantuan</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05, translateY: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setIsDashboard(true);
                setActiveSection('tutorial_aplikasi');
              }}
              className="group px-8 py-4 md:px-12 md:py-5 bg-white text-slate-800 hover:bg-slate-50 rounded-full font-bold text-lg md:text-xl shadow-xl border border-white/50 flex items-center gap-3 transition-all"
            >
              <Instagram className="w-6 h-6 text-pink-600 group-hover:scale-110 transition-transform" />
              <span>Tutorial Aplikasi</span>
            </motion.button>
          </div>
        </motion.div>

        {lockedMenuNotice && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 md:p-8 text-center border border-slate-200">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mx-auto flex items-center justify-center mb-4">
                <Lock size={28} />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Menu Terkunci</h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">{lockedMenuNotice}</p>
              <button
                type="button"
                onClick={() => setLockedMenuNotice(null)}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-screen print:h-auto print:overflow-visible bg-gradient-to-br from-pink-50 via-white to-blue-50 font-sans overflow-hidden text-slate-800">
      {/* Sidebar Overlay for Mobile */}
      <AnimatePresence>
        {isMobile && isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 no-print print:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        id="app-sidebar"
        initial={false}
        animate={{ 
          width: isSidebarOpen ? (isMobile ? "calc(100% - 2rem)" : 280) : 0,
          opacity: isSidebarOpen ? 1 : 0,
          x: isMobile && !isSidebarOpen ? "-100%" : 0,
          margin: isMobile ? "1rem" : "0.75rem"
        }}
        className="bg-white/60 backdrop-blur-2xl border-r border-white/50 flex flex-col z-50 fixed md:relative h-[calc(100vh-2rem)] md:h-auto overflow-hidden rounded-[2rem] shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] md:shadow-none no-print print:hidden"
      >
        <div className="p-6 flex items-center justify-between border-b border-white/50 min-w-[280px]">
          <button 
            onClick={() => {
              setIsDashboard(false);
              setActiveSection(null);
            }}
            className="flex flex-col gap-0.5 font-display text-left hover:opacity-80 transition-opacity"
          >
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-lg shadow-pink-100 rotate-3 overflow-hidden p-1 border border-slate-100">
                <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
              </div>
              <div className="flex flex-col gap-0">
                <span className="text-2xl font-black tracking-tighter text-black leading-none italic select-none">SIAP <span className="text-pink-500">SPANJU</span></span>
              </div>
            </div>
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-[0.15em] leading-none ml-12">
              Sistem Integrasi Aplikasi Pembinaan Siswa
            </span>
          </button>
          <button onClick={() => setIsSidebarOpen(false)} className="p-1.5 hover:bg-white/50 rounded-lg transition-colors text-slate-500 hover:text-slate-800">
            <ChevronLeft size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-w-[280px] custom-scrollbar">
          {/* PWA Install Promo in Sidebar */}
          <InstallPWA variant="sidebar" className="mb-3" />

          {/* Static Sections */}
          {visibleSidebarItems.map((section) => {
            const locked = isSectionLockedForTamu(section.id);
            const subtitleText = isTamu && section.id === 'izinsiswa'
              ? 'BERANDA & FORM WALI MURID'
              : isTamu && section.id === 'pengaduan'
                ? 'FORM PENGADUAN WALI MURID'
                : isTamu && !locked && !TAMU_PUBLIC_SECTIONS.has(section.id)
                  ? 'HANYA BERANDA / DASHBOARD'
                  : section.subtitle;
            const lockedLabel = section.id === 'jurnal_pembelajaran'
              ? 'TERKUNCI • GURU & OPERATOR'
              : 'TERKUNCI • KHUSUS OPERATOR';

            return (
              <button
                key={section.id}
                onClick={() => {
                  if (locked) {
                    openLockedNotice(section.title);
                    return;
                  }
                  setActiveSection(section.id as any);
                  setSelectedLinkId(null);
                  if (isMobile) setIsSidebarOpen(false);
                }}
                className={`w-full text-left p-4 mb-3 rounded-[1.5rem] flex items-center gap-4 transition-all duration-300 group relative border-b-[6px] border-r-[2px] ${
                  locked
                    ? 'bg-slate-100/80 border-slate-200 opacity-75 cursor-not-allowed'
                    : activeSection === section.id 
                      ? 'bg-white border-slate-200 shadow-[0_5px_15px_rgba(0,0,0,0.05)] translate-y-[4px]' 
                      : 'bg-white/80 border-slate-100 hover:bg-white hover:border-slate-200 hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)] hover:-translate-y-1'
                }`}
              >
                <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${locked ? 'from-slate-400 to-slate-500 shadow-slate-200' : `${section.color} ${section.shadow}`} flex items-center justify-center text-white shadow-lg shrink-0 transition-all duration-500 ${locked ? '' : 'group-hover:scale-110'} relative`}>
                  <section.icon size={24} />
                  {locked && (
                    <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center shadow border-2 border-white">
                      <Lock size={12} />
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0 relative">
                  <div className="flex items-center justify-between gap-1">
                    <p className={`font-black tracking-tight truncate uppercase leading-tight ${section.extraLarge ? 'text-[20px]' : 'text-[16px]'} ${locked ? 'text-slate-500' : activeSection === section.id ? 'text-slate-900' : 'text-slate-700 group-hover:text-slate-900'}`}>
                      {section.title}
                    </p>
                  </div>
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">
                    {locked ? lockedLabel : subtitleText}
                  </p>
                  
                  <div className={`h-1.5 rounded-full mt-2 transition-all duration-500 ${locked ? 'bg-slate-300 w-10' : `bg-red-600 ${activeSection === section.id ? 'w-3/4' : 'w-12 group-hover:w-3/4'}`}`} />
                </div>
              </button>
            );
          })}

          <div className="h-px bg-black/5 mx-2 my-4" />
          
          <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Aplikasi Eksternal</p>
          
          {EXTERNAL_APPS.map((app) => {
            const Icon = ICON_MAP[app.icon] || Globe;
            return (
              <a
                key={app.id}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full text-left p-4 mb-3 rounded-[1.5rem] flex items-center gap-4 transition-all duration-300 group relative border-b-[6px] border-r-[2px] bg-white/80 border-slate-100 hover:bg-white hover:border-slate-200 hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)] hover:-translate-y-1"
              >
                <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${app.color} flex items-center justify-center text-white shadow-lg shrink-0 transition-all duration-500 group-hover:scale-110`}>
                  <Icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black tracking-tight truncate text-[14px] uppercase text-slate-700 group-hover:text-slate-900 transition-colors">{app.title}</p>
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">DIRECT LINK</p>
                  <div className="h-1.5 bg-blue-500 rounded-full mt-2 transition-all duration-500 w-8 group-hover:w-1/2" />
                </div>
                <ExternalLink size={16} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
              </a>
            );
          })}

          {/* Portofolio Digital SIAP SPANJU */}
          <button
            type="button"
            onClick={() => {
              setActiveSection('media_edukasi_digital');
              setSelectedLinkId(null);
              if (isMobile) setIsSidebarOpen(false);
            }}
            className={`w-full text-left p-4 mb-3 rounded-[1.5rem] flex items-center gap-4 transition-all duration-300 group relative border-b-[6px] border-r-[2px] ${
              activeSection === 'media_edukasi_digital'
                ? 'bg-white border-slate-200 shadow-[0_5px_15px_rgba(0,0,0,0.05)] translate-y-[4px]'
                : 'bg-white/80 border-slate-100 hover:bg-white hover:border-slate-200 hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)] hover:-translate-y-1'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center text-white shadow-lg shrink-0 transition-all duration-500 group-hover:scale-110">
              <MonitorPlay size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`font-black tracking-tight truncate text-[14px] uppercase transition-colors ${activeSection === 'media_edukasi_digital' ? 'text-slate-900' : 'text-slate-700 group-hover:text-slate-900'}`}>
                Portofolio Digital SIAP SPANJU
              </p>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">
                PORTOFOLIO DIGITAL SPANJU
              </p>
              <div className={`h-1.5 bg-pink-500 rounded-full mt-2 transition-all duration-500 ${activeSection === 'media_edukasi_digital' ? 'w-3/4' : 'w-8 group-hover:w-1/2'}`} />
            </div>
            <ExternalLink size={16} className="text-slate-400 group-hover:text-pink-500 transition-colors" />
          </button>

          {userLinks.filter(l => l.id !== '1' && !l.title?.toLowerCase().includes('survey') && !l.url?.includes('survey-kepuasan')).length > 0 && (
            <>
              <div className="h-px bg-black/5 mx-2 my-4" />
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Menu Tambahan</p>
              {userLinks
                .filter(l => l.id !== '1' && !l.title?.toLowerCase().includes('survey') && !l.url?.includes('survey-kepuasan'))
                .map((link) => {
                  const Icon = ICON_MAP[link.icon] || Globe;
                  return (
                    <div key={link.id} className="relative group mb-3">
                      <button
                        onClick={() => {
                          if (isTamu) {
                            openLockedNotice(link.title);
                            return;
                          }
                          handleAppSelect(link);
                        }}
                        className={`w-full text-left p-4 rounded-[1.5rem] flex items-center gap-4 transition-all duration-300 border-b-[6px] border-r-[2px] ${
                          isTamu
                            ? 'bg-slate-100/80 border-slate-200 opacity-75 cursor-not-allowed'
                            : selectedLinkId === link.id 
                              ? 'bg-white border-slate-200 shadow-[0_5px_15px_rgba(0,0,0,0.05)] translate-y-[4px]' 
                              : 'bg-white/80 border-slate-100 hover:bg-white hover:border-slate-200 hover:shadow-[0_8px_20px_rgba(0,0,0,0.08)] hover:-translate-y-1'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${isTamu ? 'from-slate-400 to-slate-500' : link.color} flex items-center justify-center text-white shadow-lg shrink-0 transition-all duration-500 ${isTamu ? '' : 'group-hover:scale-110'} relative`}>
                          <Icon size={24} />
                          {isTamu && (
                            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center shadow border-2 border-white">
                              <Lock size={10} />
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-black tracking-tight truncate text-[14px] uppercase ${isTamu ? 'text-slate-500' : selectedLinkId === link.id ? 'text-slate-900' : 'text-slate-700 group-hover:text-slate-900'}`}>{link.title}</p>
                          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">
                            {isTamu ? 'TERKUNCI • KHUSUS OPERATOR' : (link.displayMode === 'iframe' ? 'DASHBOARD' : 'NEW TAB')}
                          </p>
                          <div className={`h-1.5 rounded-full mt-2 transition-all duration-500 ${isTamu ? 'bg-slate-300 w-10' : `bg-indigo-500 ${selectedLinkId === link.id ? 'w-3/4' : 'w-8 group-hover:w-1/2'}`}`} />
                        </div>
                      </button>
                    </div>
                  );
                })}
            </>
          )}
        </div>
        <div className="p-4 border-t border-white/50 min-w-[280px] space-y-2">
          {!isTamu && (
            <button 
              onClick={() => setIsSupabaseModalOpen(true)}
              className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-all font-black uppercase tracking-wider text-xs border border-emerald-200/60"
              title="Pengaturan Koneksi Database Supabase"
            >
              <Database size={16} className="text-emerald-600" />
              <span>Koneksi Supabase</span>
            </button>
          )}
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all font-black uppercase tracking-widest text-xs"
          >
            <LogOut size={16} />
            <span>Keluar Aplikasi</span>
          </button>
        </div>
      </motion.aside>

      {/* Sidebar Toggle for Desktop/Mobile when closed */}
      {!isSidebarOpen && (
        <motion.button
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          onClick={() => setIsSidebarOpen(true)}
          className="fixed max-md:left-1/2 max-md:-translate-x-1/2 max-md:top-4 md:left-6 md:top-6 z-40 p-2 bg-white/60 backdrop-blur-2xl border border-white/50 rounded-2xl md:rounded-3xl text-slate-600 hover:scale-110 transition-all active:scale-90 shadow-[0_8px_32_0_rgba(0,0,0,0.05)] overflow-hidden flex items-center gap-2 no-print print:hidden"
        >
          <div className="flex flex-col items-end md:hidden">
              <span className="text-xs font-black text-slate-800 tracking-tighter leading-none italic">SIAP <span className="text-pink-500">SPANJU</span></span>
            </div>
          <img src={LOGO_URL} alt="Logo" className="w-8 h-8 md:w-12 md:h-12 object-contain" referrerPolicy="no-referrer" />
          <Menu size={18} className="md:hidden text-slate-400" />
        </motion.button>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 min-w-0 flex flex-col relative p-1.5 md:p-3 md:pl-0 print:p-0 print:overflow-visible">
        {isTamu && activeSection && !TAMU_ALLOWED_SECTIONS.has(activeSection) ? (
          <div className="flex-1 flex items-center justify-center p-6 bg-white/70 backdrop-blur-2xl rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <div className="bg-white p-8 md:p-10 rounded-3xl shadow-xl max-w-md w-full text-center border border-slate-200/80">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 mx-auto flex items-center justify-center mb-5 shadow-inner">
                <Lock size={32} />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">Menu Terkunci</h3>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                {activeSection === 'jurnal_pembelajaran' ? (
                  <>
                    Menu <span className="font-bold text-slate-800">Jurnal Pembelajaran</span> khusus diperuntukkan bagi <span className="font-bold text-slate-800">Guru dan Operator / Admin</span>.
                  </>
                ) : (
                  <>
                    Akun <span className="font-bold text-slate-800">Tamu / Umum</span> dapat melihat <span className="font-bold text-slate-800">Beranda / Dashboard</span> pada aplikasi SIAP SPANJU (kecuali Jurnal Pembelajaran), mengisi <span className="font-bold text-slate-800">Form Wali Murid</span> & <span className="font-bold text-slate-800">Form Pengaduan Wali Murid</span>, serta mengakses Tutorial, Hotline, Cek Kelulusan, Tracking Alumni, Buku Manual, dan Arsip Digital.
                  </>
                )}
              </p>
              <button
                onClick={() => setActiveSection('menu_aplikasi')}
                className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-all shadow-md shadow-slate-200 active:scale-95 text-sm uppercase tracking-wider"
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        ) : (
        <>
        <Suspense fallback={<ModuleLoaderFallback />}>
        {activeSection === 'management_login' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <ManagementLogin />
          </div>
        )}
        {activeSection === 'management_siswa' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50 overflow-y-auto">
            <ManagementSiswaApp />
          </div>
        )}
        {activeSection === 'sitelat' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <SiTelatApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'izinsiswa' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <IzinSiswaApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'disiplinsiswa' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <DisiplinSiswaApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'sabda_bk' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50 print:static print:overflow-visible print:h-auto print:rounded-none print:shadow-none print:border-none print:bg-white">
            <BKPeduliSiswaApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'dispensasi' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <DispensasiApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'jurnal_pembelajaran' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <JurnalPembelajaranApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'prestasi' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <PrestasiApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'keagamaan' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <KeagamaanApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'uks' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <UksApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'pengaduan' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <PengaduanWaliApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'sipena' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <SipenaApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'kelulusan' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-y-auto rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            {!isTamu && user?.role === 'full' ? (
              <KelulusanAdmin />
            ) : (
              <KelulusanApp onBack={() => setActiveSection('menu_aplikasi')} />
            )}
          </div>
        )}
        {activeSection === 'tracing_alumni' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-y-auto rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            {!isTamu && user?.role === 'full' ? (
              <AlumniTracingAdmin />
            ) : (
              <AlumniTracingApp onBack={() => setActiveSection('menu_aplikasi')} />
            )}
          </div>
        )}
        {activeSection === 'setup_kelulusan' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-y-auto rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <KelulusanSetup />
          </div>
        )}
        {activeSection === 'survey' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <SurveyApp 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
            />
          </div>
        )}
        {activeSection === 'hotline' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-hidden rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <HotlineSection onBack={() => setActiveSection('menu_aplikasi')} />
          </div>
        )}
        {activeSection === 'tutorial_aplikasi' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-y-auto rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <TutorialSection 
              onBack={() => setActiveSection('menu_aplikasi')} 
              onOpenSidebar={() => setIsSidebarOpen(true)}
            />
          </div>
        )}
        {activeSection === 'media_edukasi_digital' && (
          <div className="absolute inset-0 z-10 bg-slate-50 overflow-y-auto rounded-[2rem] md:rounded-[2.5rem] shadow-2xl border border-white/50">
            <MediaEdukasiSection
              onBack={() => setActiveSection('menu_aplikasi')}
              onOpenSidebar={() => setIsSidebarOpen(true)}
              user={user}
              isTamu={isTamu}
            />
          </div>
        )}
        </Suspense>

        <AnimatePresence mode="wait">
          {activeSection === 'kilas' && (
            <motion.div
              key="kilas"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-white/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-4xl mx-auto space-y-12">
                <div className="text-center space-y-4 relative">
                  <div className="absolute -top-16 -left-16 w-64 h-64 bg-blue-300/30 rounded-full blur-3xl" />
                  <div className="absolute -bottom-16 -right-16 w-64 h-64 bg-pink-300/30 rounded-full blur-3xl" />
                  <div className="w-24 h-24 rounded-3xl bg-white/80 flex items-center justify-center shadow-xl shadow-pink-100/50 mx-auto rotate-6 overflow-hidden p-2 mb-6 border border-white/80 backdrop-blur-md">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight font-display leading-none">Kilas Aplikasi SIAP SPANJU</h2>
                  <p className="text-sm md:text-lg font-black text-slate-500 uppercase tracking-[0.3em]">Sistem Integrasi Aplikasi Pembinaan Siswa</p>
                </div>

                <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} className="p-4 md:p-8 bg-white/80 rounded-[2.5rem] border border-white/50 shadow-xl shadow-pink-100/30 flex flex-col items-center justify-center relative group">
                  <div className="relative w-full max-w-3xl">
                    <img src={IMAGE_KILAS} alt="Kilas" className="w-full h-auto rounded-2xl shadow-md object-contain" />
                  </div>
                </motion.div>

                <div className="p-10 bg-gradient-to-br from-pink-50 to-blue-50 rounded-[2.5rem] text-slate-800 shadow-2xl relative overflow-hidden group border border-white/50">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-blue-300/20 blur-3xl -mr-20 -mt-20 group-hover:bg-blue-300/40 transition-all duration-700" />
                  <div className="relative z-10 space-y-6">
                    <h3 className="text-2xl font-black font-display tracking-tight text-slate-900">Filosofi SIAP SPANJU</h3>
                    <p className="text-slate-800 leading-relaxed font-bold text-lg italic">"Sekolah Sigap Menangani Permasalahan Siswa Secara Cepat dan Terdata"</p>
                    <div className="h-px bg-slate-300 w-full" />
                    <p className="text-slate-700 text-base leading-relaxed font-medium">
                      Platform ini bukan sekadar kumpulan tautan, melainkan pusat kendali pembinaan karakter yang mengedepankan kecepatan respon dan akurasi data demi masa depan siswa yang lebih baik.
                    </p>
                  </div>
                </div>

                <div className="text-center pt-8">
                  <button onClick={() => setActiveSection('program')} className="px-10 py-4 bg-white/80 text-slate-800 rounded-2xl font-black shadow-xl hover:scale-105 hover:bg-white transition-all border border-white/80">
                    Selanjutnya
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'program' && (
            <motion.div
              key="program"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-white/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="text-center space-y-4 relative">
                  <div className="absolute -top-16 -left-16 w-64 h-64 bg-blue-300/30 rounded-full blur-3xl" />
                  <div className="w-24 h-24 rounded-3xl bg-white/80 flex items-center justify-center shadow-xl shadow-pink-100/50 mx-auto rotate-6 overflow-hidden p-2 mb-6 border border-white/80 backdrop-blur-md">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight font-display leading-none">8 Program Prioritas SMPN 7 Pasuruan</h2>
                  <p className="text-sm md:text-lg font-black text-slate-500 uppercase tracking-[0.3em]">Menuju Sekolah Unggul & Berkarakter</p>
                </div>

                <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} className="p-4 md:p-8 bg-white/80 rounded-[2.5rem] border border-white/50 shadow-xl shadow-blue-100/30 flex flex-col items-center justify-center relative group z-10">
                  <img src={IMAGE_8_PROGRAM} alt="8 Program" className="w-full max-w-3xl h-auto rounded-2xl shadow-md object-contain" />
                </motion.div>

                <div className="text-center pt-8">
                  <button onClick={() => setActiveSection('spip')} className="px-10 py-4 bg-white/80 text-slate-800 rounded-2xl font-black shadow-xl hover:scale-105 hover:bg-white transition-all border border-white/80">
                    Selanjutnya
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'spip' && (
            <motion.div
              key="spip"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-white/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="text-center space-y-4 relative">
                  <div className="absolute -top-16 -left-16 w-64 h-64 bg-purple-300/30 rounded-full blur-3xl" />
                  <div className="w-24 h-24 rounded-3xl bg-white/80 flex items-center justify-center shadow-xl shadow-purple-100/50 mx-auto rotate-6 overflow-hidden p-2 mb-6 border border-white/80 backdrop-blur-md">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight font-display leading-none">15 Indikator SPIP Anti Korupsi</h2>
                  <p className="text-sm md:text-lg font-black text-slate-500 uppercase tracking-[0.3em]">Sistem Pengendalian Intern Pemerintah</p>
                </div>

                <div className="flex flex-col gap-8 relative z-10 max-w-4xl mx-auto w-full">
                  <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} className="p-4 bg-white/80 rounded-[2rem] border border-white/50 shadow-xl shadow-purple-100/30 flex flex-col items-center justify-center group">
                    <img src={IMAGE_SPIP_1} alt="SPIP 1" className="w-full h-auto rounded-xl shadow-sm object-contain" />
                  </motion.div>
                  <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1} className="p-4 bg-white/80 rounded-[2rem] border border-white/50 shadow-xl shadow-purple-100/30 flex flex-col items-center justify-center group">
                    <img src={IMAGE_SPIP_2} alt="SPIP 2" className="w-full h-auto rounded-xl shadow-sm object-contain" />
                  </motion.div>
                  <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={2} className="p-4 bg-white/80 rounded-[2rem] border border-white/50 shadow-xl shadow-purple-100/30 flex flex-col items-center justify-center group">
                    <img src={IMAGE_SPIP_3} alt="SPIP 3" className="w-full h-auto rounded-xl shadow-sm object-contain" />
                  </motion.div>
                </div>

                <div className="text-center pt-8">
                  <button onClick={() => setActiveSection('korelasi_program')} className="px-10 py-4 bg-white/80 text-slate-800 rounded-2xl font-black shadow-xl hover:scale-105 hover:bg-white transition-all border border-white/80">
                    Selanjutnya
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'korelasi_program' && (
            <motion.div
              key="korelasi_program"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-white/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="text-center space-y-4 relative">
                  <div className="absolute -top-16 -left-16 w-64 h-64 bg-orange-300/30 rounded-full blur-3xl" />
                  <div className="w-24 h-24 rounded-3xl bg-white/80 flex items-center justify-center shadow-xl shadow-orange-100/50 mx-auto rotate-6 overflow-hidden p-2 mb-6 border border-white/80 backdrop-blur-md">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight font-display leading-none">Korelasi Program & SPIP</h2>
                  <p className="text-sm md:text-lg font-black text-slate-500 uppercase tracking-[0.3em]">dengan 9 Aplikasi SIAP SPANJU</p>
                </div>

                <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} className="p-4 md:p-8 bg-white/80 rounded-[2.5rem] border border-white/50 shadow-xl shadow-orange-100/30 flex flex-col items-center justify-center relative group z-10">
                  <img src={IMAGE_KORELASI_SPIP} alt="Korelasi Program" className="w-full max-w-4xl h-auto rounded-2xl shadow-md object-contain" />
                </motion.div>

                <div className="text-center pt-8">
                  <button onClick={() => setActiveSection('korelasi_sra')} className="px-10 py-4 bg-white/80 text-slate-800 rounded-2xl font-black shadow-xl hover:scale-105 hover:bg-white transition-all border border-white/80">
                    Selanjutnya
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'korelasi_sra' && (
            <motion.div
              key="korelasi_sra"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-white/60 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="text-center space-y-4 relative">
                  <div className="absolute -top-16 -left-16 w-64 h-64 bg-emerald-300/30 rounded-full blur-3xl" />
                  <div className="w-24 h-24 rounded-3xl bg-white/80 flex items-center justify-center shadow-xl shadow-emerald-100/50 mx-auto rotate-6 overflow-hidden p-2 mb-6 border border-white/80 backdrop-blur-md">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight font-display leading-none">Korelasi Integrasi SIAP SPANJU</h2>
                  <p className="text-sm md:text-lg font-black text-slate-500 uppercase tracking-[0.3em]">dengan Sekolah Ramah Anak / SRA</p>
                </div>

                <motion.div variants={fadeInVariants} initial="hidden" whileInView="visible" viewport={{ once: true }} className="p-4 md:p-8 bg-white/80 rounded-[2.5rem] border border-white/50 shadow-xl shadow-emerald-100/30 flex flex-col items-center justify-center relative group z-10">
                  <img src={IMAGE_KORELASI_SRA} alt="Korelasi SRA" className="w-full max-w-3xl h-auto rounded-2xl shadow-md object-contain" />
                </motion.div>

                <div className="p-10 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-[2.5rem] text-slate-800 shadow-2xl relative overflow-hidden group border border-white/50">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-teal-300/20 blur-3xl -mr-20 -mt-20 group-hover:bg-teal-300/40 transition-all duration-700" />
                  <div className="relative z-10 space-y-6">
                    <h3 className="text-2xl font-black font-display tracking-tight text-slate-900">Kesimpulan</h3>
                    <p className="text-slate-800 leading-relaxed font-medium text-lg">Kesembilan aplikasi SIAP SPANJU di SMPN 7 saling terintegrasi untuk mendukung implementasi Sekolah Ramah Anak, karena:</p>
                    <ol className="list-decimal list-outside text-slate-700 text-base leading-relaxed font-medium space-y-2 ml-6">
                      <li>Mendukung perlindungan dan kesejahteraan siswa.</li>
                      <li>Mengembangkan kedisiplinan positif dan karakter.</li>
                      <li>Menjamin pelayanan pendidikan yang aman, sehat, dan inklusif.</li>
                      <li>Mengoptimalkan potensi dan prestasi siswa.</li>
                    </ol>
                    <div className="h-px bg-slate-300 w-full" />
                    <p className="text-slate-700 text-base leading-relaxed font-medium">
                      Dengan integrasi tersebut, sistem aplikasi SIAP SPANJU dapat menjadi pendukung utama manajemen sekolah dalam mewujudkan lingkungan belajar yang aman, nyaman, dan ramah anak.
                    </p>
                  </div>
                </div>

                <div className="text-center pt-8">
                  <button onClick={() => setActiveSection('menu_aplikasi')} className="px-10 py-4 bg-white/80 text-slate-800 rounded-2xl font-black shadow-xl hover:scale-105 hover:bg-white transition-all border border-white/80">
                    Buka Menu Aplikasi
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'analisis_keberhasilan' && (
            <motion.div
              key="analisis_keberhasilan"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-slate-50/80 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-4 md:p-10 print:static print:overflow-visible print:h-auto print:rounded-none print:shadow-none print:border-none print:bg-white print:p-0"
            >
              <div className="max-w-6xl mx-auto w-full space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 no-print print:hidden">
                  <button
                    type="button"
                    onClick={() => setActiveSection('menu_aplikasi')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
                  >
                    <ChevronLeft size={16} />
                    <span>Kembali ke Menu Aplikasi</span>
                  </button>
                </div>
                <Suspense fallback={<ModuleLoaderFallback />}>
                  <SraPrimeAnalysis onNavigate={(appId) => {
                    if (isSectionLockedForTamu(appId)) {
                      openLockedNotice(sidebarItems.find(s => s.id === appId)?.title || appId);
                      return;
                    }
                    setActiveSection(appId as any);
                  }} />
                </Suspense>
              </div>
            </motion.div>
          )}

          {activeSection === 'menu_aplikasi' && (
            <motion.div
              key="menu_aplikasi"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="flex-1 min-h-0 flex flex-col bg-slate-50/80 backdrop-blur-3xl rounded-[2rem] md:rounded-[2.5rem] overflow-y-auto shadow-2xl border border-white/50 p-6 md:p-12"
            >
              <div className="max-w-6xl mx-auto w-full space-y-10">
                <div className="text-center space-y-4">
                  <div className="w-20 h-20 rounded-3xl bg-white flex items-center justify-center shadow-xl mx-auto overflow-hidden p-2 mb-4 border border-slate-100">
                    <img src={LOGO_URL} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h2 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight font-display">Menu Aplikasi</h2>
                  <p className="text-sm font-medium text-slate-500">
                    {isTamu
                      ? 'Mode Tamu / Umum: Anda dapat membuka Tutorial, Hotline, Cek Kelulusan, Tracking Alumni, Buku Manual, Arsip Digital, Beranda/Dashboard aplikasi SIAP SPANJU, serta Form Wali Murid & Pengaduan.'
                      : 'Silakan pilih aplikasi yang ingin Anda buka dari daftar di bawah ini.'}
                  </p>
                  {isTamu && (
                    <div className="max-w-3xl mx-auto bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-center gap-2.5 text-amber-800 text-xs font-bold">
                      <Lock size={16} className="shrink-0 text-amber-600" />
                      <span>Form Jurnal Pembelajaran khusus untuk Guru & Operator. Untuk menu aplikasi SIAP SPANJU lainnya hanya terbuka Beranda/Dashboard, kecuali Form Wali Murid, Form Pengaduan, Tutorial, Hotline, Cek Kelulusan, Tracking Alumni, Buku Manual & Arsip Digital yang terbuka untuk Umum.</span>
                    </div>
                  )}
                </div>

                {/* Install PWA Banner */}
                <InstallPWA variant="banner" className="w-full" />

                {/* Survey Banner */}
                <div className="bg-gradient-to-r from-pink-50 via-purple-50 to-indigo-50 p-8 md:p-12 rounded-[2.5rem] border border-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-8 group hover:shadow-2xl transition-all duration-500">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-300/40 to-pink-300/40 rounded-full blur-3xl -mr-20 -mt-20" />
                  <div className="relative z-10 flex-1 space-y-4 text-center md:text-left">
                    <span className="inline-block px-4 py-1.5 bg-purple-100 text-purple-600 rounded-full text-[10px] font-black uppercase tracking-widest mb-2">PENTING</span>
                    <h3 className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-purple-600 tracking-tight">Survey Kepuasan Layanan</h3>
                    <p className="text-slate-600 font-medium max-w-xl mx-auto md:mx-0 text-sm md:text-base">
                      {isTamu
                        ? 'Lihat ringkasan hasil & dashboard kepuasan pengguna layanan SIAP SPANJU SMPN 7 Pasuruan.'
                        : 'Suara Anda sangat berarti! Bantu kami meningkatkan kualitas layanan dengan mengisi survey singkat ini.'}
                    </p>
                  </div>
                  <div className="relative z-10 shrink-0 flex flex-col items-center gap-6">
                    <div className="w-28 h-28 rounded-full bg-white shadow-lg flex items-center justify-center text-purple-500 border-[6px] border-purple-100 group-hover:scale-110 transition-transform duration-500">
                      <MessageSquare size={48} />
                    </div>
                    <button 
                      onClick={() => setActiveSection('survey')}
                      className="px-8 py-3 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-xl font-black shadow-lg shadow-purple-200 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-2 text-sm uppercase tracking-widest"
                    >
                      {isTamu ? 'Lihat Dashboard Survey' : 'Mulai Survey'} <ExternalLink size={16} />
                    </button>
                  </div>
                </div>

                {/* Grid of Apps */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                  <button
                    onClick={() => setActiveSection('analisis_keberhasilan')}
                    className="bg-white p-4 md:p-8 rounded-[1.5rem] md:rounded-[2rem] border border-indigo-100 shadow-md hover:shadow-xl hover:-translate-y-2 transition-all duration-300 flex flex-col items-center text-center group"
                    title="Analisis Keberhasilan Penggunaan SIAP SPANJU (SRA terintegrasi dengan Karakter PRIME)"
                  >
                    <div className="w-12 h-12 md:w-20 md:h-20 rounded-xl md:rounded-[1.5rem] bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center text-white shadow-lg mb-3 md:mb-6 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                      <Award size={isMobile ? 20 : 32} />
                    </div>
                    <h4 className="text-xs md:text-lg font-black text-slate-800 uppercase tracking-tight mb-1 md:mb-2 line-clamp-1">ANALISIS KEBERHASILAN</h4>
                    <p className="text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 md:mb-6 hidden sm:block">
                      {isTamu ? 'HANYA BERANDA / DASHBOARD' : 'SIAP SPANJU · SRA × KARAKTER PRIME'}
                    </p>
                    <div className={`px-3 md:px-6 py-1.5 md:py-2.5 rounded-lg md:rounded-xl text-[8px] md:text-xs font-bold flex items-center gap-2 transition-colors border ${
                      isTamu
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-100'
                        : 'bg-slate-50 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 border-slate-100'
                    }`}>
                      <ExternalLink size={isMobile ? 10 : 14} /> <span className="hidden sm:inline">{isTamu ? 'Buka Dashboard' : 'Buka Aplikasi'}</span><span className="sm:hidden">BUKA</span>
                    </div>
                  </button>

                  {visibleSidebarItems.filter(item => !['kilas', 'program', 'spip', 'korelasi_program', 'korelasi_sra', 'analisis_keberhasilan', 'survey', 'menu_aplikasi'].includes(item.id)).map(app => {
                    const locked = isSectionLockedForTamu(app.id);
                    const isPublicApp = TAMU_PUBLIC_SECTIONS.has(app.id);
                    const subtitleText = isTamu && app.id === 'izinsiswa'
                      ? 'BERANDA & FORM WALI MURID'
                      : isTamu && app.id === 'pengaduan'
                        ? 'FORM PENGADUAN WALI MURID'
                        : isTamu && !locked && !isPublicApp
                          ? 'HANYA BERANDA / DASHBOARD'
                          : app.subtitle;
                    const buttonLabel = isTamu
                      ? (isPublicApp ? 'Buka Aplikasi' : app.id === 'pengaduan' ? 'Buka Form' : app.id === 'izinsiswa' ? 'Beranda & Form' : 'Buka Dashboard')
                      : 'Buka Aplikasi';
                    const lockedGridLabel = app.id === 'jurnal_pembelajaran'
                      ? 'Khusus Guru & Operator'
                      : 'Terkunci (Operator)';
                    return (
                      <button
                        key={app.id}
                        onClick={() => {
                          if (locked) {
                            openLockedNotice(app.title);
                            return;
                          }
                          setActiveSection(app.id as any);
                        }}
                        className={`p-4 md:p-8 rounded-[1.5rem] md:rounded-[2rem] border shadow-md transition-all duration-300 flex flex-col items-center text-center group relative ${
                          locked
                            ? 'bg-slate-100/90 border-slate-200 opacity-80 cursor-not-allowed'
                            : 'bg-white border-slate-100 hover:shadow-xl hover:-translate-y-2'
                        }`}
                      >
                        <div className={`w-12 h-12 md:w-20 md:h-20 rounded-xl md:rounded-[1.5rem] bg-gradient-to-br ${locked ? 'from-slate-400 to-slate-500' : `${app.color} group-hover:scale-110 group-hover:rotate-3`} flex items-center justify-center text-white shadow-lg mb-3 md:mb-6 transition-all duration-500 relative`}>
                          <app.icon size={isMobile ? 20 : 32} />
                          {locked && (
                            <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center shadow border-2 border-white">
                              <Lock size={12} />
                            </span>
                          )}
                        </div>
                        <h4 className={`text-xs md:text-lg font-black uppercase tracking-tight mb-1 md:mb-2 line-clamp-1 ${locked ? 'text-slate-500' : 'text-slate-800'}`}>{app.title}</h4>
                        <p className="text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 md:mb-6 hidden sm:block">{subtitleText}</p>
                        <div className={`px-3 md:px-6 py-1.5 md:py-2.5 rounded-lg md:rounded-xl text-[8px] md:text-xs font-bold flex items-center gap-2 transition-colors border ${
                          locked
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : isTamu && !isPublicApp
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-100'
                              : 'bg-slate-50 text-slate-600 border-slate-100 group-hover:bg-blue-50 group-hover:text-blue-600'
                        }`}>
                          {locked ? (
                            <>
                              <Lock size={isMobile ? 10 : 14} /> <span className="hidden sm:inline">{lockedGridLabel}</span><span className="sm:hidden">TERKUNCI</span>
                            </>
                          ) : (
                            <>
                              <ExternalLink size={isMobile ? 10 : 14} /> <span className="hidden sm:inline">{buttonLabel}</span><span className="sm:hidden">BUKA</span>
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  
                  {EXTERNAL_APPS.map(app => {
                    const Icon = ICON_MAP[app.icon] || Globe;
                    return (
                      <a
                        key={app.id}
                        href={app.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-white p-4 md:p-8 rounded-[1.5rem] md:rounded-[2rem] border border-slate-100 shadow-md hover:shadow-xl hover:-translate-y-2 transition-all duration-300 flex flex-col items-center text-center group"
                      >
                        <div className={`w-12 h-12 md:w-20 md:h-20 rounded-xl md:rounded-[1.5rem] bg-gradient-to-br ${app.color} flex items-center justify-center text-white shadow-lg mb-3 md:mb-6 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500`}>
                          <Icon size={isMobile ? 20 : 32} />
                        </div>
                        <h4 className="text-xs md:text-lg font-black text-slate-800 uppercase tracking-tight mb-1 md:mb-2 line-clamp-1">{app.title}</h4>
                        <p className="text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 md:mb-6 hidden sm:block">APLIKASI EKSTERNAL</p>
                        <div className="px-3 md:px-6 py-1.5 md:py-2.5 bg-slate-50 text-slate-600 rounded-lg md:rounded-xl text-[8px] md:text-xs font-bold flex items-center gap-2 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors border border-slate-100">
                          <ExternalLink size={isMobile ? 10 : 14} /> <span className="hidden sm:inline">Buka Aplikasi</span><span className="sm:hidden">BUKA</span>
                        </div>
                      </a>
                    )
                  })}

                  {/* Portofolio Digital SIAP SPANJU Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('media_edukasi_digital');
                      setSelectedLinkId(null);
                    }}
                    className="bg-white p-4 md:p-8 rounded-[1.5rem] md:rounded-[2rem] border border-slate-100 shadow-md hover:shadow-xl hover:-translate-y-2 transition-all duration-300 flex flex-col items-center text-center group"
                  >
                    <div className="w-12 h-12 md:w-20 md:h-20 rounded-xl md:rounded-[1.5rem] bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center text-white shadow-lg mb-3 md:mb-6 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500">
                      <MonitorPlay size={isMobile ? 20 : 32} />
                    </div>
                    <h4 className="text-xs md:text-lg font-black text-slate-800 uppercase tracking-tight mb-1 md:mb-2 line-clamp-1">
                      Portofolio Digital SIAP SPANJU
                    </h4>
                    <p className="text-[8px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 md:mb-6 hidden sm:block">
                      PORTOFOLIO DIGITAL SPANJU
                    </p>
                    <div className="px-3 md:px-6 py-1.5 md:py-2.5 bg-slate-50 text-slate-600 rounded-lg md:rounded-xl text-[8px] md:text-xs font-bold flex items-center gap-2 group-hover:bg-pink-50 group-hover:text-pink-600 transition-colors border border-slate-100">
                      <ExternalLink size={isMobile ? 10 : 14} /> <span className="hidden sm:inline">Buka Aplikasi</span><span className="sm:hidden">BUKA</span>
                    </div>
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeSection === 'app' && selectedLink && (
            <motion.div
              key={selectedLink.id}
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              className="flex-1 flex flex-col bg-white/60 backdrop-blur-2xl rounded-[2rem] md:rounded-[2.5rem] overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] border border-white/50"
            >
              <div className="h-16 bg-white/40 border-b border-white/50 flex items-center justify-between px-4 md:px-8 z-10 backdrop-blur-md">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setActiveSection('menu_aplikasi')}
                    className="p-1.5 hover:bg-white/50 rounded-lg transition-colors text-slate-500"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${selectedLink.color} flex items-center justify-center text-white shadow-sm`}>
                    {React.createElement(ICON_MAP[selectedLink.icon] || Globe, { size: 20 })}
                  </div>
                  <div className="hidden sm:block">
                    <h2 className="text-base md:text-lg font-black text-slate-800 tracking-tight leading-none mb-0.5 font-display">{selectedLink.title}</h2>
                    <p className="text-[10px] text-slate-500 font-mono tracking-wider uppercase opacity-70 truncate max-w-[200px]">{selectedLink.url}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={selectedLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-2.5 bg-gradient-to-r ${selectedLink.color} text-white rounded-xl hover:brightness-110 transition-all flex items-center gap-2 text-xs font-black shadow-xl shadow-pink-100/50 tracking-widest uppercase`}
                  >
                    <ExternalLink size={16} />
                    <span>Buka Penuh</span>
                  </a>
                </div>
              </div>
              <div className="flex-1 bg-white/40 m-2 md:m-4 rounded-[1.5rem] md:rounded-[2rem] shadow-inner overflow-hidden border border-white/50 relative group">
                {isLoading && (
                  <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-xl flex flex-col items-center justify-center space-y-6">
                    <div className="relative">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="w-16 h-16 border-[4px] border-pink-100 border-t-pink-500 rounded-full"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Zap size={24} className="text-pink-500 animate-pulse" />
                      </div>
                    </div>
                    <div className="text-center">
                      <p className="text-xl font-black text-slate-800 tracking-tighter">Menyiapkan Aplikasi</p>
                      <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Sinkronisasi data...</p>
                    </div>
                  </div>
                )}
                <iframe
                  src={selectedLink.url}
                  className="w-full h-full border-none"
                  title={selectedLink.title}
                  onLoad={() => setIsLoading(false)}
                  sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-scripts allow-same-origin allow-storage-access-by-user-activation"
                />
              </div>
            </motion.div>
          )}

          {/* Default/Landing Section */}
          {!activeSection && (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 md:p-12 text-center">
              <div className="w-20 h-20 md:w-24 md:h-24 bg-white/80 rounded-3xl flex items-center justify-center mb-6 shadow-xl border border-white/50 backdrop-blur-md">
                <LayoutDashboard className="w-10 h-10 md:w-12 md:h-12 text-pink-500" />
              </div>
              <h3 className="text-2xl md:text-3xl font-black text-slate-800 mb-2 font-display">Selamat Datang di SIAP SPANJU</h3>
              <p className="max-w-md text-sm text-slate-500 font-medium mb-6">Pusat Integrasi Layanan &amp; Pembinaan Siswa SMP Negeri 7 Pasuruan.</p>
              <button
                onClick={() => setActiveSection('menu_aplikasi')}
                className="px-8 py-3.5 bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-pink-200 transition-all cursor-pointer hover:scale-105 active:scale-95 flex items-center gap-2"
              >
                <LayoutDashboard size={16} />
                <span>Buka Menu Aplikasi</span>
              </button>
            </div>
          )}
        </AnimatePresence>
        </>
        )}
      </main>

      {lockedMenuNotice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 md:p-8 text-center border border-slate-200">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mx-auto flex items-center justify-center mb-4">
              <Lock size={28} />
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-2">Menu Terkunci</h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">{lockedMenuNotice}</p>
            <button
              type="button"
              onClick={() => setLockedMenuNotice(null)}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      <SupabaseConfigModal 
        isOpen={!isTamu && isSupabaseModalOpen} 
        onClose={() => setIsSupabaseModalOpen(false)} 
      />

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
      `}</style>
    </div>
  );
}
