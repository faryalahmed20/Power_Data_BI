import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Signup from './pages/Signup';
import AcceptInvitation from './pages/AcceptInvitation';
import InviteHandler from './pages/InviteHandler';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import BusinessSetup from './pages/BusinessSetup';
import BusinessInformation from './pages/BusinessInformation';
import MainHome from './pages/MainHome';
import ManageDashboards from './pages/ManageDashboards';
import ManageMembers from './pages/ManageMembers';
import ManageDataset from './pages/ManageDataset';

import BusinessSettings from './pages/BusinessSettings';
import PersonalSettings from './pages/PersonalSettings';
import Dashboard from './pages/Dashboard';
import EcommercePage from "./pages/EcommercePage";
import BusinessSimulatorPage from './pages/BusinessSimulatorPage';
import AutomatedReportPage from './pages/AutomatedReportPage';
import CrowdMindAIPage from './pages/CrowdMindAIPage';

/**
 * URLNormalizer Component
 * Handles browser normalization of double-slash URLs
 * The backend generates invitation links as: //invite/token/
 * The browser automatically converts this to: /invite/token/
 * This component ensures it's handled correctly
 */
function URLNormalizer({ children }) {
  useEffect(() => {
    // Check if the current URL was originally a double-slash URL
    // We detect this from the browser history state or referrer
    const handleDoubleSlashRedirect = () => {
      // If URL contains /invite/ and we can extract a token, ensure we're on the right route
      const path = window.location.pathname;
      const tokenMatch = path.match(/\/invite\/([a-f0-9\-]+)/i);
      if (tokenMatch && path !== `/invite/${tokenMatch[1]}`) {
        // Normalize the path
        window.history.replaceState(null, '', `/invite/${tokenMatch[1]}`);
      }
    };

    handleDoubleSlashRedirect();
  }, []);

  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <URLNormalizer>
          <Routes>
            {/* Redirect root to login */}
            <Route path="/" element={<Navigate to="/login" replace />} />

            {/* Auth routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/invite/:token" element={<InviteHandler />} />
            <Route path="/accept-invitation" element={<AcceptInvitation />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/reset/:uid/:token" element={<ResetPassword />} />

            {/* Protected Onboarding routes */}
            <Route path="/business-setup" element={<ProtectedRoute><BusinessSetup /></ProtectedRoute>} />
            <Route path="/business-info" element={<ProtectedRoute><BusinessInformation /></ProtectedRoute>} />

            {/* Protected Main Home with nested routes */}
            <Route path="/home" element={<ProtectedRoute><MainHome /></ProtectedRoute>}>
              <Route index element={<Navigate to="/home/dashboards" replace />} />
              <Route path="dashboards" element={<ManageDashboards />} />
              <Route path="members" element={<ManageMembers />} />
              <Route path="dataset" element={<ManageDataset />} />
         
              <Route path="settings" element={<BusinessSettings />} />
              <Route path="personal-settings" element={<PersonalSettings />} />
              <Route path="ecommerce" element={<EcommercePage />} />
              <Route path="business-simulator" element={<BusinessSimulatorPage />} />
              <Route path="automated-reports" element={<AutomatedReportPage />} />
              <Route path="crowdmind-ai" element={<CrowdMindAIPage />} />
            </Route>

            {/* Protected Dashboard routes - standalone, NOT nested in MainHome */}
            <Route path="/dashboard/:id" element={<ProtectedRoute><MainHome><Dashboard /></MainHome></ProtectedRoute>} />
            <Route path="/dashboard/:id/chart/:chartId" element={<ProtectedRoute><MainHome><Dashboard /></MainHome></ProtectedRoute>} />
            

            {/* Catch all - redirect to login */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </URLNormalizer>
      </Router>
    </AuthProvider>
  );
}
