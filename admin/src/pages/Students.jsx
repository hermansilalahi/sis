import React, { useState, useEffect, useRef } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, query, where, arrayUnion, arrayRemove } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, storage, firebaseConfig } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Loader2, ShieldCheck, Search, Image as ImageIcon, Edit2, Trash2 } from 'lucide-react';

export default function Students() {
  const { userRole, currentUser } = useAuth();
  const [students, setStudents] = useState([]);
  const [siswaRoleData, setSiswaRoleData] = useState(null);
  
  const [classes, setClasses] = useState([]);
  const [agamas, setAgamas] = useState([]);
  const [jenisKelamin, setJenisKelamin] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [oldKelasId, setOldKelasId] = useState('');
  
  // Profile Modal State
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  
  const fileInputRef = useRef(null);
  
  // Form State
  const initialFormState = {
    nama_user: '',
    email: '',
    password: '',
    nis: '',
    kelas_id: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    agama_id: '',
    jk_id: '',
    alamat: '',
    nama_ayah: '',
    nama_ibu: '',
    no_hp: '',
    status: 'Aktif'
  };
  const [formData, setFormData] = useState(initialFormState);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch role and students
  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Get the "siswa" role ID
      const roleSnapshot = await getDocs(collection(db, 'role'));
      let foundSiswaRole = null;
      roleSnapshot.forEach((doc) => {
        if (doc.data().nama_role?.toLowerCase() === 'siswa') {
          foundSiswaRole = { id: doc.id, nama_role: doc.data().nama_role };
        }
      });
      setSiswaRoleData(foundSiswaRole);

      // Get classes
      const classSnap = await getDocs(collection(db, 'kelas'));
      const classData = [];
      classSnap.forEach(doc => classData.push({ id: doc.id, ...doc.data() }));
      setClasses(classData);

      // Get agamas
      const agamaSnap = await getDocs(collection(db, 'agama'));
      const agamaData = [];
      agamaSnap.forEach(doc => agamaData.push({ id: doc.id, ...doc.data() }));
      setAgamas(agamaData);

      // Get jenis_kelamin
      const jkSnap = await getDocs(collection(db, 'jenis_kelamin'));
      const jkData = [];
      jkSnap.forEach(doc => jkData.push({ id: doc.id, ...doc.data() }));
      setJenisKelamin(jkData);

      // Determine taught classes if user is guru
      const taughtClassIds = new Set();
      if (userRole?.toLowerCase() === 'guru' && currentUser?.uid) {
         // 1. From mata_pelajaran
         const mapelSnap = await getDocs(query(collection(db, 'mata_pelajaran'), where('guru_ids', 'array-contains', currentUser.uid)));
         mapelSnap.forEach(doc => {
            const data = doc.data();
            if (data.kelas_ids) data.kelas_ids.forEach(id => taughtClassIds.add(id));
         });
         // 2. From kelas (wali kelas)
         classData.forEach(c => {
            if (c.wali_kelas_id === currentUser.uid) taughtClassIds.add(c.id);
         });
      }

      // 2. Get students
      if (foundSiswaRole) {
        // Fetch data_siswa for joining
        const dsSnap = await getDocs(collection(db, 'data_siswa'));
        const dsMap = {};
        dsSnap.forEach(d => { dsMap[d.id] = d.data(); });

        const q = query(collection(db, 'user-web'), where('role_id', '==', foundSiswaRole.id));
        const studentSnapshot = await getDocs(q);
        const studentData = [];
        studentSnapshot.forEach((doc) => {
          const wData = doc.data();
          const sData = dsMap[doc.id] || {};
          
          if (userRole?.toLowerCase() === 'guru') {
             if (taughtClassIds.has(sData.kelas_id)) {
                 studentData.push({ id: doc.id, ...wData, ...sData });
             }
          } else {
             studentData.push({ id: doc.id, ...wData, ...sData });
          }
        });
        setStudents(studentData);
      } else {
        setError('Peringatan: Role "siswa" belum dibuat di database.');
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data siswa.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Real-time NIS Generation
  useEffect(() => {
    if (isEditMode) return;
    
    if (formData.kelas_id && formData.agama_id && formData.jk_id) {
       let taStr = '00';
       let kkStr = '00';
       const selectedClass = classes.find(c => c.id === formData.kelas_id);
       if (selectedClass) {
          // Tahun Ajaran (e.g. 2023/2024 -> 24)
          if (selectedClass.tahun_ajaran) {
             const parts = selectedClass.tahun_ajaran.split('/');
             taStr = parts.length === 2 ? parts[1].slice(-2) : selectedClass.tahun_ajaran.slice(-2);
          }
          // Kode Kelas (last 2 digits)
          if (selectedClass.kode_kelas) {
             kkStr = selectedClass.kode_kelas.slice(-2).padStart(2, '0');
          }
       }

       // Agama ID (1 digit)
       let agamaStr = formData.agama_id.substring(0,1);

       // Jenis Kelamin ID (1 digit)
       let jkStr = formData.jk_id.substring(0,1);

       // Sequence (4 digit)
       const seq = (students.length + 1).toString().padStart(4, '0');

       const generatedNIS = `${taStr}${kkStr}${agamaStr}${jkStr}${seq}`;
       
       setFormData(prev => ({ ...prev, nis: generatedNIS }));
    } else {
       setFormData(prev => ({ ...prev, nis: '' }));
    }
  }, [formData.kelas_id, formData.agama_id, formData.jk_id, students.length, isEditMode, classes]);


  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleDateChange = (e) => {
    let val = e.target.value.replace(/\D/g, ''); // remove non-digits
    if (val.length > 8) val = val.slice(0, 8);
    
    let formatted = val;
    if (val.length >= 3 && val.length <= 4) {
       formatted = val.slice(0, 2) + '/' + val.slice(2);
    } else if (val.length > 4) {
       formatted = val.slice(0, 2) + '/' + val.slice(2, 4) + '/' + val.slice(4);
    }
    
    setFormData({ ...formData, tanggal_lahir: formatted });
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
    setOldKelasId('');
    setFormData(initialFormState);
    setSelectedFile(null);
    setPreviewUrl(null);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const openProfileModal = (student) => {
    setSelectedProfile(student);
    setIsProfileModalOpen(true);
  };

  const openEditModal = (student) => {
    setIsEditMode(true);
    setEditingId(student.id);
    setOldKelasId(student.kelas_id || '');
    
    // Attempt to find agama_id if it's missing but agama (string) exists
    let determinedAgamaId = student.agama_id || '';
    if (!determinedAgamaId && student.agama) {
      const match = agamas.find(a => (a.nama_agama || a.nama || a.id) === student.agama);
      if (match) determinedAgamaId = match.id;
    }

    let formattedDate = student.tanggal_lahir || '';
    if (formattedDate.includes('-')) {
        const [yyyy, mm, dd] = formattedDate.split('-');
        formattedDate = `${dd}/${mm}/${yyyy}`;
    }
    
    setFormData({
      nama_user: student.nama_user || '',
      email: student.email || '',
      password: '', // Hidden in edit mode
      nis: student.nis || '',
      kelas_id: student.kelas_id || '',
      tempat_lahir: student.tempat_lahir || '',
      tanggal_lahir: formattedDate,
      agama_id: determinedAgamaId,
      jk_id: student.jk_id || '',
      alamat: student.alamat || '',
      nama_ayah: student.nama_ayah || '',
      nama_ibu: student.nama_ibu || '',
      no_hp: student.no_hp || '',
      status: student.status || 'Aktif'
    });
    setSelectedFile(null);
    setPreviewUrl(student.foto || null);
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const handleDelete = async (studentId, fotoUrl) => {
    if (!window.confirm('Anda yakin ingin menghapus data siswa ini? Akun auth siswa mungkin masih tersisa.')) return;
    
    setIsLoading(true);
    try {
      await deleteDoc(doc(db, 'user-web', studentId));
      await deleteDoc(doc(db, 'data_siswa', studentId));

      // Remove from class if they have one
      const student = students.find(s => s.id === studentId);
      if (student && student.kelas_id) {
        await updateDoc(doc(db, 'kelas', student.kelas_id), {
          siswa_ids: arrayRemove(studentId)
        });
      }
      
      // Delete photo if it exists and is from firebase storage
      if (fotoUrl && fotoUrl.includes('firebasestorage')) {
        try {
          const photoRef = ref(storage, `students/${studentId}`);
          await deleteObject(photoRef);
        } catch (e) {
          console.error("Failed to delete photo from storage", e);
        }
      }
      
      setSuccess('Siswa berhasil dihapus!');
      fetchData();
    } catch (err) {
      console.error(err);
      setError('Gagal menghapus siswa.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!siswaRoleData) {
      setError('Sistem tidak menemukan ID Role Siswa. Buat Role terlebih dahulu.');
      return;
    }
    
    if (!formData.nis) {
      setError('NIS belum di-generate. Pastikan Kelas, Agama, dan Jenis Kelamin sudah terisi.');
      return;
    }

    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      let finalUid = editingId;
      let finalFotoUrl = previewUrl; // Use existing photo if not changed

      const selectedAgama = agamas.find(a => a.id === formData.agama_id);
      const agamaName = selectedAgama ? (selectedAgama.nama_agama || selectedAgama.nama || formData.agama_id) : '';
      const selectedJk = jenisKelamin.find(j => j.id === formData.jk_id);
      const jkName = selectedJk ? (selectedJk.nama_jk || formData.jk_id) : '';

      if (!isEditMode) {
        // CREATE MODE
        // 1. Initialize secondary app to prevent logging out current admin
        const secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp');
        const secondaryAuth = getAuth(secondaryApp);

        // 2. Create Auth Account
        const userCred = await createUserWithEmailAndPassword(secondaryAuth, formData.email, formData.password);
        finalUid = userCred.user.uid;

        // 3. Upload Photo if selected
        if (selectedFile) {
          // Determine extension
          const ext = selectedFile.name.split('.').pop();
          const storageRef = ref(storage, `students/${finalUid}.${ext}`);
          await uploadBytes(storageRef, selectedFile);
          finalFotoUrl = await getDownloadURL(storageRef);
        }

        // 4. Create Document in Firestore
        await setDoc(doc(db, 'user-web', finalUid), {
          role_id: siswaRoleData.id,
          nama_role: siswaRoleData.nama_role,
          email: formData.email,
          nama_user: formData.nama_user
        });

        await setDoc(doc(db, 'data_siswa', finalUid), {
          nis: formData.nis,
          kelas_id: formData.kelas_id,
          nama_siswa: formData.nama_user,
          tempat_lahir: formData.tempat_lahir,
          tanggal_lahir: formData.tanggal_lahir,
          agama_id: formData.agama_id,
          agama: agamaName,
          jk_id: formData.jk_id,
          jenis_kelamin: jkName,
          alamat: formData.alamat,
          nama_ayah: formData.nama_ayah,
          nama_ibu: formData.nama_ibu,
          no_hp: formData.no_hp,
          status: formData.status,
          foto: finalFotoUrl || ''
        });

        if (formData.kelas_id) {
          await updateDoc(doc(db, 'kelas', formData.kelas_id), {
            siswa_ids: arrayUnion(finalUid)
          });
        }

        await signOut(secondaryAuth);
        setSuccess('Siswa berhasil didaftarkan!');
      } else {
        // EDIT MODE
        // 1. Upload new photo if selected
        if (selectedFile) {
          const ext = selectedFile.name.split('.').pop();
          const storageRef = ref(storage, `students/${finalUid}.${ext}`);
          await uploadBytes(storageRef, selectedFile);
          finalFotoUrl = await getDownloadURL(storageRef);
        }

        // 2. Update Document
        await updateDoc(doc(db, 'user-web', finalUid), {
          nama_user: formData.nama_user
        });

        const updateDataSiswa = {
          nis: formData.nis, // NIS could theoretically be changed via code, but readonly in UI
          kelas_id: formData.kelas_id,
          nama_siswa: formData.nama_user,
          tempat_lahir: formData.tempat_lahir,
          tanggal_lahir: formData.tanggal_lahir,
          agama_id: formData.agama_id,
          agama: agamaName,
          alamat: formData.alamat,
          nama_ayah: formData.nama_ayah,
          nama_ibu: formData.nama_ibu,
          no_hp: formData.no_hp,
          status: formData.status,
        };
        
        if (selectedFile) {
          updateDataSiswa.foto = finalFotoUrl;
        }

        await setDoc(doc(db, 'data_siswa', finalUid), updateDataSiswa, { merge: true });

        // Sync arrays if class changed
        if (oldKelasId !== formData.kelas_id) {
          if (oldKelasId) {
            await updateDoc(doc(db, 'kelas', oldKelasId), {
              siswa_ids: arrayRemove(finalUid)
            });
          }
          if (formData.kelas_id) {
            await updateDoc(doc(db, 'kelas', formData.kelas_id), {
              siswa_ids: arrayUnion(finalUid)
            });
          }
        }

        setSuccess('Data siswa berhasil diperbarui!');
      }

      setIsModalOpen(false);
      fetchData(); // Refresh table
    } catch (err) {
      console.error('Error saving student:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Email sudah digunakan oleh akun lain.');
      } else {
        setError('Gagal menyimpan data siswa. Pastikan semua kolom terisi dengan benar.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Only allow admin and guru access
  if (userRole?.toLowerCase() !== 'admin' && userRole?.toLowerCase() !== 'guru') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin dan Guru yang dapat melihat data siswa.</p>
      </div>
    );
  }

  // Helper for displaying class
  const getClassName = (kelasId) => {
    const c = classes.find(c => c.id === kelasId);
    return c ? `${c.tingkat} ${c.jurusan} ${c.kode_kelas}` : '-';
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Data Siswa</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data induk dan akun login siswa.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative hidden sm:block">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Cari NIS atau Nama..." className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20" />
          </div>
          {userRole?.toLowerCase() === 'admin' && (
            <button
              onClick={openCreateModal}
              className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              <Plus size={18} />
              Tambah Siswa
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

      {/* Students Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Siswa</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">NIS</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Kelas</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Kontak</th>
                {userRole?.toLowerCase() === 'admin' && (
                  <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    <Loader2 size={32} className="animate-spin mx-auto mb-3 text-indigo-500" />
                    Memuat data siswa...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400">
                    Belum ada data siswa terdaftar.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center overflow-hidden border border-gray-200 shrink-0">
                          {student.foto ? (
                            <img src={student.foto} alt={student.nama_user} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-indigo-400 font-bold uppercase text-sm">
                              {student.nama_user?.charAt(0) || 'S'}
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900">{student.nama_user}</div>
                          <div className="text-xs text-gray-500">{student.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => openProfileModal(student)}
                        className="font-bold text-indigo-700 tracking-wide hover:text-indigo-900 hover:underline transition-colors"
                        title="Lihat Profil"
                      >
                        {student.nis || '-'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-700">
                      {getClassName(student.kelas_id)}
                    </td>
                    <td className="px-6 py-4 text-gray-600 text-sm">
                      {student.no_hp || '-'}
                    </td>
                    {userRole?.toLowerCase() === 'admin' && (
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => openEditModal(student)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Siswa"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(student.id, student.foto)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Hapus Siswa"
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

      {/* Profile Modal */}
      {isProfileModalOpen && selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">Profil Siswa</h2>
              <button 
                onClick={() => setIsProfileModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="w-full md:w-1/3 flex flex-col items-center">
                  <div className="w-32 h-32 rounded-full overflow-hidden bg-indigo-50 border-4 border-white shadow-lg mb-4 flex items-center justify-center shrink-0">
                    {selectedProfile.foto ? (
                      <img src={selectedProfile.foto} alt={selectedProfile.nama_user} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-4xl text-indigo-300 font-bold uppercase">{selectedProfile.nama_user?.charAt(0) || 'S'}</span>
                    )}
                  </div>
                  <div className="text-center">
                    <h3 className="font-bold text-gray-900 text-lg leading-tight">{selectedProfile.nama_user}</h3>
                    <p className="text-indigo-600 font-semibold tracking-wider mt-1">{selectedProfile.nis}</p>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium mt-3 ${selectedProfile.status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                      {selectedProfile.status || 'Aktif'}
                    </span>
                  </div>
                </div>
                
                <div className="w-full md:w-2/3 space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Informasi Akademik</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-gray-500">Kelas</div>
                      <div className="font-medium text-gray-900">{getClassName(selectedProfile.kelas_id)}</div>
                      <div className="text-gray-500">Email</div>
                      <div className="font-medium text-gray-900">{selectedProfile.email}</div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Data Pribadi</h4>
                    <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
                      <div className="text-gray-500">TTL</div>
                      <div className="font-medium text-gray-900">{selectedProfile.tempat_lahir || '-'}, {selectedProfile.tanggal_lahir || '-'}</div>
                      <div className="text-gray-500">Agama</div>
                      <div className="font-medium text-gray-900">{selectedProfile.agama || '-'}</div>
                      <div className="text-gray-500">Jenis Kelamin</div>
                      <div className="font-medium text-gray-900">{selectedProfile.jenis_kelamin || '-'}</div>
                      <div className="text-gray-500">Alamat</div>
                      <div className="font-medium text-gray-900 col-span-2 mt-1">{selectedProfile.alamat || '-'}</div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Keluarga & Kontak</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-gray-500">Nama Ayah</div>
                      <div className="font-medium text-gray-900">{selectedProfile.nama_ayah || '-'}</div>
                      <div className="text-gray-500">Nama Ibu</div>
                      <div className="font-medium text-gray-900">{selectedProfile.nama_ibu || '-'}</div>
                      <div className="text-gray-500">No. HP / WA</div>
                      <div className="font-medium text-gray-900">{selectedProfile.no_hp || '-'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-end rounded-b-2xl">
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors shadow-sm"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">{isEditMode ? 'Edit Data Siswa' : 'Pendaftaran Siswa Baru'}</h2>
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
                        placeholder="siswa@sekolah.com"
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
                </div>

                {/* Kolom Kanan: Data Pribadi */}
                <div className="w-full md:w-2/3 space-y-6">
                  
                  {/* Biodata */}
                  <div>
                    <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">Biodata Siswa</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Nama Lengkap *</label>
                        <input type="text" name="nama_user" required value={formData.nama_user} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Kelas *</label>
                        <select name="kelas_id" required value={formData.kelas_id} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                          <option value="">-- Pilih Kelas --</option>
                          {classes.map(c => (
                            <option key={c.id} value={c.id}>{c.tingkat} {c.jurusan} ({c.kode_kelas})</option>
                          ))}
                        </select>
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Tempat Lahir</label>
                        <input type="text" name="tempat_lahir" value={formData.tempat_lahir} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Tanggal Lahir *</label>
                        <input type="text" name="tanggal_lahir" required value={formData.tanggal_lahir} onChange={handleDateChange} placeholder="DD/MM/YYYY" maxLength="10" className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Agama *</label>
                        <select name="agama_id" required value={formData.agama_id} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                          <option value="">-- Pilih Agama --</option>
                          {agamas.map(a => (
                            <option key={a.id} value={a.id}>{a.nama_agama || a.nama || a.id}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Jenis Kelamin *</label>
                        <select name="jk_id" required value={formData.jk_id} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                          <option value="">-- Pilih Jenis Kelamin --</option>
                          {jenisKelamin.map(j => (
                            <option key={j.id} value={j.id}>{j.nama_jk}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Status Akademik</label>
                        <select name="status" value={formData.status} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none bg-white">
                          <option value="Aktif">Aktif</option>
                          <option value="Lulus">Lulus</option>
                          <option value="Pindah">Pindah</option>
                          <option value="Tidak Aktif">Tidak Aktif</option>
                        </select>
                      </div>

                      {/* NIS is now Full Width because it's prominent and readonly */}
                      <div className="sm:col-span-2 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-medium text-gray-700">Nomor Induk Siswa (NIS) *</label>
                          <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-medium">Auto-Generated</span>
                        </div>
                        <input 
                          type="text" 
                          name="nis" 
                          required 
                          readOnly 
                          value={formData.nis} 
                          className="w-full px-4 py-2.5 border border-indigo-200 rounded-xl text-lg font-bold text-indigo-700 bg-indigo-50/50 focus:outline-none cursor-not-allowed tracking-widest text-center" 
                          placeholder="Pilih Kelas, Agama, & Jenis Kelamin" 
                        />
                      </div>
                      
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Alamat Lengkap</label>
                        <textarea name="alamat" rows="2" value={formData.alamat} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"></textarea>
                      </div>
                    </div>
                  </div>

                  {/* Data Orang Tua */}
                  <div>
                    <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">Kontak & Orang Tua</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Nama Ayah</label>
                        <input type="text" name="nama_ayah" value={formData.nama_ayah} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Nama Ibu</label>
                        <input type="text" name="nama_ibu" value={formData.nama_ibu} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" />
                      </div>
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="text-sm font-medium text-gray-700">Nomor HP / WhatsApp (Orang Tua / Wali)</label>
                        <input type="text" name="no_hp" value={formData.no_hp} onChange={handleInputChange} className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" placeholder="08123456789" />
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
                    isEditMode ? 'Simpan Perubahan' : 'Daftarkan Siswa'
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
