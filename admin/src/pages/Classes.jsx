import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Loader2, ShieldCheck, Search, Edit2, Trash2, Users } from 'lucide-react';

export default function Classes() {
  const { userRole, currentUser } = useAuth();
  const [classes, setClasses] = useState([]);
  
  // Relational data
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [majors, setMajors] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Modal State for Student List
  const [isStudentListModalOpen, setIsStudentListModalOpen] = useState(false);
  const [selectedClassForStudents, setSelectedClassForStudents] = useState(null);
  
  // Form State
  const initialFormState = {
    kode_kelas: '',
    tahun_ajaran: '',
    tingkat: '',
    jurusan: '',
    wali_kelas_id: ''
  };
  const [formData, setFormData] = useState(initialFormState);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Roles to find ID for "guru" and "siswa"
      const roleSnapshot = await getDocs(collection(db, 'role'));
      let guruRoleId = null;
      let siswaRoleId = null;
      roleSnapshot.forEach((doc) => {
        const roleName = doc.data().nama_role?.toLowerCase();
        if (roleName === 'guru') guruRoleId = doc.id;
        if (roleName === 'siswa') siswaRoleId = doc.id;
      });

      // 2. Fetch Teachers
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
          // Only add if status is 'Aktif'
          if (gData.status === 'Aktif') {
            teacherData.push({ id: d.id, ...wData, ...gData });
          }
        });
      }
      setTeachers(teacherData);

      // 3. Fetch Students
      const studentData = [];
      if (siswaRoleId) {
        const dsSnap = await getDocs(collection(db, 'data_siswa'));
        const dsMap = {};
        dsSnap.forEach(d => { dsMap[d.id] = d.data(); });

        const sQuery = query(collection(db, 'user-web'), where('role_id', '==', siswaRoleId));
        const sSnap = await getDocs(sQuery);
        sSnap.forEach(d => {
          const wData = d.data();
          const sData = dsMap[d.id] || {};
          // Only add if status is 'Aktif'
          if (sData.status === 'Aktif') {
            studentData.push({ id: d.id, ...wData, ...sData });
          }
        });
      }
      setStudents(studentData);

      // 4. Fetch Classes
      const cSnap = await getDocs(collection(db, 'kelas'));
      let classData = [];
      cSnap.forEach((doc) => {
        // Derive siswa_ids dynamically from studentData!
        const classStudents = studentData.filter(s => s.kelas_id === doc.id).map(s => s.id);
        classData.push({ id: doc.id, ...doc.data(), siswa_ids: classStudents });
      });

      if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
        // fetch mapel to see which classes this guru teaches
        const mapelQuery = query(collection(db, 'mata_pelajaran'), where('guru_ids', 'array-contains', currentUser.uid));
        const mapelSnap = await getDocs(mapelQuery);
        const taughtClassIds = new Set();
        mapelSnap.forEach(doc => {
            const data = doc.data();
            if (data.kelas_ids && Array.isArray(data.kelas_ids)) {
                data.kelas_ids.forEach(id => taughtClassIds.add(id));
            }
        });
        
        // filter classData: only if they teach it OR they are wali_kelas
        classData = classData.filter(c => taughtClassIds.has(c.id) || c.wali_kelas_id === currentUser.uid);
      }
      setClasses(classData);

      // 4. Fetch Majors
      const mSnap = await getDocs(collection(db, 'jurusan'));
      const majorData = [];
      mSnap.forEach((doc) => {
        majorData.push({ id: doc.id, ...doc.data() });
      });
      majorData.sort((a, b) => (a.nama_jurusan || '').localeCompare(b.nama_jurusan || ''));
      setMajors(majorData);

    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (e) => {
    let value = e.target.value;
    if (e.target.name === 'kode_kelas') {
      value = value.replace(/\D/g, '').slice(0, 3);
    }
    setFormData({
      ...formData,
      [e.target.name]: value
    });
  };

  const openStudentListModal = (cls) => {
    setSelectedClassForStudents(cls);
    setIsStudentListModalOpen(true);
  };

  const openCreateModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setFormData(initialFormState);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const openEditModal = (cls) => {
    setIsEditMode(true);
    setEditingId(cls.id);
    setFormData({
      kode_kelas: cls.kode_kelas || '',
      tahun_ajaran: cls.tahun_ajaran || '',
      tingkat: cls.tingkat || '',
      jurusan: cls.jurusan || '',
      wali_kelas_id: cls.wali_kelas_id || ''
    });
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const handleDelete = async (classId) => {
    if (!window.confirm('Anda yakin ingin menghapus kelas ini? Data siswa di dalamnya tidak akan terhapus, hanya dikeluarkan dari kelas.')) return;
    
    setIsLoading(true);
    try {
      await deleteDoc(doc(db, 'kelas', classId));
      setSuccess('Kelas berhasil dihapus!');
      fetchData();
    } catch (err) {
      console.error(err);
      setError('Gagal menghapus kelas.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.tingkat || !formData.jurusan) {
      setError('Tingkat dan Jurusan wajib diisi.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      if (!isEditMode) {
        // CREATE
        const newClassRef = doc(collection(db, 'kelas'));
        await setDoc(newClassRef, {
          kode_kelas: formData.kode_kelas,
          tahun_ajaran: formData.tahun_ajaran,
          tingkat: formData.tingkat,
          jurusan: formData.jurusan,
          wali_kelas_id: formData.wali_kelas_id
        });

        setSuccess('Kelas berhasil ditambahkan!');
      } else {
        // EDIT
        await updateDoc(doc(db, 'kelas', editingId), {
          kode_kelas: formData.kode_kelas,
          tahun_ajaran: formData.tahun_ajaran,
          tingkat: formData.tingkat,
          jurusan: formData.jurusan,
          wali_kelas_id: formData.wali_kelas_id
        });

        setSuccess('Data kelas berhasil diperbarui!');
      }

      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Error saving class:', err);
      setError('Gagal menyimpan data kelas. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to get teacher name
  const getTeacherName = (teacherId) => {
    if (!teacherId) return <span className="text-gray-400 italic">Belum ditentukan</span>;
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? teacher.nama_user : <span className="text-gray-400 italic">Guru tidak ditemukan</span>;
  };

  if (userRole?.toLowerCase() !== 'admin' && userRole?.toLowerCase() !== 'guru') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin dan Guru yang dapat melihat data kelas.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manajemen Kelas</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data kelas, wali kelas, dan daftar siswa di tiap kelas.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative hidden sm:block">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Cari kelas..." className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20" />
          </div>
          {userRole?.toLowerCase() === 'admin' && (
            <button
              onClick={openCreateModal}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              <Plus size={18} />
              Tambah Kelas
            </button>
          )}
        </div>
      </div>

      {success && (
        <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl border border-emerald-200 flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess('')}><X size={16} /></button>
        </div>
      )}
      {error && !isModalOpen && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')}><X size={16} /></button>
        </div>
      )}

      {/* Classes Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Nama Kelas</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Wali Kelas</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Jumlah Siswa</th>
                {userRole?.toLowerCase() === 'admin' && (
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-gray-400">
                    <Loader2 size={32} className="animate-spin mx-auto mb-3 text-indigo-500" />
                    Memuat data kelas...
                  </td>
                </tr>
              ) : classes.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-gray-400">
                    Belum ada data kelas.
                  </td>
                </tr>
              ) : (
                classes.map((cls) => (
                  <tr key={cls.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600 font-bold border border-purple-100 shrink-0">
                          {cls.tingkat}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-semibold text-gray-900 text-base leading-tight">{cls.tingkat} {cls.jurusan}</span>
                          <span className="text-xs text-gray-500 mt-1">Kode: {cls.kode_kelas || '-'} • TA: {cls.tahun_ajaran || '-'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-700">
                      {getTeacherName(cls.wali_kelas_id)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button 
                        onClick={() => openStudentListModal(cls)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium text-sm transition-colors"
                      >
                        <Users size={14} />
                        {cls.siswa_ids?.length || 0} Siswa
                      </button>
                    </td>
                    {userRole?.toLowerCase() === 'admin' && (
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => openEditModal(cls)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Kelas"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(cls.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Hapus Kelas"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student List Modal */}
      {isStudentListModalOpen && selectedClassForStudents && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Daftar Siswa</h2>
                <p className="text-sm text-gray-500 mt-1">
                  {selectedClassForStudents.tingkat} {selectedClassForStudents.jurusan} ({selectedClassForStudents.kode_kelas || '-'})
                </p>
              </div>
              <button 
                onClick={() => setIsStudentListModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto flex-1">
              {(() => {
                const classStudents = students.filter(s => s.kelas_id === selectedClassForStudents.id);
                if (classStudents.length === 0) {
                  return <div className="text-center py-8 text-gray-500">Belum ada siswa di kelas ini.</div>;
                }
                return (
                  <div className="space-y-2">
                    {classStudents.map(student => (
                      <div key={student.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500 font-bold overflow-hidden shrink-0">
                           {student.foto ? (
                             <img src={student.foto} alt={student.nama_user} className="w-full h-full object-cover" />
                           ) : (
                             student.nama_user?.charAt(0) || 'S'
                           )}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold text-gray-800">{student.nama_user}</span>
                          <span className="text-xs text-gray-500 font-medium">NIS: {student.nis || '-'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">{isEditMode ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              {/* Modal Body (Scrollable) */}
              <div className="p-6 overflow-y-auto flex-1 space-y-6">
                {error && (
                  <div className="p-4 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 flex items-center justify-between">
                    {error}
                    <button type="button" onClick={() => setError('')}><X size={16} /></button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Kode Kelas</label>
                    <input 
                      type="text" 
                      name="kode_kelas" 
                      value={formData.kode_kelas} 
                      onChange={handleInputChange} 
                      placeholder="Contoh: 101" 
                      maxLength="3"
                      pattern="\d{1,3}"
                      title="Masukkan maksimal 3 digit angka"
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Tahun Ajaran *</label>
                    <input 
                      type="text" 
                      name="tahun_ajaran" 
                      required
                      value={formData.tahun_ajaran} 
                      onChange={handleInputChange} 
                      placeholder="Contoh: 2023/2024" 
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Tingkat Kelas *</label>
                    <input 
                      type="text" 
                      name="tingkat" 
                      required 
                      value={formData.tingkat} 
                      onChange={handleInputChange} 
                      placeholder="Contoh: X, 11, Kelas A" 
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">Jurusan *</label>
                    <select 
                      name="jurusan" 
                      value={formData.jurusan} 
                      onChange={handleInputChange} 
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white"
                    >
                      <option value="">-- Pilih Jurusan --</option>
                      {majors.map(m => (
                         <option key={m.id} value={m.nama_jurusan}>{m.nama_jurusan}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">Wali Kelas</label>
                  <select 
                    name="wali_kelas_id" 
                    value={formData.wali_kelas_id} 
                    onChange={handleInputChange} 
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white"
                  >
                    <option value="">-- Pilih Wali Kelas --</option>
                    {teachers.map(teacher => (
                      <option key={teacher.id} value={teacher.id}>{teacher.nama_user}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Modal Footer (Sticky) */}
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-3 shrink-0 rounded-b-2xl">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-70 flex justify-center items-center gap-2 min-w-[160px] shadow-sm"
                >
                  {isSubmitting ? (
                    <><Loader2 size={18} className="animate-spin" /> Menyimpan...</>
                  ) : (
                    isEditMode ? 'Simpan Perubahan' : 'Tambah Kelas'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
