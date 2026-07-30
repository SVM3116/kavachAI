import React, { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Core Pages (Static imports for immediate landing/login speed)
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { StationDashboard } from './pages/dashboard/StationDashboard';
import { NotFoundPage } from './pages/NotFoundPage';

// Lazy Loaded Heavy Modules (Vite Code Splitting)
const DeveloperPanel = lazy(() => import('./pages/dashboard/DeveloperPanel').then(m => ({ default: m.DeveloperPanel })));
const ComplaintModule = lazy(() => import('./pages/modules/ComplaintModule').then(m => ({ default: m.ComplaintModule })));
const ComplaintRegistryPage = lazy(() => import('./pages/ComplaintRegistryPage').then(m => ({ default: m.ComplaintRegistryPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const DisclaimerPage = lazy(() => import('./pages/DisclaimerPage').then(m => ({ default: m.DisclaimerPage })));

// Components
import { Sidebar } from './components/layout/Sidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ComingSoon } from './components/common/ComingSoon';
import { InactivityTimer } from './components/common/InactivityTimer';

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '300px' }}>
    <div style={{ color: '#0284c7', fontWeight: 600 }}>Loading...</div>
  </div>
);

// Layout Wrapper
const AppLayout = () => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar 
        isCollapsed={isSidebarCollapsed} 
        setIsCollapsed={setIsSidebarCollapsed} 
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />
      {isMobileOpen && (
        <div className="sidebar-backdrop no-print" onClick={() => setIsMobileOpen(false)} />
      )}
      <div className={`main-wrapper ${isSidebarCollapsed ? 'collapsed' : ''}`}>
        <TopNavbar 
          onToggleMobileSidebar={() => setIsMobileOpen(!isMobileOpen)} 
          isSidebarCollapsed={isSidebarCollapsed}
          setIsSidebarCollapsed={setIsSidebarCollapsed}
        />
        <div className="page-content-wrapper">
          <main className="page-content">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
};

// Dashboard Router Component - routes user to correct dashboard based on role
const DashboardSelector = () => {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  switch (user.role) {
    case 'developer':
      return <Navigate to="/developer-panel" replace />;
    case 'system_admin':
    case 'officer':
      return <StationDashboard />;
    default:
      return <Navigate to="/login" replace />;
  }
};

export const App = () => {
  return (
    <Router>
      <InactivityTimer />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Protected System Shell Routes */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardSelector />} />
          
          <Route
            path="/developer-panel"
            element={
              <ProtectedRoute requiredPermission="canAccessDeveloperPanel">
                <DeveloperPanel />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/complaints/*"
            element={
              <ProtectedRoute requiredPermission="canAccessComplaints">
                <ComplaintModule />
              </ProtectedRoute>
            }
          />

          <Route
            path="/cases"
            element={
              <ProtectedRoute requiredPermission="canAccessCases">
                <ComplaintRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cases/:caseRefNo"
            element={
              <ProtectedRoute requiredPermission="canAccessCases">
                <ComplaintRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cases/:caseRefNo/edit"
            element={
              <ProtectedRoute requiredPermission="canAccessCases">
                <ComplaintRegistryPage />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/panchanama"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <ComingSoon moduleName="panchanama" />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/witness"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <ComingSoon moduleName="witness" />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/inquest"
            element={
              <ProtectedRoute requiredPermission="canAccessInquest">
                <ComingSoon moduleName="inquest" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/accounts"
            element={
              <ProtectedRoute requiredPermission="canManageAccounts">
                <RegisterPage />
              </ProtectedRoute>
            }
          />

          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-and-conditions" element={<TermsPage />} />
          <Route path="/disclaimer" element={<DisclaimerPage />} />
        </Route>

        {/* Fallback Catch-All */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Router>
  );
};

export default App;
