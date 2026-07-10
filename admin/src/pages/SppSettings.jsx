import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, query } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Settings, Plus, X, Loader2, Save, Edit2 } from 'lucide-react';

export default function SppSettings() {
  const [settings, setSettings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const [formData, setFormData] = useState({
    tahun_ajaran: '',
    nominal: ''
  });

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const snap = await getDocs(collection(db, 'pengaturan_spp'));
      const data = [];
      snap.forEach(d => {
        data.push({ id: d.id, ...d.data() });
      });
      // Sort by tahun_ajaran descending
      data.sort((a, b) => b.tahun_ajaran.localeCompare(a.tahun_ajaran));
      setSettings(data);
    } catch (e) {
      console.error(e);
      setError('Gagal memuat data pengaturan SPP');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleOpenModal = (setting = null) => {
    if (setting) {
      setFormData({
        tahun_ajaran: setting.tahun_ajaran,
        nominal: setting.nominal.toString()
      });
    } else {
      setFormData({
        tahun_ajaran: '',
        nominal: ''
      });
    }
    setError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.tahun_ajaran || !formData.nominal) {
      setError('Semua field wajib diisi');
      return;
    }
    
    // Format doc ID: "2026/2027" -> "2026_2027"
    const docId = formData.tahun_ajaran.replace('/', '_');
    
    try {
      setIsSubmitting(true);
      setError('');
      
      const docRef = doc(db, 'pengaturan_spp', docId);
      await setDoc(docRef, {
        tahun_ajaran: formData.tahun_ajaran,
        nominal: parseInt(formData.nominal, 10)
      }, { merge: true });
      
      setIsModalOpen(false);
      fetchSettings();
    } catch (err) {
      console.error(err);
      setError('Gagal menyimpan pengaturan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Settings className="w-6 h-6 text-indigo-600" />
            Pengaturan SPP
          </h1>
          <p className="text-gray-500 mt-1">Kelola nominal tagihan SPP per Tahun Ajaran</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          <span>Tambah Pengaturan</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center items-center h-48">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          </div>
        ) : settings.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-gray-400">
            <Settings className="w-12 h-12 mb-3 text-gray-300" />
            <p>Belum ada pengaturan SPP.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="py-4 px-6 font-semibold text-gray-600">Tahun Ajaran</th>
                  <th className="py-4 px-6 font-semibold text-gray-600">Nominal per Bulan</th>
                  <th className="py-4 px-6 font-semibold text-gray-600 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {settings.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-medium text-gray-800">{s.tahun_ajaran}</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-medium bg-green-100 text-green-800">
                        Rp {s.nominal.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => handleOpenModal(s)}
                          className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-600" />
                {formData.tahun_ajaran ? 'Edit Pengaturan' : 'Tambah Pengaturan'}
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6">
              {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100 flex items-start gap-3">
                  <div className="flex-1">{error}</div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Tahun Ajaran</label>
                  <input
                    type="text"
                    value={formData.tahun_ajaran}
                    onChange={(e) => setFormData({...formData, tahun_ajaran: e.target.value})}
                    placeholder="Misal: 2026/2027"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Harus sama persis dengan opsi tahun ajaran kelas.</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Nominal per Bulan (Rp)</label>
                  <input
                    type="number"
                    value={formData.nominal}
                    onChange={(e) => setFormData({...formData, nominal: e.target.value})}
                    placeholder="250000"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                    required
                    min="0"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Save className="w-5 h-5" />
                        Simpan Pengaturan
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
