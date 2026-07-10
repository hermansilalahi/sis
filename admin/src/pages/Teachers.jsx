import React, { useState, useEffect, useRef } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, query, where } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, storage, firebaseConfig } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Loader2, ShieldCheck, Search, Image as ImageIcon, Edit2, Trash2 } from 'lucide-react';

export default function Teachers() {
  const { userRole } = useAuth();
  
  // Data states
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [guruRoleData, setGuruRoleData] = useState(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const fileInputRef = useRef(null);
  
  // Form State
  const initialFormState = {
    nama_user: '',
    email: '',
    password: '',
    nip: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    agama: 'Islam',
    alamat: '',
    no_hp: '',
    status: 'Aktif'
  };
  const [formData, setFormData] = useState(initialFormState);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch role, teachers, subjects, and classes
  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Get the "guru" role ID
      const roleSnapshot = await getDocs(collection(db, 'role'));
      let foundGuruRole = null;
      roleSnapshot.forEach((doc) => {
        if (doc.data().nama_role?.toLowerCase() === 'guru') {
          foundGuruRole = { id: doc.id, nama_role: doc.data().nama_role };
        }
      });
      setGuruRoleData(foundGuruRole);

      // 2. Fetch Subjects (Mata Pelajaran)
      const subjectData = [];
      try {
        const subSnap = await getDocs(collection(db, 'mata_pelajaran'));
        subSnap.forEach(d => subjectData.push({ id: d.id, ...d.data() }));
      } catch (e) {
        // If collection doesn't exist yet, it will just return empty array without crashing
        console.log("Mata pelajaran collection might be empty or missing.", e);
      }
      setSubjects(subjectData);

      // 3. Fetch Classes (to map homeroom teachers)
      const classData = [];
      const classSnap = await getDocs(collection(db, 'kelas'));
      classSnap.forEach(d => classData.push({ id: d.id, ...d.data() }));
      setClasses(classData);

      // 4. Get Teachers
      if (foundGuruRole) {
        // Fetch data_guru for joining
        const dgSnap = await getDocs(collection(db, 'data_guru'));
        const dgMap = {};
        dgSnap.forEach(d => { dgMap[d.id] = d.data(); });

        const q = query(collection(db, 'user-web'), where('role_id', '==', foundGuruRole.id));
        const teacherSnapshot = await getDocs(q);
        const tData = [];
        teacherSnapshot.forEach((doc) => {
          const wData = doc.data();
          const gData = dgMap[doc.id] || {};
          tData.push({ id: doc.id, ...wData, ...gData });
        });
        setTeachers(tData);
      } else {
        setError('Peringatan: Role "guru" belum dibuat di database.');
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data guru.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        setError('Ukuran foto maksimal 2MB');
        return;
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const openCreateModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setFormData(initialFormState);
    setSelectedFile(null);
    setPreviewUrl(null);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const openEditModal = (teacher) => {
    setIsEditMode(true);
    setEditingId(teacher.id);
    setFormData({
      nama_user: teacher.nama_user || '',
      email: teacher.email || '',
      password: '', // Hidden in edit mode
      nip: teacher.nip || '',
      tempat_lahir: teacher.tempat_lahir || '',
      tanggal_lahir: teacher.tanggal_lahir || '',
      agama: teacher.agama || 'Islam',
      alamat: teacher.alamat || '',
      no_hp: teacher.no_hp || '',
      status: teacher.status || 'Aktif'
    });
    setSelectedFile(null);
    setPreviewUrl(teacher.foto || null);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const handleDelete = async (teacherId, fotoUrl) => {
    if (!window.confirm('Anda yakin ingin menghapus data guru ini? Akun auth guru mungkin masih tersisa.')) return;
    
    setIsLoading(true);
    try {
      // Periksa apakah guru ini masih menjadi wali kelas
      const homeroomClass = classes.find(c => c.wali_kelas_id === teacherId);
      if (homeroomClass) {
        alert(`Gagal menghapus: Guru ini masih terdaftar sebagai Wali Kelas ${homeroomClass.tingkat} ${homeroomClass.jurusan}. Silakan ubah data kelas tersebut terlebih dahulu.`);
        setIsLoading(false);
        return;
      }

      await deleteDoc(doc(db, 'user-web', teacherId));
      await deleteDoc(doc(db, 'data_guru', teacherId));
      
      // Delete photo if it exists and is from firebase storage
      if (fotoUrl && fotoUrl.includes('firebasestorage')) {
        try {
          const photoRef = ref(storage, `teachers/${teacherId}`);
          await deleteObject(photoRef);
        } catch (e) {
          console.error("Failed to delete photo from storage", e);
        }
      }
      
      setSuccess('Guru berhasil dihapus!');
      fetchData();
    } catch (err) {
      console.error(err);
      setError('Gagal menghapus guru.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!guruRoleData) {
      setError('Sistem tidak menemukan ID Role Guru. Buat Role terlebih dahulu.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      let finalUid = editingId;
      let finalFotoUrl = previewUrl;

      if (!isEditMode) {
        // CREATE MODE
        const secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp');
        const secondaryAuth = getAuth(secondaryApp);

        const userCred = await createUserWithEmailAndPassword(secondaryAuth, formData.email, formData.password);
        finalUid = userCred.user.uid;

        if (selectedFile) {
          const ext = selectedFile.name.split('.').pop();
          const storageRef = ref(storage, `teachers/${finalUid}.${ext}`);
          await uploadBytes(storageRef, selectedFile);
          finalFotoUrl = await getDownloadURL(storageRef);
        }

        await setDoc(doc(db, 'user-web', finalUid), {
          role_id: guruRoleData.id,
          nama_role: guruRoleData.nama_role,
          email: formData.email,
          nama_user: formData.nama_user
        });

        await setDoc(doc(db, 'data_guru', finalUid), {
          nip: formData.nip,
          nama_guru: formData.nama_user,
          tempat_lahir: formData.tempat_lahir,
          tanggal_lahir: formData.tanggal_lahir,
          agama: formData.agama,
          alamat: formData.alamat,
          no_hp: formData.no_hp,
          status: formData.status,
          foto: finalFotoUrl || ''
        });

        await signOut(secondaryAuth);
        setSuccess('Guru berhasil didaftarkan!');
      } else {
        // EDIT MODE
        if (selectedFile) {
          const ext = selectedFile.name.split('.').pop();
          const storageRef = ref(storage, `teachers/${finalUid}.${ext}`);
          await uploadBytes(storageRef, selectedFile);
          finalFotoUrl = await getDownloadURL(storageRef);
        }

        await updateDoc(doc(db, 'user-web', finalUid), {
          nama_user: formData.nama_user
        });

        const updateDataGuru = {
          nip: formData.nip,
          nama_guru: formData.nama_user,
          tempat_lahir: formData.tempat_lahir,
          tanggal_lahir: formData.tanggal_lahir,
          agama: formData.agama,
          alamat: formData.alamat,
          no_hp: formData.no_hp,
          status: formData.status,
        };
        
        if (selectedFile) {
          updateDataGuru.foto = finalFotoUrl;
        }

        // Use setDoc with merge so it creates the document if it doesn't exist (e.g. legacy data)
        await setDoc(doc(db, 'data_guru', finalUid), updateDataGuru, { merge: true });
        setSuccess('Data guru berhasil diperbarui!');
      }

      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Error saving teacher:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Email sudah digunakan oleh akun lain.');
      } else {
        setError('Gagal menyimpan data guru. Pastikan semua kolom terisi dengan benar.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper functions
  const getTeacherSubjects = (teacherId) => {
    const taughtSubjects = subjects.filter(s => s.guru_ids && s.guru_ids.includes(teacherId));
    if (taughtSubjects.length === 0) return '-';
    return taughtSubjects.map(s => s.nama_pelajaran).join(', ');
  };

  const getHomeroomClass = (teacherId) => {
    const homeroom = classes.find(c => c.wali_kelas_id === teacherId);
    return homeroom ? `${homeroom.tingkat} ${homeroom.jurusan}` : null;
  };

  if (userRole?.toLowerCase() !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin yang dapat mengelola data guru.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tenaga Pendidik (Guru)</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data guru, mata pelajaran yang diampu, dan status penugasan.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative hidden sm:block">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Cari NIP atau Nama..." className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20" />
          </div>
          <button
            onClick={openCreateModal}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
          >
            <Plus size={18} />
            Tambah Guru
          </button>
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

      {/* Teachers Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Guru</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">NIP</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Mata Pelajaran</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Tugas Tambahan</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                    <Loader2 size={32} className="animate-spin mx-auto mb-3 text-indigo-500" />
                    Memuat data guru...
                  </td>
                </tr>
              ) : teachers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                    Belum ada data guru terdaftar.
                  </td>
                </tr>
              ) : (
                teachers.map((teacher) => {
                  const homeroom = getHomeroomClass(teacher.id);
                  return (
                    <tr key={teacher.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center overflow-hidden border border-gray-200 shrink-0">
                            {teacher.foto ? (
                              <img src={teacher.foto} alt={teacher.nama_user} className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-indigo-400 font-bold uppercase text-sm">
                                {teacher.nama_user?.charAt(0) || 'G'}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900">{teacher.nama_user}</div>
                            <div className="text-xs text-gray-500">{teacher.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-700">
                        {teacher.nip || '-'}
                      </td>
                      <td className="px-6 py-4 text-gray-600 text-sm">
                        {getTeacherSubjects(teacher.id)}
                      </td>
                      <td className="px-6 py-4">
                        {homeroom ? (
                          <span className="inline-flex px-2 py-1 bg-purple-50 text-purple-700 text-xs font-medium rounded-md border border-purple-100">
                            Wali Kelas: {homeroom}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                          teacher.status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' : 
                          teacher.status === 'Pensiun' ? 'bg-blue-100 text-blue-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {teacher.status || 'Tidak Diketahui'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => openEditModal(teacher)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Guru"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(teacher.id, teacher.foto)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Hapus Guru"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">{isEditMode ? 'Edit Data Guru' : 'Pendaftaran Guru Baru'}</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              {/* Modal Body (Scrollable) */}
              <div className="p-6 overflow-y-auto flex-1">
                {error && (
                  <div className="p-4 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 mb-6 flex items-center justify-between">
                    {error}
                    <button type="button" onClick={() => setError('')}><X size={16} /></button>
                  </div>
                )}

                <div className="flex flex-col md:flex-row gap-8">
                  {/* Kolom Kiri: Info Utama & Foto */}
                  <div className="w-full md:w-1/3 space-y-6">
                    {/* Foto Upload */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Foto Profil</label>
                      <div className="border-2 border-dashed border-gray-200 rounded-2xl p-4 flex flex-col items-center justify-center gap-3 bg-gray-50 hover:bg-gray-100 transition-colors relative cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                        {previewUrl ? (
                          <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-md">
                            <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="w-32 h-32 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-400">
                            <ImageIcon size={40} />
                          </div>
                        )}
                        <div className="text-center">
                          <span className="text-indigo-600 text-sm font-medium">Klik untuk {isEditMode ? 'Ganti Foto' : 'Upload Foto'}</span>
                          <p className="text-xs text-gray-500 mt-1">Maks. 2MB (JPG/PNG)</p>
                        </div>
                        <input 
                          type="file" 
                          ref={fileInputRef}
                          onChange={handleFileChange} 
                          accept="image/png, image/jpeg, image/jpg" 
                          className="hidden"
                        />
                      </div>
                    </div>

                    {/* Account Login Details */}
                    <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-4">
                      <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Akses Akun</h3>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-gray-600">Email Login</label>
                        <input
                          type="email"
                          name="email"
                          required
                          disabled={isEditMode}
                          value={formData.email}
                          onChange={handleInputChange}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:bg-gray-100 disabled:text-gray-400"
                          placeholder="guru@sekolah.com"
                        />
                      </div>
                      {!isEditMode && (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-gray-600">Password Sementara</label>
                          <input
                            type="password"
                            name="password"
                            required
                            minLength="6"
                            value={formData.password}
                            onChange={handleInputChange}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                            placeholder="Minimal 6 karakter"
                          />
                        </div>
                      )}
                    </div>
                    
                    {/* Read-only Wali Kelas Info (Show only if they are a homeroom teacher) */}
                    {isEditMode && getHomeroomClass(editingId) && (
                      <div className="bg-purple-50 p-4 rounded-xl border border-purple-100 space-y-2">
                         <h3 className="text-sm font-bold text-purple-800">Tugas Tambahan</h3>
                         <p className="text-sm text-purple-700">Guru ini terdaftar sebagai <strong>Wali {getHomeroomClass(editingId)}</strong>.</p>
                         <p className="text-xs text-purple-600 opacity-80">Pengaturan Wali Kelas dikelola melalui menu Kelas.</p>
                      </div>
                    )}
                  </div>

                  {/* Kolom Kanan: Data Pribadi */}
                  <div className="w-full md:w-2/3 space-y-6">
                    {/* Biodata */}
                    <div>
                      <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">Biodata Pegawai</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Nama Lengkap & Gelar *</label>
                          <input type="text" name="nama_user" required value={formData.nama_user} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">NIP (Nomor Induk Pegawai)</label>
                          <input type="text" name="nip" value={formData.nip} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Tempat Lahir</label>
                          <input type="text" name="tempat_lahir" value={formData.tempat_lahir} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Tanggal Lahir</label>
                          <input type="date" name="tanggal_lahir" value={formData.tanggal_lahir} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Agama</label>
                          <select name="agama" value={formData.agama} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                            <option value="Islam">Islam</option>
                            <option value="Kristen">Kristen</option>
                            <option value="Katolik">Katolik</option>
                            <option value="Hindu">Hindu</option>
                            <option value="Buddha">Buddha</option>
                            <option value="Konghucu">Konghucu</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Nomor HP / WhatsApp</label>
                          <input type="text" name="no_hp" value={formData.no_hp} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" placeholder="08123456789" />
                        </div>
                        <div className="sm:col-span-2 space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Alamat Lengkap</label>
                          <textarea name="alamat" rows="2" value={formData.alamat} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"></textarea>
                        </div>
                      </div>
                    </div>

                    {/* Pekerjaan */}
                    <div>
                      <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">Status & Penugasan</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-sm font-medium text-gray-700">Status Kepegawaian</label>
                          <select name="status" value={formData.status} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                            <option value="Aktif">Aktif</option>
                            <option value="Tidak Aktif">Tidak Aktif</option>
                            <option value="Pensiun">Pensiun</option>
                          </select>
                        </div>
                      </div>
                    </div>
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
                    isEditMode ? 'Simpan Perubahan' : 'Daftarkan Guru'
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
