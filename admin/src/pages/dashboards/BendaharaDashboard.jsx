import React from 'react';
import { DollarSign, FileText, TrendingUp, AlertTriangle } from 'lucide-react';

export default function BendaharaDashboard() {
  const stats = [
    { title: 'Pemasukan Hari Ini', value: 'Rp 5.4M', icon: DollarSign, color: 'bg-emerald-500', trend: '8 Transaksi' },
    { title: 'Total Pendapatan', value: 'Rp 45.2M', icon: TrendingUp, color: 'bg-blue-500', trend: 'Bulan Ini' },
    { title: 'Siswa Menunggak', value: '42', icon: AlertTriangle, color: 'bg-red-500', trend: 'SPP Bulan Ini' },
    { title: 'Tagihan Baru', value: '150', icon: FileText, color: 'bg-purple-500', trend: 'Belum Terbayar' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={index} className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow group">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                  <h3 className="text-2xl lg:text-3xl font-bold text-gray-800 mt-2 tracking-tight">{stat.value}</h3>
                </div>
                <div className={`p-3 rounded-xl ${stat.color} text-white shadow-sm group-hover:scale-110 transition-transform`}>
                  <Icon size={24} />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm">
                <span className="text-gray-500 font-medium bg-gray-100 px-2 py-0.5 rounded-full">
                  {stat.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Transaksi Terbaru */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-500" />
            Transaksi Terbaru
          </h3>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <FileText size={18} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">Pembayaran SPP - Budi Santoso</p>
                    <p className="text-xs text-gray-500">12 Oktober 2023, 08:45 WIB</p>
                  </div>
                </div>
                <div>
                  <p className="font-bold text-emerald-600">+ Rp 500.000</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Laporan Tunggakan */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            Laporan Tunggakan
          </h3>
          <div className="flex flex-col items-center justify-center h-48 text-gray-400 text-center">
            <p className="text-sm">Ada 42 siswa yang belum melunasi pembayaran bulan ini.<br/>Silakan kirimkan pengingat tagihan melalui menu Keuangan.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
