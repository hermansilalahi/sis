import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import AdminLayout from './components/layout/AdminLayout';
import DashboardHome from './pages/DashboardHome';
import UserManagement from './pages/UserManagement';
import MobileUsers from './pages/MobileUsers';
import Students from './pages/Students';
import Classes from './pages/Classes';
import Teachers from './pages/Teachers';
import Courses from './pages/Courses';
import Schedule from './pages/Schedule';
import Rooms from './pages/Rooms';
import Majors from './pages/Majors';
import Penilaian from './pages/Penilaian';
import SppPayment from './pages/SppPayment';
import SppSettings from './pages/SppSettings';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          
          {/* Protected Dashboard Routes */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardHome />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="mobile-users" element={<MobileUsers />} />
            <Route path="students" element={<Students />} />
            <Route path="classes" element={<Classes />} />
            <Route path="teachers" element={<Teachers />} />
            <Route path="courses" element={<Courses />} />
            <Route path="majors" element={<Majors />} />
            <Route path="rooms" element={<Rooms />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="penilaian" element={<Penilaian />} />
            <Route path="spp" element={<SppPayment />} />
            <Route path="spp-settings" element={<SppSettings />} />
            {/* Add more nested routes here later */}
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
