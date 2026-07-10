import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, query, where, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { CheckCircle2, Edit2, Loader2, Save, UserCheck, X, ClipboardList } from 'lucide-react';

export default function Penilaian() {
  const { userRole, currentUser } = useAuth();
  
  // Data States
  const [classes, setClasses] = useState([]);
  const [mapels, setMapels] = useState([]);
  const [students, setStudents] = useState([]);
  const [penilaianData, setPenilaianData] = useState([]);
  
  // UI States
  const [isLoading, setIsLoading] = useState(true);
  const [savingMapel, setSavingMapel] = useState(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Form States
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  
  // grades = { mapel_id_1: { tugas: 0, uts: 0, ... }, mapel_id_2: { ... } }
  const [grades, setGrades] = useState({});

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Classes
      const cSnap = await getDocs(collection(db, 'kelas'));
      const classList = [];
      cSnap.forEach(doc => classList.push({ id: doc.id, ...doc.data() }));
      setClasses(classList);

      // 2. Fetch Mapels (Filter if Guru)
      let mapelQuery = collection(db, 'mata_pelajaran');
      if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
        mapelQuery = query(collection(db, 'mata_pelajaran'), where('guru_ids', 'array-contains', currentUser.uid));
      }
      const mSnap = await getDocs(mapelQuery);
      const mapelList = [];
      mSnap.forEach(doc => mapelList.push({ id: doc.id, ...doc.data() }));
      setMapels(mapelList);

      // 3. Fetch All Students (we will filter them locally based on class)
      const sSnap = await getDocs(collection(db, 'data_siswa'));
      const studentList = [];
      sSnap.forEach(doc => studentList.push({ id: doc.id, ...doc.data() }));
      setStudents(studentList);

      // 4. Fetch Penilaian (for this guru)
      let pQuery = collection(db, 'penilaian');
      if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
        pQuery = query(collection(db, 'penilaian'), where('guru_id', '==', currentUser.uid));
      }
      const pSnap = await getDocs(pQuery);
      const pList = [];
      pSnap.forEach(doc => pList.push({ id: doc.id, ...doc.data() }));
      setPenilaianData(pList);
      
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userRole, currentUser]);

  // Derived Data
  // Active classes are classes where the teacher teaches at least one mapel
  const activeClassIds = new Set();
  mapels.forEach(m => {
    if (m.kelas_ids) m.kelas_ids.forEach(cid => activeClassIds.add(cid));
  });
  const availableClasses = classes.filter(c => activeClassIds.has(c.id));

  // Mapels for the selected class
  const classMapels = mapels.filter(m => m.kelas_ids && m.kelas_ids.includes(selectedClassId));
  
  // Students for the selected class based on kelas.siswa_ids
  const selectedClassData = classes.find(c => c.id === selectedClassId);
  const classStudents = students.filter(s => selectedClassData?.siswa_ids?.includes(s.id));
  
  const isMapelComplete = (gradesObj, mapelId) => {
    const mGrades = gradesObj?.[mapelId];
    if (!mGrades) return false;
    return mGrades.tugas !== '' && 
           mGrades.uts !== '' && 
           mGrades.uas !== '' && 
           mGrades.praktikum !== '' && 
           mGrades.sikap !== '';
  };

  const isStudentComplete = (studentId) => {
    const existingRecord = penilaianData.find(p => p.siswa_id === studentId && p.kelas_id === selectedClassId);
    if (!existingRecord || !existingRecord.nilai) return false;
    return classMapels.length > 0 && classMapels.every(m => isMapelComplete(existingRecord.nilai, m.id));
  };

  // Graded Students for the selected class (Only those with all mapels complete)
  const gradedStudentIds = classStudents
    .filter(s => isStudentComplete(s.id))
    .map(s => s.id);
    
  const ungradedStudents = classStudents.filter(s => !gradedStudentIds.includes(s.id));
  const gradedStudents = classStudents.filter(s => gradedStudentIds.includes(s.id));

  // Handle class selection change
  useEffect(() => {
    setSelectedStudentId('');
    setGrades({});
    setSuccess('');
    setError('');
  }, [selectedClassId]);

  // Handle student selection change (init grades)
  useEffect(() => {
    if (selectedStudentId) {
      // Check if this student already has grades (Edit mode)
      const existingRecord = penilaianData.find(p => p.siswa_id === selectedStudentId && p.kelas_id === selectedClassId);
      
      if (existingRecord && existingRecord.nilai) {
        setGrades(existingRecord.nilai);
      } else {
        // Init empty grades for all mapels
        const initGrades = {};
        classMapels.forEach(m => {
          initGrades[m.id] = { tugas: '', uts: '', uas: '', praktikum: '', sikap: 'Baik' };
        });
        setGrades(initGrades);
      }
    } else {
      setGrades({});
    }
  }, [selectedStudentId, classMapels.length]);

  const handleGradeChange = (mapelId, field, value) => {
    setGrades(prev => ({
      ...prev,
      [mapelId]: {
        ...prev[mapelId],
        [field]: value
      }
    }));
  };

  const handleSaveMapel = async (mapelId) => {
    if (!selectedClassId || !selectedStudentId) {
      setError('Pilih kelas dan siswa terlebih dahulu.');
      return;
    }
    
    setSavingMapel(mapelId);
    setError('');
    setSuccess('');
    
    try {
      const docId = `${currentUser.uid}_${selectedClassId}_${selectedStudentId}`;
      const docRef = doc(db, 'penilaian', docId);
      
      const saveData = {
        guru_id: currentUser.uid,
        kelas_id: selectedClassId,
        siswa_id: selectedStudentId,
        nilai: grades,
        tanggal_input: serverTimestamp()
      };
      
      await setDoc(docRef, saveData, { merge: true });
      
      // Check if all mapels are now complete
      const isNowComplete = classMapels.every(m => isMapelComplete(grades, m.id));
      
      if (isNowComplete) {
         setSuccess('Semua mapel selesai diinput! Siswa dipindahkan ke daftar Selesai.');
         setSelectedStudentId(''); // Reset to move them entirely out of the form
      } else {
         setSuccess(`Nilai ${classMapels.find(m => m.id === mapelId)?.nama_pelajaran} berhasil disimpan.`);
      }
      
      setPenilaianData(prev => {
        const filtered = prev.filter(p => p.id !== docId);
        return [...filtered, { id: docId, ...saveData }];
      });
      
    } catch (err) {
      console.error(err);
      setError('Gagal menyimpan nilai.');
    } finally {
      setSavingMapel(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 size={32} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Input Penilaian</h1>
        <p className="text-sm text-slate-500 mt-1">Berikan nilai Tugas, UTS, UAS, Praktikum, dan Sikap pada siswa.</p>
      </div>

      {success && (
        <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl border border-emerald-200 flex items-center justify-between shadow-sm animate-in zoom-in-95">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={20} className="text-emerald-500" />
            <span className="font-medium">{success}</span>
          </div>
          <button onClick={() => setSuccess('')} className="p-1 hover:bg-emerald-100 rounded-lg transition-colors"><X size={16} /></button>
        </div>
      )}
      
      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 flex items-center justify-between shadow-sm">
          <span>{error}</span>
          <button onClick={() => setError('')}><X size={16} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* KOLOM KIRI (INPUT) */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-gray-50/50">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2 mb-4">
              <Edit2 size={18} className="text-indigo-600" />
              Formulir Nilai
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Pilih Kelas</label>
                <select 
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white font-medium"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {availableClasses.map(c => (
                    <option key={c.id} value={c.id}>{c.tingkat} {c.jurusan} ({c.kode_kelas})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Pilih Siswa</label>
                <select 
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  disabled={!selectedClassId}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white font-medium disabled:bg-gray-100 disabled:text-gray-400"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {/* If we are editing a graded student, show their name specifically */}
                  {selectedStudentId && gradedStudentIds.includes(selectedStudentId) && (
                     <option value={selectedStudentId}>
                       {students.find(s => s.id === selectedStudentId)?.nama_siswa || students.find(s => s.id === selectedStudentId)?.nama_user} (Edit)
                     </option>
                  )}
                  {ungradedStudents.map(s => (
                    <option key={s.id} value={s.id}>{s.nama_siswa || s.nama_user || s.nama || 'Siswa (Tanpa Nama)'}</option>
                  ))}
                </select>
                {selectedClassId && (
                  <p className="text-xs text-slate-500 mt-1 font-medium">
                    {ungradedStudents.length} siswa tersedia untuk dinilai (dari total {classStudents.length} siswa di kelas ini).
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="p-6">
            {!selectedStudentId ? (
              <div className="text-center py-12 text-gray-400">
                <ClipboardList size={48} className="mx-auto mb-3 opacity-20" />
                <p>Pilih kelas dan siswa untuk mulai menginput nilai.</p>
              </div>
            ) : classMapels.length === 0 ? (
              <div className="text-center py-12 text-amber-600 bg-amber-50 rounded-xl border border-amber-100">
                <p className="font-medium">Anda tidak mengajar mapel apapun di kelas ini.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {classMapels.map(mapel => (
                  <div key={mapel.id} className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                    <div className="px-5 py-3 bg-indigo-50/50 border-b border-gray-200">
                      <h3 className="font-bold text-indigo-900">{mapel.nama_pelajaran}</h3>
                    </div>
                    
                    <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                      {['tugas', 'uts', 'uas', 'praktikum'].map((field) => (
                        <div key={field} className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">{field}</label>
                          <input 
                            type="number" 
                            min="0" max="100"
                            placeholder="0-100"
                            value={grades[mapel.id]?.[field] || ''}
                            onChange={(e) => handleGradeChange(mapel.id, field, e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 focus:outline-none transition-all"
                          />
                        </div>
                      ))}
                      
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">Sikap</label>
                        <select 
                          value={grades[mapel.id]?.sikap || 'Baik'}
                          onChange={(e) => handleGradeChange(mapel.id, 'sikap', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 focus:outline-none bg-white transition-all"
                        >
                          <option value="Sangat Baik">Sangat Baik</option>
                          <option value="Baik">Baik</option>
                          <option value="Cukup">Cukup</option>
                          <option value="Kurang">Kurang</option>
                        </select>
                      </div>
                      <div className="col-span-2 sm:col-span-3 lg:col-span-5 flex justify-end mt-2 pt-4 border-t border-gray-100">
                        <button
                          onClick={() => handleSaveMapel(mapel.id)}
                          disabled={savingMapel === mapel.id}
                          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg font-semibold transition-all disabled:opacity-70 text-sm shadow-sm"
                        >
                          {savingMapel === mapel.id ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                          Simpan {mapel.nama_pelajaran}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* KOLOM KANAN (DAFTAR SELESAI) */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col h-[600px]">
          <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-600" />
              Selesai Dinilai
            </h2>
            <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full">
              {gradedStudents.length} Siswa
            </span>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {!selectedClassId ? (
              <div className="text-center text-sm text-gray-400 py-8">Pilih kelas terlebih dahulu.</div>
            ) : gradedStudents.length === 0 ? (
              <div className="text-center text-sm text-gray-400 py-8">Belum ada siswa yang dinilai di kelas ini.</div>
            ) : (
              gradedStudents.map(student => (
                <div key={student.id} className="flex items-center justify-between p-3 bg-gray-50 hover:bg-indigo-50/50 rounded-xl border border-gray-100 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                       <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold overflow-hidden border border-indigo-200">
                         {student.foto ? (
                           <img src={student.foto} alt={student.nama_user} className="w-full h-full object-cover" />
                         ) : (
                           student.nama_user?.charAt(0) || 'S'
                         )}
                       </div>
                       <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                         <CheckCircle2 size={14} className="text-emerald-500" fill="currentColor" />
                       </div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-gray-900 leading-tight">{student.nama_siswa || student.nama_user || student.nama || 'Tanpa Nama'}</span>
                      <span className="text-xs font-medium text-gray-500">NIS: {student.nis || '-'}</span>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => setSelectedStudentId(student.id)}
                    className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-all opacity-0 group-hover:opacity-100 shadow-sm"
                    title="Edit Nilai"
                  >
                    <Edit2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
