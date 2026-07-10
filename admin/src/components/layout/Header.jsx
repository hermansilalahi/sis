import React, { useState } from 'react';
import { Menu, Search, Bell, ChevronDown, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function Header({ onMenuClick }) {
  const { currentUser, userRole, userData, logout } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-4 lg:px-8 z-30 relative transition-all duration-300">
      
      {/* Left section: Mobile menu & Search */}
      <div className="flex items-center gap-4 flex-1">
        <button 
          onClick={onMenuClick}
          className="lg:hidden p-2 -ml-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <Menu size={24} />
        </button>
        
        {/* Search Bar - hidden on very small screens */}
        <div className="hidden sm:flex items-center max-w-md w-full relative">
          <Search size={18} className="absolute left-3 text-gray-400" />
          <input 
            type="text" 
            placeholder="Cari siswa, pelajaran..." 
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border-none rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 transition-all placeholder:text-gray-400"
          />
        </div>
      </div>

      {/* Right section: Notifications & Profile */}
      <div className="flex items-center gap-3 sm:gap-5">
        {/* Mobile Search Icon */}
        <button className="sm:hidden p-2 rounded-full text-gray-500 hover:bg-gray-50 transition-colors">
          <Search size={20} />
        </button>

        <button className="relative p-2 rounded-full text-gray-500 hover:bg-gray-50 transition-colors">
          <Bell size={20} />
          {/* Notification Badge */}
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>

        {/* Divider */}
        <div className="w-px h-8 bg-gray-200 hidden sm:block"></div>

        {/* User Profile with Dropdown */}
        <div className="relative">
          <button 
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-3 hover:bg-gray-50 p-1.5 rounded-xl transition-colors focus:outline-none"
          >
            <div className="w-9 h-9 rounded-full bg-indigo-100 border-2 border-white shadow-sm flex items-center justify-center overflow-hidden">
              <img 
                src={`https://api.dicebear.com/7.x/notionists/svg?seed=${userData?.nama_user || currentUser?.email || 'User'}&backgroundColor=e0e7ff`} 
                alt="Profile" 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="hidden md:flex flex-col items-start">
              <span className="text-sm font-semibold text-gray-700 leading-tight truncate max-w-[150px]">
                {userData?.nama_user || currentUser?.email || 'Pengguna'}
              </span>
              <span className="text-xs text-gray-500 uppercase">{userRole || 'Staf'}</span>
            </div>
            <ChevronDown size={16} className={`text-gray-400 hidden md:block transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
              <button
                onClick={async () => {
                  setIsDropdownOpen(false);
                  await logout();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={18} />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
