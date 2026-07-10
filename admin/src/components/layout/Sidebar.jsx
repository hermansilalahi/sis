import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  GraduationCap,
  Library,
  BookOpen, 
  Calendar,
  MapPin,
  Settings,
  ShieldCheck,
  X,
  LogOut,
  Smartphone,
  ClipboardList,
  CreditCard
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Kelas', path: '/dashboard/classes', icon: Library },
  { name: 'Siswa', path: '/dashboard/students', icon: GraduationCap },
  { name: 'Guru', path: '/dashboard/teachers', icon: Users },
  { name: 'Mata Pelajaran', path: '/dashboard/courses', icon: BookOpen },
  { name: 'Penilaian', path: '/dashboard/penilaian', icon: ClipboardList },
  { name: 'Jurusan', path: '/dashboard/majors', icon: GraduationCap },
  { name: 'Ruangan', path: '/dashboard/rooms', icon: MapPin },
  { name: 'Jadwal', path: '/dashboard/schedule', icon: Calendar },
  { name: 'Pembayaran SPP', path: '/dashboard/spp', icon: CreditCard },
  { name: 'Pengaturan SPP', path: '/dashboard/spp-settings', icon: Settings },
];

export default function Sidebar({ isOpen, setIsOpen }) {
  const location = useLocation();
  const { userRole } = useAuth();

  const isRouteActive = (itemPath) => {
    if (itemPath === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(itemPath);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-sm lg:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside className={`
        fixed top-0 left-0 z-50 h-screen w-64 bg-white border-r border-gray-100 flex flex-col transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo Section */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm shadow-indigo-600/20">
              <span className="text-white font-bold text-lg leading-none">S</span>
            </div>
            <span className="text-xl font-bold text-gray-900 tracking-tight">
              SIS {userRole ? userRole.charAt(0).toUpperCase() + userRole.slice(1).toLowerCase() : 'Loading...'}
            </span>
          </div>
          <button 
            className="lg:hidden p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto py-5 px-4 space-y-1">
          {navItems.map((item) => {
            // Hide specific menus for guru
            if (userRole?.toLowerCase() === 'guru' && ['Guru', 'Jurusan', 'Ruangan', 'Pembayaran SPP'].includes(item.name)) {
              return null;
            }
            // Hide specific menus for bendahara
            if (userRole?.toLowerCase() === 'bendahara' && !['Dashboard', 'Pembayaran SPP'].includes(item.name)) {
              return null;
            }
            const active = isRouteActive(item.path);
            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group
                  ${active 
                    ? 'bg-indigo-50/80 text-indigo-700 shadow-sm shadow-indigo-100/50' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
                onClick={() => setIsOpen(false)}
              >
                <item.icon 
                  size={20} 
                  className={`transition-colors duration-200 ${active ? 'text-indigo-600' : 'text-gray-400 group-hover:text-gray-600'}`} 
                  strokeWidth={active ? 2.5 : 2}
                />
                {item.name}
              </NavLink>
            );
          })}
          
          {/* Admin Only Route */}
          {userRole?.toLowerCase() === 'admin' && (
            <div className="pt-4 mt-4 border-t border-gray-100 space-y-1">
              <div className="px-3 mb-2 text-xs font-bold text-gray-400 uppercase tracking-wider">Akses Admin</div>
              <NavLink
                to="/dashboard/users"
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group
                  ${isRouteActive('/dashboard/users') 
                    ? 'bg-purple-50/80 text-purple-700 shadow-sm shadow-purple-100/50' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
                onClick={() => setIsOpen(false)}
              >
                <ShieldCheck 
                  size={20} 
                  className={`transition-colors duration-200 ${isRouteActive('/dashboard/users') ? 'text-purple-600' : 'text-gray-400 group-hover:text-gray-600'}`} 
                  strokeWidth={isRouteActive('/dashboard/users') ? 2.5 : 2}
                />
                Pengguna Web
              </NavLink>
              
              <NavLink
                to="/dashboard/mobile-users"
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group
                  ${isRouteActive('/dashboard/mobile-users') 
                    ? 'bg-purple-50/80 text-purple-700 shadow-sm shadow-purple-100/50' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
                onClick={() => setIsOpen(false)}
              >
                <Smartphone 
                  size={20} 
                  className={`transition-colors duration-200 ${isRouteActive('/dashboard/mobile-users') ? 'text-purple-600' : 'text-gray-400 group-hover:text-gray-600'}`} 
                  strokeWidth={isRouteActive('/dashboard/mobile-users') ? 2.5 : 2}
                />
                Pengguna Mobile
              </NavLink>
            </div>
          )}
        </div>

        {/* Bottom Section (Settings) */}
        <div className="p-4 border-t border-gray-100">
          <NavLink
            to="/dashboard/settings"
            className={({ isActive }) => `
              flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group
              ${isActive 
                ? 'bg-gray-100 text-gray-900' 
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }
            `}
            onClick={() => setIsOpen(false)}
          >
            <Settings size={20} className="text-gray-400 group-hover:text-gray-600" />
            Pengaturan
          </NavLink>
        </div>
      </aside>
    </>
  );
}
