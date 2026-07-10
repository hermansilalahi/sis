import React from 'react';
import { Users, GraduationCap, BookOpen, TrendingUp } from 'lucide-react';

export default function AdminDashboard() {
  const stats = [
    { title: 'Total Siswa', value: '1,240', icon: GraduationCap, color: 'bg-blue-500', trend: '+12% dari bulan lalu' },
    { title: 'Total Guru', value: '84', icon: Users, color: 'bg-indigo-500', trend: '+2% dari bulan lalu' },
    { title: 'Total Kelas', value: '32', icon: BookOpen, color: 'bg-emerald-500', trend: 'Tetap' },
    { title: 'Pendapatan Bulan Ini', value: 'Rp 45.2M', icon: TrendingUp, color: 'bg-purple-500', trend: '+5% dari bulan lalu' },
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
                  <h3 className="text-3xl font-bold text-gray-800 mt-2 tracking-tight">{stat.value}</h3>
                </div>
                <div className={`p-3 rounded-xl ${stat.color} text-white shadow-sm group-hover:scale-110 transition-transform`}>
                  <Icon size={24} />
                </div>
              </div>
              <div className="mt-4 flex items-center text-sm">
                <span className="text-emerald-500 font-medium bg-emerald-50 px-2 py-0.5 rounded-full">
                  {stat.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Placeholder for Charts / Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col items-center justify-center min-h-[300px] text-gray-400">
          <TrendingUp size={48} className="mb-4 opacity-20" />
          <p>Grafik Aktivitas Sekolah (Segera Hadir)</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex flex-col items-center justify-center min-h-[300px] text-gray-400">
          <Users size={48} className="mb-4 opacity-20" />
          <p>Aktivitas Terbaru</p>
        </div>
      </div>
    </div>
  );
}
