import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, BookOpen, AlertCircle } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { currentUser, userRole } = useAuth();

  // Auto-redirect if already logged in and role is resolved
  useEffect(() => {
    if (currentUser && userRole) {
      navigate('/dashboard');
    }
  }, [currentUser, userRole, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    
    try {
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      
      // Check if user exists in user-web collection
      const userDocRef = doc(db, 'user-web', userCred.user.uid);
      const userDocSnap = await getDoc(userDocRef);
      
      if (!userDocSnap.exists()) {
        await auth.signOut();
        setError('Akses Ditolak: Akun Anda tidak terdaftar sebagai staf web.');
        setIsLoading(false);
        return;
      }

      const userData = userDocSnap.data();
      if (userData.role_id) {
         const roleDocRef = doc(db, 'role', userData.role_id);
         const roleDocSnap = await getDoc(roleDocRef);
         if (roleDocSnap.exists()) {
            const roleName = roleDocSnap.data().nama_role?.toLowerCase() || '';
            if (!['admin', 'guru', 'bendahara'].includes(roleName)) {
               await auth.signOut();
               setError('Tidak dapat login. Silahkan login melalui SIS Mobile');
               setIsLoading(false);
               return;
            }
         }
      }
      
      // We do not navigate here manually. 
      // AuthContext will fetch the role and the useEffect above will trigger the redirect.
    } catch (err) {
      console.error(err);
      setError('Gagal masuk. Periksa kembali email dan kata sandi Anda.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center lg:justify-end overflow-hidden bg-gray-900">
      {/* Background Image */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat transition-transform duration-1000 scale-105"
        style={{ backgroundImage: "url('/campus-bg.png')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900/80 via-slate-900/60 to-slate-900/80 mix-blend-multiply" />
      </div>

      {/* Login Container */}
      <div className="relative z-10 w-full max-w-md lg:max-w-lg lg:mr-24 p-6 sm:p-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
        {/* Glassmorphism Card */}
        <div className="backdrop-blur-xl bg-white/10 p-8 sm:p-10 rounded-3xl shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] border border-white/20">
          
          <div className="mb-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/30 to-purple-500/30 backdrop-blur-md mb-6 border border-white/20 shadow-inner">
              <BookOpen className="w-8 h-8 text-blue-200" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Portal Web SIS</h1>
            <p className="text-blue-100/70 text-sm font-light">Masukkan kredensial Anda untuk mengakses sistem</p>
          </div>

          {error && (
            <div className="mb-6 bg-red-500/20 border border-red-500/50 p-4 rounded-xl flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <p className="text-sm text-red-200">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-blue-50/90 ml-1">Email / ID Pengguna</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-blue-200/50 group-focus-within:text-blue-300 transition-colors" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-blue-100/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-white/30 transition-all backdrop-blur-sm"
                  placeholder="admin@school.edu"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between ml-1">
                <label className="text-sm font-medium text-blue-50/90">Kata Sandi</label>
                <a href="#" className="text-xs text-blue-300 hover:text-blue-200 transition-colors">Lupa kata sandi?</a>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-blue-200/50 group-focus-within:text-blue-300 transition-colors" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-blue-100/30 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-white/30 transition-all backdrop-blur-sm"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={isLoading}
                className={`w-full flex items-center justify-center gap-2 py-4 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold shadow-[0_0_20px_rgba(79,70,229,0.3)] hover:shadow-[0_0_25px_rgba(79,70,229,0.5)] transform hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-blue-500 ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {isLoading ? 'Memproses...' : 'Masuk'}
                {!isLoading && <ArrowRight className="w-5 h-5" />}
              </button>
            </div>
          </form>
          
          <div className="mt-8 pt-6 border-t border-white/10 text-center">
            <p className="text-xs text-blue-100/50">
              &copy; {new Date().getFullYear()} Sistem Informasi Akademik.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
