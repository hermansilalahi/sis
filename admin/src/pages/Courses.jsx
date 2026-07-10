import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Loader2, ShieldCheck, Search, Edit2, Trash2, BookOpen, Users } from 'lucide-react';

export default function Courses() {
  const { userRole, currentUser } = useAuth();
  const [courses, setCourses] = useState([]);
  const [activeTeachers, setActiveTeachers] = useState([]);
  const [majors, setMajors] = useState([]);
  const [classes, setClasses] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  // Form State
  const initialFormState = {
    nama_pelajaran: '',
    kkm: '',
    guru_ids: [],
    jurusan_ids: [],
    kelas_ids: []
  };
  const [formData, setFormData] = useState(initialFormState);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch active teachers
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
      setActiveTeachers(teacherData);

      // 2. Fetch Majors
      const mSnap = await getDocs(collection(db, 'jurusan'));
      const majorData = [];
      mSnap.forEach((doc) => {
        majorData.push({ id: doc.id, ...doc.data() });
      });
      majorData.sort((a, b) => (a.nama_jurusan || '').localeCompare(b.nama_jurusan || ''));
      setMajors(majorData);

      // 3. Fetch Classes
      const classSnap = await getDocs(collection(db, 'kelas'));
      const classData = [];
      classSnap.forEach((doc) => {
        classData.push({ id: doc.id, ...doc.data() });
      });
      classData.sort((a, b) => {
         if (a.tingkat !== b.tingkat) return (a.tingkat || '').localeCompare(b.tingkat || '');
         return (a.kode_kelas || '').localeCompare(b.kode_kelas || '');
      });
      setClasses(classData);

      // 4. Fetch Courses
      const cSnap = await getDocs(collection(db, 'mata_pelajaran'));
      let courseData = [];
      cSnap.forEach((doc) => {
        courseData.push({ id: doc.id, ...doc.data() });
      });
      if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
         courseData = courseData.filter(c => c.guru_ids && c.guru_ids.includes(currentUser.uid));
      }
      setCourses(courseData);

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
    if (e.target.name === 'kkm') {
      value = value.replace(/\D/g, '').slice(0, 3); // max 3 digits
    }
    setFormData({
      ...formData,
      [e.target.name]: value
    });
  };

  const toggleTeacher = (teacherId) => {
    setFormData(prev => {
      const isSelected = prev.guru_ids.includes(teacherId);
      if (isSelected) {
        return { ...prev, guru_ids: prev.guru_ids.filter(id => id !== teacherId) };
      } else {
        return { ...prev, guru_ids: [...prev.guru_ids, teacherId] };
      }
    });
  };

  const toggleMajor = (majorId) => {
    setFormData(prev => {
      const isSelected = (prev.jurusan_ids || []).includes(majorId);
      if (isSelected) {
        return { ...prev, jurusan_ids: prev.jurusan_ids.filter(id => id !== majorId) };
      } else {
        return { ...prev, jurusan_ids: [...(prev.jurusan_ids || []), majorId] };
      }
    });
  };

  const toggleClass = (classId) => {
    setFormData(prev => {
      const isSelected = (prev.kelas_ids || []).includes(classId);
      if (isSelected) {
        return { ...prev, kelas_ids: prev.kelas_ids.filter(id => id !== classId) };
      } else {
        return { ...prev, kelas_ids: [...(prev.kelas_ids || []), classId] };
      }
    });
  };

  const openCreateModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setFormData(initialFormState);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const openEditModal = (course) => {
    setIsEditMode(true);
    setEditingId(course.id);
    setFormData({
      nama_pelajaran: course.nama_pelajaran || '',
      kkm: course.kkm || '',
      guru_ids: course.guru_ids || [],
      jurusan_ids: course.jurusan_ids || [],
      kelas_ids: course.kelas_ids || []
    });
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const handleDelete = async (courseId) => {
    if (!window.confirm('Anda yakin ingin menghapus mata pelajaran ini?')) return;
    
    setIsLoading(true);
    try {
      await deleteDoc(doc(db, 'mata_pelajaran', courseId));
      setSuccess('Mata pelajaran berhasil dihapus!');
      fetchData();
    } catch (err) {
      console.error(err);
      setError('Gagal menghapus mata pelajaran.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nama_pelajaran || !formData.kkm) {
      setError('Nama mata pelajaran dan KKM wajib diisi.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      if (!isEditMode) {
        // CREATE
        const newCourseRef = doc(collection(db, 'mata_pelajaran'));
        await setDoc(newCourseRef, {
          nama_pelajaran: formData.nama_pelajaran,
          kkm: Number(formData.kkm),
          guru_ids: formData.guru_ids,
          jurusan_ids: formData.jurusan_ids,
          kelas_ids: formData.kelas_ids
        });
        setSuccess('Mata pelajaran berhasil ditambahkan!');
      } else {
        // EDIT
        await updateDoc(doc(db, 'mata_pelajaran', editingId), {
          nama_pelajaran: formData.nama_pelajaran,
          kkm: Number(formData.kkm),
          guru_ids: formData.guru_ids,
          jurusan_ids: formData.jurusan_ids,
          kelas_ids: formData.kelas_ids
        });
        setSuccess('Data mata pelajaran berhasil diperbarui!');
      }

      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Error saving course:', err);
      setError('Gagal menyimpan data mata pelajaran. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getMajorsForCourse = (course) => {
    if (!course.jurusan_ids || course.jurusan_ids.length === 0) return '-';
    return course.jurusan_ids
      .map(id => majors.find(m => m.id === id)?.nama_jurusan)
      .filter(Boolean)
      .join(', ');
  };

  const getClassesForCourse = (course) => {
    if (!course.kelas_ids || course.kelas_ids.length === 0) return '-';
    const courseClasses = course.kelas_ids
      .map(id => classes.find(c => c.id === id))
      .filter(Boolean);
    
    if (courseClasses.length === 0) return '-';
    return courseClasses.map(c => `${c.tingkat} ${c.jurusan} ${c.kode_kelas}`).join(', ');
  };

  if (userRole?.toLowerCase() !== 'admin' && userRole?.toLowerCase() !== 'guru') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin dan Guru yang dapat melihat data mata pelajaran.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mata Pelajaran</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data mata pelajaran, KKM, dan guru pengampu.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative hidden sm:block">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Cari mata pelajaran..." className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20" />
          </div>
          {userRole?.toLowerCase() === 'admin' && (
            <button
              onClick={openCreateModal}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              <Plus size={18} />
              Tambah Mapel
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

      {/* Courses Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Mata Pelajaran</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Jurusan</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Kelas</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">KKM</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Guru Pengampu</th>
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
                    Memuat data...
                  </td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-gray-400">
                    Belum ada data mata pelajaran.
                  </td>
                </tr>
              ) : (
                courses.map((course) => (
                  <tr key={course.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600 font-bold border border-orange-100 shrink-0">
                          <BookOpen size={20} />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-semibold text-gray-900 text-base leading-tight">{course.nama_pelajaran}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {getMajorsForCourse(course)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {getClassesForCourse(course)}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-700">
                      {course.kkm || '-'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-medium text-sm">
                        <Users size={14} />
                        {course.guru_ids?.length || 0} Guru
                      </div>
                    </td>
                    {userRole?.toLowerCase() === 'admin' && (
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => openEditModal(course)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Mata Pelajaran"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(course.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Hapus Mata Pelajaran"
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

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">{isEditMode ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}</h2>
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
                    <label className="text-sm font-medium text-gray-700">Nama Mata Pelajaran *</label>
                    <input 
                      type="text" 
                      name="nama_pelajaran" 
                      required 
                      value={formData.nama_pelajaran} 
                      onChange={handleInputChange} 
                      placeholder="Contoh: Matematika" 
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-gray-700">KKM (Kriteria Ketuntasan Minimal) *</label>
                    <input 
                      type="text" 
                      name="kkm" 
                      required 
                      value={formData.kkm} 
                      onChange={handleInputChange} 
                      placeholder="Contoh: 75" 
                      className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Jurusan Selection */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700">Tautkan ke Jurusan</label>
                      <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-1 rounded-md">
                        Terpilih: {formData.jurusan_ids.length} Jurusan
                      </span>
                    </div>
                    <div className="border border-gray-200 rounded-xl max-h-48 overflow-y-auto bg-gray-50 p-2 divide-y divide-gray-100">
                      {majors.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-500">Belum ada data jurusan.</div>
                      ) : (
                        majors.map(major => {
                          const isChecked = formData.jurusan_ids.includes(major.id);
                          return (
                            <label key={major.id} className="flex items-center gap-3 p-3 hover:bg-white rounded-lg cursor-pointer transition-colors">
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                onChange={() => toggleMajor(major.id)} 
                                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-600 focus:ring-2" 
                              />
                              <span className="text-sm font-medium text-gray-800">{major.nama_jurusan}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Kelas Selection */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-gray-700">Kelas yang Dituju</label>
                      <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md">
                        Terpilih: {formData.kelas_ids.length} Kelas
                      </span>
                    </div>
                    <div className="border border-gray-200 rounded-xl max-h-48 overflow-y-auto bg-gray-50 p-2 divide-y divide-gray-100">
                      {formData.jurusan_ids.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-500 italic">Pilih jurusan terlebih dahulu untuk menampilkan kelas.</div>
                      ) : (() => {
                        // Filter classes based on selected majors
                        const selectedMajorNames = formData.jurusan_ids.map(id => majors.find(m => m.id === id)?.nama_jurusan).filter(Boolean);
                        const availableClasses = classes.filter(c => selectedMajorNames.includes(c.jurusan));

                        if (availableClasses.length === 0) {
                           return <div className="p-4 text-center text-sm text-gray-500">Belum ada kelas terdaftar di jurusan ini.</div>;
                        }

                        return availableClasses.map(cls => {
                          const isChecked = formData.kelas_ids.includes(cls.id);
                          return (
                            <label key={cls.id} className="flex items-center gap-3 p-3 hover:bg-white rounded-lg cursor-pointer transition-colors">
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                onChange={() => toggleClass(cls.id)} 
                                className="w-4 h-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-600 focus:ring-2" 
                              />
                              <span className="text-sm font-medium text-gray-800">
                                {cls.tingkat} {cls.jurusan} {cls.kode_kelas}
                              </span>
                            </label>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>

                {/* Guru Selection */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-gray-700">Guru Pengampu</label>
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-md">
                      Terpilih: {formData.guru_ids.length} Guru
                    </span>
                  </div>
                  <div className="border border-gray-200 rounded-xl max-h-48 overflow-y-auto bg-gray-50 p-2 divide-y divide-gray-100">
                      {activeTeachers.length === 0 ? (
                        <div className="p-4 text-center text-sm text-gray-500">Belum ada data guru aktif.</div>
                      ) : (
                        activeTeachers.map(teacher => {
                          const isChecked = formData.guru_ids.includes(teacher.id);
                          return (
                            <label key={teacher.id} className="flex items-center gap-3 p-3 hover:bg-white rounded-lg cursor-pointer transition-colors">
                              <input 
                                type="checkbox" 
                                checked={isChecked} 
                                onChange={() => toggleTeacher(teacher.id)} 
                                className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-600 focus:ring-2" 
                              />
                              <div className="flex items-center gap-3">
                                 <div className="w-8 h-8 rounded-full bg-indigo-100 overflow-hidden">
                                    {teacher.foto ? (
                                       <img src={teacher.foto} alt="Foto" className="w-full h-full object-cover"/>
                                    ) : (
                                       <div className="w-full h-full flex items-center justify-center text-indigo-500 font-bold text-xs">{teacher.nama_user?.charAt(0) || 'G'}</div>
                                    )}
                                 </div>
                                 <div className="flex flex-col">
                                   <span className="text-sm font-medium text-gray-800">{teacher.nama_user}</span>
                                   <span className="text-xs text-gray-500">NIP: {teacher.nip || '-'}</span>
                                 </div>
                              </div>
                            </label>
                          );
                        })
                      )}
                    </div>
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
                    isEditMode ? 'Simpan Perubahan' : 'Tambah Mapel'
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
