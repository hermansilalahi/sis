import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { db, firebaseConfig } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Plus, X, Users, Loader2, ShieldCheck, Mail, User, Smartphone } from 'lucide-react';

export default function MobileUsers() {
  const { userRole } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Form State
  const [formData, setFormData] = useState({
    nama_user: '',
    email: '',
    password: '',
    role_id: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch users and roles
  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Roles
      const roleSnapshot = await getDocs(collection(db, 'role'));
      const roleData = [];
      const roleMap = {};
      const allowedRoleIds = [];
      roleSnapshot.forEach((doc) => {
        const data = { id: doc.id, ...doc.data() };
        const rName = data.nama_role?.toLowerCase() || '';
        if (['siswa'].includes(rName)) {
          roleData.push(data);
          allowedRoleIds.push(doc.id);
        }
        roleMap[doc.id] = data.nama_role;
      });
      setRoles(roleData);

      // 2. Fetch Users
      const userSnapshot = await getDocs(collection(db, 'user-web'));
      const userData = [];
      userSnapshot.forEach((doc) => {
        if (allowedRoleIds.includes(doc.data().role_id)) {
          userData.push({
            id: doc.id,
            ...doc.data(),
            nama_role: roleMap[doc.data().role_id] || 'Unknown'
          });
        }
      });
      setUsers(userData);
    } catch (err) {
      console.error('Error fetching data:', err);
      setError('Gagal memuat data pengguna.');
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

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    try {
      // Initialize secondary app to prevent logging out current admin
      const secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp');
      const secondaryAuth = getAuth(secondaryApp);

      // 1. Create user in Firebase Auth via Secondary App
      const userCred = await createUserWithEmailAndPassword(secondaryAuth, formData.email, formData.password);
      const newUid = userCred.user.uid;

      // 2. Create user document in user-web collection
      await setDoc(doc(db, 'user-web', newUid), {
        nama_user: formData.nama_user,
        email: formData.email,
        role_id: formData.role_id,
        nama_role: 'siswa' // We know it's always siswa from roles dropdown
      });

      // 3. Cleanup secondary auth session
      await signOut(secondaryAuth);

      // Success cleanup
      setSuccess('Pengguna mobile berhasil dibuat!');
      setIsModalOpen(false);
      setFormData({ nama_user: '', email: '', password: '', role_id: '' });
      fetchData(); // Refresh table
    } catch (err) {
      console.error('Error creating user:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('Email sudah digunakan oleh akun lain.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password terlalu lemah (minimal 6 karakter).');
      } else {
        setError('Gagal membuat pengguna. Periksa koneksi dan coba lagi.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Only allow admin access
  if (userRole !== 'admin' && userRole !== 'Admin') {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <ShieldCheck size={48} className="text-red-400 mb-4" />
        <h2 className="text-xl font-semibold">Akses Ditolak</h2>
        <p>Anda tidak memiliki izin untuk melihat halaman ini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pengguna Mobile</h1>
          <p className="text-sm text-slate-500 mt-1">Kelola akses akun login khusus untuk Siswa (Aplikasi Mobile).</p>
        </div>
        <button
          onClick={() => {
            setError('');
            setSuccess('');
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
        >
          <Plus size={18} />
          Tambah Pengguna
        </button>
      </div>

      {success && (
        <div className="bg-emerald-50 text-emerald-700 p-4 rounded-xl border border-emerald-200 flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess('')}><X size={16} /></button>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Nama Pengguna</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Peran (Role)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan="3" className="px-6 py-8 text-center text-gray-400">
                    <Loader2 size={24} className="animate-spin mx-auto mb-2 text-indigo-500" />
                    Memuat data...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="3" className="px-6 py-8 text-center text-gray-400">
                    Belum ada data pengguna mobile.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold uppercase text-sm">
                          {user.nama_user?.charAt(0) || 'S'}
                        </div>
                        <span className="font-medium text-gray-900">{user.nama_user}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600 text-sm">
                      {user.email}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-700">
                        {user.nama_role.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-800">Tambah Akun Mobile (Siswa)</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 mb-4">
                  {error}
                </div>
              )}

              <div className="p-3 bg-amber-50 text-amber-700 text-xs rounded-lg mb-4 border border-amber-100 flex gap-2 items-start">
                <span>⚠️</span>
                <span>Ini hanya membuat akses login dasar. Biodata lengkap siswa sebaiknya ditambahkan melalui menu <strong>Data Siswa</strong>.</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Nama Lengkap</label>
                <div className="relative">
                  <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    name="nama_user"
                    required
                    value={formData.nama_user}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all"
                    placeholder="Contoh: Budi Santoso"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Email Akun</label>
                <div className="relative">
                  <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all"
                    placeholder="siswa@sekolah.com"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Kata Sandi (Password)</label>
                <div className="relative">
                  <ShieldCheck size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    name="password"
                    required
                    minLength="6"
                    value={formData.password}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all"
                    placeholder="Minimal 6 karakter"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Peran (Role)</label>
                <div className="relative">
                  <Smartphone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <select
                    name="role_id"
                    required
                    value={formData.role_id}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all appearance-none"
                  >
                    <option value="" disabled>Pilih peran pengguna</option>
                    {roles.map(role => (
                      <option key={role.id} value={role.id}>{role.nama_role.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors disabled:opacity-70 flex justify-center items-center gap-2"
                >
                  {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : 'Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
