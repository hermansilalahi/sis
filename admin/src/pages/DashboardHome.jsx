import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import AdminDashboard from './dashboards/AdminDashboard';
import GuruDashboard from './dashboards/GuruDashboard';
import BendaharaDashboard from './dashboards/BendaharaDashboard';
import { AlertCircle } from 'lucide-react';

export default function DashboardHome() {
  const { userRole, currentUser, userData } = useAuth();

  // Helper to normalize role string (case insensitive)
  const normalizedRole = userRole?.toLowerCase() || '';

  return (
    <div className="space-y-6">
      {/* Universal Welcome Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ringkasan Dashboard</h1>
        </div>
      </div>

      {/* Role-based Dashboard Rendering */}
      {normalizedRole === 'admin' && <AdminDashboard />}
      {normalizedRole === 'guru' && <GuruDashboard />}
      {normalizedRole === 'bendahara' && <BendaharaDashboard />}

      {/* Fallback if role is not recognized */}
      {!['admin', 'guru', 'bendahara'].includes(normalizedRole) && (
        <div className="bg-amber-50 border border-amber-200 p-6 rounded-xl flex items-start gap-4">
          <AlertCircle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-amber-800 font-semibold">Role Tidak Dikenali</h3>
            <p className="text-amber-700/80 text-sm mt-1">Sistem tidak memiliki antarmuka dashboard untuk role "{userRole}". Hubungi administrator sistem Anda.</p>
          </div>
        </div>
      )}
    </div>
  );
}
