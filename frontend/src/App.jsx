import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LoadingSpinner from './components/LoadingSpinner';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

import AdminLoginPage from './pages/auth/AdminLoginPage';
import ForcePasswordChangePage from './pages/auth/ForcePasswordChangePage';
import StudentLoginPage from './pages/auth/StudentLoginPage';

import StudentGuidelinesPage from './pages/student/StudentGuidelinesPage';
import StudentHomePage from './pages/student/StudentHomePage';
import StudentPointsPage from './pages/student/StudentPointsPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudentScoreboardPage from './pages/student/StudentScoreboardPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminGuidelinesPage from './pages/admin/AdminGuidelinesPage';
import AdminLeaderboardsPage from './pages/admin/AdminLeaderboardsPage';
import AdminPointsPage from './pages/admin/AdminPointsPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminStudentsPage from './pages/admin/AdminStudentsPage';
import AdminVerificationsPage from './pages/admin/AdminVerificationsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner label="Loading TECH THIRUVIZHA 1.0..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
  if (user.must_change_password) return <Navigate to="/change-password" replace />;
  return <Navigate to="/student/home" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<StudentLoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/change-password"
              element={
                <ProtectedRoute allowMustChange>
                  <ForcePasswordChangePage />
                </ProtectedRoute>
              }
            />

            {/* Student Portal */}
            <Route
              path="/student/home"
              element={
                <ProtectedRoute role="STUDENT">
                  <StudentHomePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/scoreboard"
              element={
                <ProtectedRoute role="STUDENT">
                  <StudentScoreboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/points"
              element={
                <ProtectedRoute role="STUDENT">
                  <StudentPointsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/guidelines"
              element={
                <ProtectedRoute role="STUDENT">
                  <StudentGuidelinesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/profile"
              element={
                <ProtectedRoute role="STUDENT">
                  <StudentProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Portal */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminStudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/verifications"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminVerificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/points"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminPointsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/leaderboards"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminLeaderboardsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/guidelines"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminGuidelinesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
