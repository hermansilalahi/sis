import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, query, where, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { CreditCard, Loader2, UserCheck, CalendarDays, CheckCircle2, XCircle } from 'lucide-react';

const BULAN_LIST = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export default function SppPayment() {
  const { userRole } = useAuth();
  
  // Data States
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [sppData, setSppData] = useState([]);
  
  // UI States
  const [isLoading, setIsLoading] = useState(true);
  const [simulating, setSimulating] = useState(null);
  
  // Form States
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Classes
      const cSnap = await getDocs(collection(db, 'kelas'));
      const classList = [];
      cSnap.forEach(doc => classList.push({ id: doc.id, ...doc.data() }));
      setClasses(classList);

      // 2. Fetch Students
      const sSnap = await getDocs(collection(db, 'data_siswa'));
      const studentList = [];
      sSnap.forEach(doc => studentList.push({ id: doc.id, ...doc.data() }));
      setStudents(studentList);
      
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userRole]);

  // Listen to SPP changes realtime when student selected
  useEffect(() => {
    let unsubscribe = () => {};
    
    if (selectedStudentId) {
      const q = query(collection(db, 'tagihan_spp'), where('siswa_id', '==', selectedStudentId));
      unsubscribe = onSnapshot(q, (snap) => {
        const list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        setSppData(list);
      });
    } else {
      setSppData([]);
    }
    
    return () => unsubscribe();
  }, [selectedStudentId]);

  const selectedClassData = classes.find(c => c.id === selectedClassId);
  const classStudents = students.filter(s => selectedClassData?.siswa_ids?.includes(s.id));

  // Dummy function to simulate payment gateway webhook
  const handleSimulatePayment = async (bulan) => {
    if (!selectedStudentId) return;
    setSimulating(bulan);
    try {
      const docId = `${selectedStudentId}_2026_${bulan}`;
      const docRef = doc(db, 'tagihan_spp', docId);
      await setDoc(docRef, {
        siswa_id: selectedStudentId,
        bulan: bulan,
        tahun: '2026',
        nominal: 250000,
        status: 'Lunas',
        metode_pembayaran: 'QRIS',
        waktu_lunas: serverTimestamp(),
        order_id: `SIM-${Math.floor(Math.random()*10000)}`
      });
      // the useEffect will re-fetch and update UI
    } catch (err) {
      console.error(err);
    } finally {
      setSimulating(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <CreditCard size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pembayaran SPP</h1>
            <p className="text-sm text-slate-500 mt-1">Pantau status pembayaran SPP siswa (Otomatis via Gateway).</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Panel: Class & Student Selection */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-500" />
              Pilih Data
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedStudentId('');
                  }}
                  className="w-full border-gray-200 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.tingkat} {c.jurusan} ({c.kode_kelas})</option>
                  ))}
                </select>
              </div>

              {selectedClassId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Siswa</label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full border-gray-200 rounded-xl text-sm focus:ring-emerald-500 focus:border-emerald-500"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {classStudents.map(s => (
                      <option key={s.id} value={s.id}>{s.nama_siswa || s.nama_user || 'Tanpa Nama'}</option>
                    ))}
                  </select>
                  {classStudents.length === 0 && (
                    <p className="text-xs text-orange-500 mt-2">Tidak ada siswa di kelas ini.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: SPP Tagihan */}
        <div className="lg:col-span-2">
          {!selectedStudentId ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10 flex flex-col items-center justify-center text-center h-full min-h-[400px]">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                <CalendarDays size={28} className="text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">Pilih Siswa</h3>
              <p className="text-sm text-slate-500 mt-2 max-w-sm">
                Pilih kelas dan siswa dari panel sebelah kiri untuk melihat rincian pembayaran SPP selama satu tahun ajaran.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <div className="mb-6 pb-4 border-b border-gray-100 flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">Tagihan Tahun 2026</h3>
                  <p className="text-sm text-gray-500">
                    Siswa: <span className="font-medium text-gray-700">{students.find(s => s.id === selectedStudentId)?.nama_siswa || 'Siswa'}</span>
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {BULAN_LIST.map(bulan => {
                  const tagihan = sppData.find(s => s.bulan === bulan);
                  const isLunas = tagihan?.status === 'Lunas';

                  return (
                    <div key={bulan} className={`p-4 rounded-xl border ${isLunas ? 'border-emerald-100 bg-emerald-50/30' : 'border-gray-200'} flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isLunas ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                          {isLunas ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                        </div>
                        <div>
                          <h4 className="font-semibold text-gray-900">{bulan}</h4>
                          <p className="text-sm text-gray-500">
                            Jatuh Tempo: 10 {bulan} 2026
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:items-end gap-2 w-full sm:w-auto">
                        <div className="text-right flex-1 sm:flex-none flex justify-between sm:block w-full">
                          <span className="text-sm text-gray-500 sm:hidden">Nominal:</span>
                          <span className="font-bold text-gray-900">Rp250.000</span>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 w-full">
                          {isLunas ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                              Lunas ({tagihan.metode_pembayaran})
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-800">
                              Belum Bayar
                            </span>
                          )}
                          
                          {/* Developer Simulation Button (Only shown if not lunas) */}
                          {!isLunas && (
                            <button
                              onClick={() => handleSimulatePayment(bulan)}
                              disabled={simulating === bulan}
                              className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg shadow-sm flex items-center gap-1 font-medium transition-colors"
                              title="Simulasi Webhook Gateway"
                            >
                              {simulating === bulan ? <Loader2 size={12} className="animate-spin" /> : 'Simulasi Bayar'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
