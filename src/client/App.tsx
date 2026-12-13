import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/admin/AdminLayout';
import { ToastProvider } from './components/common/Toast';
import { AuthProvider } from './context/AuthContext';
import { PlatformProvider } from './context/PlatformContext';
import { FieldsPage } from './pages/FieldsPage';
import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { RegistrationPage } from './pages/RegistrationPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AdminActivityLogsPage } from './pages/admin/AdminActivityLogsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminFieldsPage } from './pages/admin/AdminFieldsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminParticipantDetailsPage } from './pages/admin/AdminParticipantDetailsPage';
import { AdminRegistrationControlPage } from './pages/admin/AdminRegistrationControlPage';
import { AdminRegistrationsPage } from './pages/admin/AdminRegistrationsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export function App() {
  return (
    <ToastProvider>
      <PlatformProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Portal Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/fields" element={<FieldsPage />} />
              <Route path="/register" element={<RegistrationPage />} />
              <Route path="/register/:fieldId" element={<RegistrationPage />} />
              <Route path="/track" element={<TrackOrderPage />} />
              <Route path="/privacy" element={<LegalPage type="privacy" />} />
              <Route path="/terms" element={<LegalPage type="terms" />} />

              {/* Admin Authentication */}
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Protected Admin Dashboard Routes */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="registrations" element={<AdminRegistrationsPage />} />
                <Route path="registrations/:id" element={<AdminParticipantDetailsPage />} />
                <Route path="fields" element={<AdminFieldsPage />} />
                <Route path="registration-control" element={<AdminRegistrationControlPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="activity-logs" element={<AdminActivityLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </PlatformProvider>
    </ToastProvider>
  );
}

export default App;
