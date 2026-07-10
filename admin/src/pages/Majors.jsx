import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Loader2, ShieldCheck, GraduationCap, Edit2, Trash2 } from 'lucide-react';

export default function Majors() {
  const { userRole } = useAuth();
  
  const [majors, setMajors] = useState([]);
  const [subjects, setSubjects] = useState([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [formData, setFormData] = useState({ nama_jurusan: '' });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch Majors
      const mSnap = await getDocs(collection(db, 'jurusan'));
      const majorData = [];
      mSnap.forEach((doc) => {
        majorData.push({ id: doc.id, ...doc.data() });
      });
      majorData.sort((a, b) => (a.nama_jurusan || '').localeCompare(b.nama_jurusan || ''));
      setMajors(majorData);

      // Fetch Subjects to calculate related subjects
      const sSnap = await getDocs(collection(db, 'mata_pelajaran'));
      const subjectData = [];
      sSnap.forEach((doc) => {
        subjectData.push({ id: doc.id, ...doc.data() });
      });
      setSubjects(subjectData);

    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data jurusan.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (e) => {
    setFormData({ [e.target.name]: e.target.value });
  };

  const openCreateModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setFormData({ nama_jurusan: '' });
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const openEditModal = (major) => {
    setIsEditMode(true);
    setEditingId(major.id);
    setFormData({ nama_jurusan: major.nama_jurusan || '' });
    setError('');
    setSuccess('');
    setIsModalOpen(true);
  };

  const handleDelete = async (majorId) => {
    if (!window.confirm('Anda yakin ingin menghapus jurusan ini?')) return;
    setIsLoading(true);
    try {
      await deleteDoc(doc(db, 'jurusan', majorId));
      setSuccess('Jurusan berhasil dihapus!');
      fetchData();
    } catch (err) {
      console.error(err);
      setError('Gagal menghapus jurusan.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nama_jurusan.trim()) {
      setError('Nama jurusan wajib diisi.');
      return;
    }
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      if (!isEditMode) {
        // CREATE
        await setDoc(doc(collection(db, 'jurusan')), {
          nama_jurusan: formData.nama_jurusan
        });
        setSuccess('Jurusan berhasil ditambahkan!');
      } else {
        // EDIT
        await updateDoc(doc(db, 'jurusan', editingId), {
          nama_jurusan: formData.nama_jurusan
        });
        setSuccess('Data jurusan berhasil diperbarui!');
      }
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Error saving major:', err);
      setError('Gagal menyimpan data jurusan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to get subjects for a major
  const getSubjectsForMajor = (majorId) => {
    const related = subjects.filter(sub => sub.jurusan_ids && sub.jurusan_ids.includes(majorId));
    if (related.length === 0) return <span className="text-gray-400 italic text-sm">Belum ada mata pelajaran</span>;
    return (
      <div className="flex flex-wrap gap-1.5">
        {related.map(sub => (
          <span key={sub.id} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs border border-indigo-100">
            {sub.nama_pelajaran}
          </span>
        ))}
      </div>
    );
  };

  if (userRole?.toLowerCase() !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Hanya Admin yang dapat mengelola data jurusan.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Jurusan</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola data program studi/jurusan pada sekolah.</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
        >
          <Plus size={18} />
          Tambah Jurusan
        </button>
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

      {/* Majors Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Nama Jurusan</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-1/2">Daftar Mata Pelajaran</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="3" className="px-6 py-12 text-center text-gray-400">
                    <Loader2 size={32} className="animate-spin mx-auto mb-3 text-indigo-500" />
                    Memuat data...
                  </td>
                </tr>
              ) : majors.length === 0 ? (
                <tr>
                  <td colSpan="3" className="px-6 py-12 text-center text-gray-400">
                    Belum ada data jurusan terdaftar.
                  </td>
                </tr>
              ) : (
                majors.map((major) => (
                  <tr key={major.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 font-bold border border-blue-100 shrink-0">
                          <GraduationCap size={20} />
                        </div>
                        <span className="font-semibold text-gray-900 text-base leading-tight">{major.nama_jurusan}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {getSubjectsForMajor(major.id)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => openEditModal(major)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit Jurusan"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button 
                          onClick={() => handleDelete(major.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Hapus Jurusan"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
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
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-xl font-bold text-gray-800">{isEditMode ? 'Edit Jurusan' : 'Tambah Jurusan Baru'}</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 overflow-y-auto flex-1">
                {error && (
                  <div className="p-4 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 flex items-center justify-between mb-4">
                    {error}
                    <button type="button" onClick={() => setError('')}><X size={16} /></button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">Nama Jurusan *</label>
                  <input 
                    type="text" 
                    name="nama_jurusan" 
                    required 
                    value={formData.nama_jurusan} 
                    onChange={handleInputChange} 
                    placeholder="Contoh: Rekayasa Perangkat Lunak" 
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600/20 focus:outline-none" 
                  />
                  <p className="text-xs text-gray-500 mt-1">ID otomatis di-generate dan disembunyikan. Mata pelajaran dapat diatur melalui menu Mata Pelajaran.</p>
                </div>
              </div>

              {/* Modal Footer */}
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
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors disabled:opacity-70 flex justify-center items-center gap-2 min-w-[120px] shadow-sm"
                >
                  {isSubmitting ? (
                    <><Loader2 size={18} className="animate-spin" /> Menyimpan...</>
                  ) : (
                    isEditMode ? 'Simpan' : 'Tambah'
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
