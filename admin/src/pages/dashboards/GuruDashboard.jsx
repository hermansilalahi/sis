import React, { useState, useEffect } from 'react';
import { BookOpen, Clock, Users, Library, Loader2, MapPin } from 'lucide-react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';

export default function GuruDashboard() {
  const { currentUser } = useAuth();
  
  const [stats, setStats] = useState({
     waliKelas: '-',
     kelasDiampu: 0,
     mapelDiampu: 0,
     jadwalHariIni: 0
  });
  
  const [todaySchedule, setTodaySchedule] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
       if (!currentUser?.uid) return;
       setIsLoading(true);
       
       try {
          // 1. Wali Kelas
          const kelasQ = query(collection(db, 'kelas'), where('wali_kelas_id', '==', currentUser.uid));
          const kelasSnap = await getDocs(kelasQ);
          let waliKelasName = '-';
          kelasSnap.forEach(doc => {
             const d = doc.data();
             waliKelasName = `${d.tingkat} ${d.jurusan} ${d.kode_kelas}`;
          });
          
          // 2. Mapel & Kelas Diampu
          const mapelQ = query(collection(db, 'mata_pelajaran'), where('guru_ids', 'array-contains', currentUser.uid));
          const mapelSnap = await getDocs(mapelQ);
          let mapelCount = 0;
          const taughtClassIds = new Set();
          
          const mapelMap = {}; 
          
          mapelSnap.forEach(doc => {
             mapelCount++;
             const d = doc.data();
             mapelMap[doc.id] = d.nama_pelajaran;
             if (d.kelas_ids) {
                d.kelas_ids.forEach(id => taughtClassIds.add(id));
             }
          });
          
          // Fetch all classes to resolve names for schedule
          const allKelasSnap = await getDocs(collection(db, 'kelas'));
          const kelasMap = {};
          allKelasSnap.forEach(doc => {
             const d = doc.data();
             kelasMap[doc.id] = `${d.tingkat} ${d.jurusan} ${d.kode_kelas}`;
          });

          // 3. Jadwal Hari Ini
          const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
          const today = days[new Date().getDay()]; // e.g. "Senin"
          
          const jadwalQ = query(collection(db, 'jadwal'), where('guru_id', '==', currentUser.uid));
          const jadwalSnap = await getDocs(jadwalQ);
          
          const todaySched = [];
          jadwalSnap.forEach(doc => {
             const d = doc.data();
             if (d.hari === today) {
                todaySched.push({
                   ...d,
                   nama_pelajaran: mapelMap[d.mata_pelajaran_id] || '-',
                   nama_kelas: kelasMap[d.kelas_id] || '-'
                });
             }
          });
          
          // Sort by start time
          todaySched.sort((a, b) => (a.waktu_mulai || '').localeCompare(b.waktu_mulai || ''));
          
          setStats({
             waliKelas: waliKelasName,
             kelasDiampu: taughtClassIds.size,
             mapelDiampu: mapelCount,
             jadwalHariIni: todaySched.length
          });
          
          setTodaySchedule(todaySched);
          
       } catch (error) {
          console.error("Error fetching guru dashboard:", error);
       } finally {
          setIsLoading(false);
       }
    };
    
    fetchDashboardData();
  }, [currentUser]);

  const statCards = [
    { title: 'Status Perwalian', value: stats.waliKelas, icon: Users, color: 'bg-indigo-500', trend: stats.waliKelas !== '-' ? 'Wali Kelas Aktif' : 'Bukan Wali Kelas' },
    { title: 'Mata Pelajaran', value: stats.mapelDiampu.toString(), icon: BookOpen, color: 'bg-emerald-500', trend: 'Mapel Diampu' },
    { title: 'Kelas Diajar', value: stats.kelasDiampu.toString(), icon: Library, color: 'bg-amber-500', trend: 'Total Kelas' },
    { title: 'Jadwal Hari Ini', value: stats.jadwalHariIni.toString(), icon: Clock, color: 'bg-blue-500', trend: 'Sesi Mengajar' },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-indigo-500">
         <Loader2 size={40} className="animate-spin mb-4" />
         <p className="text-gray-500 font-medium">Memuat data dashboard...</p>
      </div>
    );
  }

  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayName = days[new Date().getDay()];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          const isTextSmall = stat.value.length > 5; // e.g. class name
          return (
            <div key={index} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow group">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                  <h3 className={`${isTextSmall ? 'text-xl' : 'text-3xl'} font-bold text-gray-800 mt-2 tracking-tight`}>
                    {stat.value}
                  </h3>
                </div>
                <div className={`p-3 rounded-xl ${stat.color} text-white shadow-sm group-hover:scale-110 transition-transform`}>
                  <Icon size={24} />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm">
                <span className="text-gray-500 font-medium bg-gray-100 px-2 py-0.5 rounded-full">
                  {stat.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Jadwal Mengajar */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-500" />
            Jadwal Mengajar Hari Ini ({todayName})
          </h3>
          <div className="space-y-4">
            {todaySchedule.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                <Clock size={32} className="text-gray-300 mb-2" />
                <p className="text-gray-500 font-medium">Tidak ada jadwal mengajar hari ini.</p>
              </div>
            ) : (
              todaySchedule.map((sched, index) => {
                const now = new Date();
                const currentMinutes = now.getHours() * 60 + now.getMinutes();
                
                const [startH, startM] = (sched.waktu_mulai || '00:00').split(':').map(Number);
                const [endH, endM] = (sched.waktu_selesai || '00:00').split(':').map(Number);
                const startMins = startH * 60 + startM;
                const endMins = endH * 60 + endM;
                
                let status = 'Selesai';
                let statusColor = 'bg-gray-100 text-gray-600';
                if (currentMinutes < startMins) {
                   status = 'Akan Datang';
                   statusColor = 'bg-blue-100 text-blue-700';
                } else if (currentMinutes >= startMins && currentMinutes <= endMins) {
                   status = 'Berlangsung';
                   statusColor = 'bg-emerald-100 text-emerald-700';
                }

                return (
                  <div key={index} className="flex flex-col sm:flex-row sm:items-center p-4 bg-gray-50 rounded-xl border border-gray-100 gap-4 hover:bg-white transition-colors">
                    <div className="w-24 text-center sm:border-r border-gray-200 sm:pr-4 shrink-0">
                      <p className="text-sm font-bold text-gray-800">{sched.waktu_mulai}</p>
                      <p className="text-xs text-gray-500">{sched.waktu_selesai}</p>
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-800 text-lg">{sched.nama_pelajaran}</p>
                      <div className="flex items-center gap-4 mt-1">
                        <p className="text-sm text-gray-600 flex items-center gap-1.5 font-medium">
                          <Users size={14} className="text-indigo-400" /> {sched.nama_kelas}
                        </p>
                        {sched.ruangan && (
                          <p className="text-sm text-gray-600 flex items-center gap-1.5 font-medium">
                            <MapPin size={14} className="text-orange-400" /> {sched.ruangan}
                          </p>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className={`px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${statusColor}`}>
                        {status}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Notifikasi / Tugas */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col">
          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-500" />
            Informasi & Tugas
          </h3>
          <div className="flex-1 flex flex-col items-center justify-center min-h-[200px] text-gray-400 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200 p-6">
            <BookOpen size={48} className="mb-4 text-gray-300" />
            <p className="text-sm font-semibold text-gray-600">Fitur Tugas Belum Aktif</p>
            <p className="text-xs mt-2 text-gray-500 leading-relaxed">
              Modul manajemen tugas, penilaian (grading), dan rekapitulasi nilai sedang dalam tahap pengembangan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
