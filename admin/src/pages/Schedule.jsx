import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Loader2, ShieldCheck, Save, Clock, BookOpen, Users, MapPin, AlignLeft } from 'lucide-react';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const TIME_SLOTS = [
  { id: '07:30-07:45', start: '07:30', end: '07:45', type: 'manual', label: '07.30 - 07.45' },
  { id: '07:45-08:15', start: '07:45', end: '08:15', type: 'mapel', label: '07.45 - 08.15' },
  { id: '08:15-09:15', start: '08:15', end: '09:15', type: 'mapel', label: '08.15 - 09.15' },
  { id: '09:15-09:45', start: '09:15', end: '09:45', type: 'static', label: '09.15 - 09.45', defaultText: 'Istirahat' },
  { id: '09:45-10:15', start: '09:45', end: '10:15', type: 'mapel', label: '09.45 - 10.15' },
  { id: '10:15-10:30', start: '10:15', end: '10:30', type: 'mapel', label: '10.15 - 10.30' },
  { id: '10:30-11:00', start: '10:30', end: '11:00', type: 'static', label: '10.30 - 11.00', defaultText: 'Penutup & Persiapan Pulang' }
];

export default function Schedule() {
  const { userRole, currentUser } = useAuth();
  
  const [classes, setClasses] = useState([]);
  const [majors, setMajors] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [rooms, setRooms] = useState([]);
  
  const [selectedMajorId, setSelectedMajorId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [grid, setGrid] = useState({}); // { [day]: { [timeSlotId]: { text, mata_pelajaran_id, guru_id, ruangan } } }
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // 1. Fetch Master Data
  const fetchBaseData = async () => {
    setIsLoading(true);
    try {
      // Classes
      const cSnap = await getDocs(collection(db, 'kelas'));
      const classData = [];
      cSnap.forEach((doc) => classData.push({ id: doc.id, ...doc.data() }));
      classData.sort((a, b) => {
         if (a.tingkat !== b.tingkat) return (a.tingkat || '').localeCompare(b.tingkat || '');
         return (a.kode_kelas || '').localeCompare(b.kode_kelas || '');
      });
      setClasses(classData);

      // Majors
      const mSnap = await getDocs(collection(db, 'jurusan'));
      const majorData = [];
      mSnap.forEach((doc) => majorData.push({ id: doc.id, ...doc.data() }));
      majorData.sort((a, b) => (a.nama_jurusan || '').localeCompare(b.nama_jurusan || ''));
      setMajors(majorData);

      // Subjects
      const sSnap = await getDocs(collection(db, 'mata_pelajaran'));
      const subjectData = [];
      sSnap.forEach((doc) => subjectData.push({ id: doc.id, ...doc.data() }));
      subjectData.sort((a, b) => (a.nama_pelajaran || '').localeCompare(b.nama_pelajaran || ''));
      setSubjects(subjectData);

      // Teachers
      const roleSnapshot = await getDocs(collection(db, 'role'));
      let guruRoleId = null;
      roleSnapshot.forEach((doc) => {
        if (doc.data().nama_role?.toLowerCase() === 'guru') guruRoleId = doc.id;
      });

      const teacherData = [];
      if (guruRoleId) {
        const dgSnap = await getDocs(collection(db, 'data_guru'));
        const dgMap = {};
        dgSnap.forEach(d => { dgMap[d.id] = d.data(); });

        const tQuery = query(collection(db, 'user-web'), where('role_id', '==', guruRoleId));
        const tSnap = await getDocs(tQuery);
        tSnap.forEach(d => {
          const wData = d.data();
          const gData = dgMap[d.id] || {};
          if (gData.status === 'Aktif') {
            teacherData.push({ id: d.id, ...wData, ...gData });
          }
        });
      }
      setTeachers(teacherData);

      // Rooms
      const rSnap = await getDocs(collection(db, 'ruangan'));
      const roomData = [];
      rSnap.forEach((doc) => roomData.push({ id: doc.id, ...doc.data() }));
      roomData.sort((a, b) => (a.nama_ruangan || '').localeCompare(b.nama_ruangan || ''));
      setRooms(roomData);

    } catch (err) {
      console.error('Error fetching base data:', err);
      setError('Gagal memuat data master.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBaseData();
  }, []);

  // 2. Fetch Schedule for Selected Class
  const fetchClassSchedule = async (classId) => {
    if (!classId) {
      setGrid({});
      return;
    }
    
    setIsLoading(true);
    setError('');
    setSuccess('');
    
    try {
      const schedQuery = query(collection(db, 'jadwal'), where('kelas_id', '==', classId));
      const schedSnap = await getDocs(schedQuery);
      
      const newGrid = {};
      DAYS.forEach(day => {
        newGrid[day] = {};
        TIME_SLOTS.forEach(slot => {
           if (slot.type === 'static') {
              newGrid[day][slot.id] = { text: slot.defaultText };
           } else {
              newGrid[day][slot.id] = {};
           }
        });
      });

      schedSnap.forEach((doc) => {
        const data = doc.data();
        const slotId = `${data.waktu_mulai}-${data.waktu_selesai}`;
        
        if (newGrid[data.hari] && newGrid[data.hari][slotId]) {
           newGrid[data.hari][slotId] = {
             text: data.text || '',
             mata_pelajaran_id: data.mata_pelajaran_id || '',
             guru_id: data.guru_id || '',
             ruangan: data.ruangan || ''
           };
        }
      });
      
      setGrid(newGrid);
    } catch (err) {
      console.error('Error fetching schedule:', err);
      setError('Gagal memuat jadwal kelas ini.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userRole?.toLowerCase() === 'admin') {
      fetchClassSchedule(selectedClassId);
    }
  }, [selectedClassId, userRole]);

  // 3. Fetch Schedule for Guru
  const fetchGuruSchedule = async (guruId) => {
    if (!guruId) return;
    setIsLoading(true);
    setError('');
    
    try {
      const schedQuery = query(collection(db, 'jadwal'), where('guru_id', '==', guruId));
      const schedSnap = await getDocs(schedQuery);
      
      const newGrid = {};
      DAYS.forEach(day => {
        newGrid[day] = {};
        TIME_SLOTS.forEach(slot => {
           if (slot.type === 'static') {
              newGrid[day][slot.id] = { text: slot.defaultText };
           } else {
              newGrid[day][slot.id] = {};
           }
        });
      });

      schedSnap.forEach((doc) => {
        const data = doc.data();
        const slotId = `${data.waktu_mulai}-${data.waktu_selesai}`;
        
        if (newGrid[data.hari] && newGrid[data.hari][slotId]) {
           newGrid[data.hari][slotId] = {
             text: data.text || '',
             mata_pelajaran_id: data.mata_pelajaran_id || '',
             guru_id: data.guru_id || '',
             ruangan: data.ruangan || '',
             kelas_id: data.kelas_id || ''
           };
        }
      });
      
      setGrid(newGrid);
    } catch (err) {
      console.error('Error fetching guru schedule:', err);
      setError('Gagal memuat jadwal Anda.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
       fetchGuruSchedule(currentUser.uid);
    }
  }, [userRole, currentUser]);

  // Handlers
  const handleCellChange = (day, slotId, field, value) => {
    setGrid(prev => {
      const newGrid = { ...prev };
      const cellData = { ...newGrid[day][slotId] };
      
      cellData[field] = value;
      
      // Auto-reset guru if mapel changes
      if (field === 'mata_pelajaran_id') {
         cellData.guru_id = '';
      }
      
      newGrid[day][slotId] = cellData;
      return newGrid;
    });
  };

  const getEligibleTeachers = (mapelId) => {
    if (!mapelId) return [];
    const selectedSubject = subjects.find(s => s.id === mapelId);
    if (!selectedSubject || !selectedSubject.guru_ids) return [];
    return teachers.filter(t => selectedSubject.guru_ids.includes(t.id));
  };

  const handleSave = async () => {
    if (!selectedClassId) return;
    
    setIsSaving(true);
    setError('');
    setSuccess('');
    
    try {
      const batch = writeBatch(db);
      
      // 1. Delete existing schedules for this class
      const schedQuery = query(collection(db, 'jadwal'), where('kelas_id', '==', selectedClassId));
      const schedSnap = await getDocs(schedQuery);
      schedSnap.forEach((docSnapshot) => {
        batch.delete(docSnapshot.ref);
      });
      
      // 2. Insert new schedules from grid
      DAYS.forEach(day => {
        TIME_SLOTS.forEach(slot => {
          const cellData = grid[day][slot.id] || {};
          
          let isValid = false;
          if (slot.type === 'manual' && cellData.text?.trim()) isValid = true;
          if (slot.type === 'static' && cellData.text) isValid = true;
          if (slot.type === 'mapel' && cellData.mata_pelajaran_id && cellData.guru_id) isValid = true;
          
          if (isValid) {
            const newDocRef = doc(collection(db, 'jadwal'));
            batch.set(newDocRef, {
              kelas_id: selectedClassId,
              hari: day,
              waktu_mulai: slot.start,
              waktu_selesai: slot.end,
              type: slot.type,
              text: cellData.text || '',
              mata_pelajaran_id: cellData.mata_pelajaran_id || '',
              guru_id: cellData.guru_id || '',
              ruangan: cellData.ruangan || ''
            });
          }
        });
      });
      
      await batch.commit();
      setSuccess('Jadwal berhasil disimpan secara keseluruhan!');
      window.alert('Jadwal kelas ini berhasil disimpan!');
      
      // Hide success message after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error saving grid:', err);
      setError('Gagal menyimpan jadwal. Silakan coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  // Helper derivations
  const selectedMajor = majors.find(m => m.id === selectedMajorId);
  const availableClasses = selectedMajor 
      ? classes.filter(c => c.jurusan === selectedMajor.nama_jurusan)
      : [];

  const availableSubjects = selectedClassId
      ? subjects.filter(s => s.kelas_ids && s.kelas_ids.includes(selectedClassId))
      : [];

  if (userRole?.toLowerCase() !== 'admin' && userRole?.toLowerCase() !== 'guru') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin dan Guru yang dapat melihat jadwal.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Jadwal Pelajaran</h1>
          <p className="text-sm text-slate-500 mt-1">Susun jadwal dalam format tabel matriks per kelas.</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')}><X size={16} /></button>
        </div>
      )}

      {/* Selectors */}
      {userRole?.toLowerCase() === 'admin' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
             <label className="block text-sm font-semibold text-gray-700 mb-2">1. Pilih Jurusan:</label>
             <select 
               value={selectedMajorId} 
               onChange={(e) => { setSelectedMajorId(e.target.value); setSelectedClassId(''); }} 
               className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white font-medium text-gray-900"
             >
               <option value="">-- Silakan Pilih Jurusan --</option>
               {majors.map(m => (
                  <option key={m.id} value={m.id}>{m.nama_jurusan}</option>
               ))}
             </select>
          </div>
          <div>
             <label className="block text-sm font-semibold text-gray-700 mb-2">2. Pilih Kelas:</label>
             <select 
               value={selectedClassId} 
               onChange={(e) => setSelectedClassId(e.target.value)} 
               disabled={!selectedMajorId}
               className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white font-medium text-gray-900 disabled:bg-gray-50 disabled:text-gray-400"
             >
               <option value="">{selectedMajorId ? '-- Silakan Pilih Kelas --' : 'Pilih Jurusan Dulu'}</option>
               {availableClasses.map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.tingkat} {cls.jurusan} ({cls.kode_kelas})</option>
               ))}
             </select>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400">
          <Loader2 size={40} className="animate-spin text-indigo-500 mb-4" />
          <p>Memuat matriks jadwal...</p>
        </div>
      ) : (userRole?.toLowerCase() === 'admin' && !selectedClassId) ? (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 rounded-3xl bg-gray-50/50">
          <Clock size={48} className="text-gray-300 mb-4" />
          <p className="text-lg font-medium text-gray-500">Pilih kelas di atas untuk mulai menyusun jadwal.</p>
        </div>
      ) : grid['Senin'] ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
               <Clock size={20} className="text-indigo-600" />
               Tabel Jadwal Mingguan {userRole?.toLowerCase() === 'guru' ? 'Anda' : ''}
            </h2>
            {userRole?.toLowerCase() === 'admin' && (
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm disabled:opacity-70"
              >
                {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                Simpan Jadwal Kelas Ini
              </button>
            )}
          </div>
          
          {success && (
            <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl border border-emerald-200 text-sm font-medium animate-in fade-in zoom-in duration-300">
              {success}
            </div>
          )}

          {/* Matrix Grid */}
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider w-32 border-r border-gray-200 sticky left-0 z-10 bg-gray-50">Waktu</th>
                    {DAYS.map(day => (
                      <th key={day} className="px-4 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider min-w-[220px] text-center border-r border-gray-200 last:border-r-0">
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {TIME_SLOTS.map((slot) => (
                    <tr key={slot.id} className="hover:bg-gray-50/30 transition-colors">
                      <td className="px-4 py-4 border-r border-gray-200 sticky left-0 z-10 bg-white">
                        <div className="font-semibold text-gray-800 text-sm">{slot.label}</div>
                      </td>
                      
                      {DAYS.map(day => {
                         const cell = grid[day][slot.id] || {};
                         
                         return (
                           <td key={`${day}-${slot.id}`} className="px-3 py-3 border-r border-gray-200 last:border-r-0 align-top bg-white">
                             {slot.type === 'static' ? (
                               <div className="h-full flex items-center justify-center p-3 bg-gray-50 rounded-xl border border-dashed border-gray-300 text-sm font-medium text-gray-500 italic text-center">
                                 {slot.defaultText}
                               </div>
                             ) : userRole?.toLowerCase() === 'guru' ? (
                               <div className="h-full flex flex-col justify-center p-2 rounded-xl border border-indigo-100 bg-indigo-50/30 min-h-[80px]">
                                 {cell.mata_pelajaran_id ? (
                                   <>
                                     <div className="font-bold text-indigo-700 text-sm mb-1 leading-tight">
                                       {subjects.find(s => s.id === cell.mata_pelajaran_id)?.nama_pelajaran || '-'}
                                     </div>
                                     <div className="text-xs text-gray-600 font-medium">
                                       {(() => {
                                         const c = classes.find(c => c.id === cell.kelas_id);
                                         return c ? `${c.tingkat} ${c.jurusan} ${c.kode_kelas}` : '-';
                                       })()}
                                     </div>
                                     {cell.ruangan && (
                                       <div className="text-xs text-orange-600 flex items-center gap-1 mt-1 font-medium">
                                          <MapPin size={12} /> {cell.ruangan}
                                       </div>
                                     )}
                                   </>
                                 ) : (
                                   <div className="text-gray-400 italic text-xs text-center">- Kosong -</div>
                                 )}
                               </div>
                             ) : slot.type === 'manual' ? (
                               <div className="space-y-1.5">
                                 <div className="relative">
                                    <AlignLeft size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input 
                                      type="text"
                                      placeholder="Kegiatan..."
                                      value={cell.text || ''}
                                      onChange={(e) => handleCellChange(day, slot.id, 'text', e.target.value)}
                                      className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-gray-50 hover:bg-white transition-colors"
                                    />
                                 </div>
                               </div>
                             ) : (
                               <div className="flex flex-col gap-2">
                                 {/* Mapel Dropdown */}
                                 <div className="relative">
                                   <BookOpen size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-indigo-400 pointer-events-none" />
                                   <select
                                     value={cell.mata_pelajaran_id || ''}
                                     onChange={(e) => handleCellChange(day, slot.id, 'mata_pelajaran_id', e.target.value)}
                                     className="w-full pl-8 pr-6 py-1.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-gray-50 hover:bg-white transition-colors appearance-none cursor-pointer"
                                   >
                                     <option value="" className="text-gray-400">-- Pilih Mapel --</option>
                                     {availableSubjects.map(sub => (
                                        <option key={sub.id} value={sub.id}>{sub.nama_pelajaran}</option>
                                     ))}
                                   </select>
                                 </div>
                                 
                                 {/* Guru Dropdown */}
                                 <div className="relative">
                                   <Users size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none" />
                                   <select
                                     value={cell.guru_id || ''}
                                     onChange={(e) => handleCellChange(day, slot.id, 'guru_id', e.target.value)}
                                     disabled={!cell.mata_pelajaran_id}
                                     className="w-full pl-8 pr-6 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-700 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none bg-gray-50 hover:bg-white transition-colors disabled:opacity-50 appearance-none cursor-pointer"
                                   >
                                     <option value="">{cell.mata_pelajaran_id ? '-- Pilih Guru --' : 'Pilih Mapel Dulu'}</option>
                                     {getEligibleTeachers(cell.mata_pelajaran_id).map(t => (
                                        <option key={t.id} value={t.id}>{t.nama_user}</option>
                                     ))}
                                   </select>
                                 </div>

                                 {/* Ruangan Dropdown */}
                                 <div className="relative">
                                   <MapPin size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-orange-400 pointer-events-none" />
                                   <select
                                     value={cell.ruangan || ''}
                                     onChange={(e) => handleCellChange(day, slot.id, 'ruangan', e.target.value)}
                                     className="w-full pl-8 pr-6 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-700 focus:ring-2 focus:ring-orange-600/20 focus:outline-none bg-gray-50 hover:bg-white transition-colors appearance-none cursor-pointer"
                                   >
                                     <option value="">-- Pilih Ruangan --</option>
                                     {rooms.map(room => (
                                        <option key={room.id} value={room.nama_ruangan}>{room.nama_ruangan}</option>
                                     ))}
                                   </select>
                                 </div>
                               </div>
                             )}
                           </td>
                         );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          {userRole?.toLowerCase() === 'admin' && (
            <div className="flex justify-end pt-4">
               <button
                 onClick={handleSave}
                 disabled={isSaving}
                 className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold transition-colors shadow-sm disabled:opacity-70"
               >
                 {isSaving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
                 Simpan Jadwal Kelas Ini
               </button>
            </div>
          )}
        </div>
      ) : (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200 rounded-3xl bg-gray-50/50">
          <Clock size={48} className="text-gray-300 mb-4" />
          <p className="text-lg font-medium text-gray-500">Pilih kelas di atas untuk mulai menyusun jadwal.</p>
        </div>
      )}
    </div>
  );
}
