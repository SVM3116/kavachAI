import React, { useState, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

// Core Pages (Static imports for immediate landing/login speed)
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { StationDashboard } from './pages/dashboard/StationDashboard';
import { NotFoundPage } from './pages/NotFoundPage';

// Helper for Vite Code-Splitting Chunk Load Error Recovery (prevents 404 blank screens on Cloud Run deployment)
const safeLazy = (importFn) => {
  return lazy(() =>
    importFn().catch((err) => {
      console.error("Vite chunk loading failed, triggering auto-recovery reload:", err);
      const reloadKey = 'kavach_chunk_reload_attempt';
      const lastReload = sessionStorage.getItem(reloadKey);
      if (!lastReload) {
        sessionStorage.setItem(reloadKey, 'true');
        window.location.reload();
      } else {
        sessionStorage.removeItem(reloadKey);
      }
      throw err;
    })
  );
};

// Lazy Loaded Heavy Modules (Vite Code Splitting with Auto-Recovery)
const DeveloperPanel = safeLazy(() => import('./pages/dashboard/DeveloperPanel').then(m => ({ default: m.DeveloperPanel })));
const CloudMonitoringPage = safeLazy(() => import('./pages/developer/CloudMonitoringPage').then(m => ({ default: m.CloudMonitoringPage })));
const ComplaintModule = safeLazy(() => import('./pages/modules/ComplaintModule').then(m => ({ default: m.ComplaintModule })));
const PanchanamaModule = safeLazy(() => import('./pages/panchanama/PanchanamaModule').then(m => ({ default: m.PanchanamaModule })));
const PanchanamaRegistryPage = safeLazy(() => import('./pages/panchanama/PanchanamaRegistryPage').then(m => ({ default: m.PanchanamaRegistryPage })));
const InquestModule = safeLazy(() => import('./pages/inquest/InquestModule').then(m => ({ default: m.InquestModule })));
const InquestRegistryPage = safeLazy(() => import('./pages/inquest/InquestRegistryPage').then(m => ({ default: m.InquestRegistryPage })));
const WitnessModule = safeLazy(() => import('./pages/witness/WitnessModule').then(m => ({ default: m.WitnessModule })));
const WitnessRegistryPage = safeLazy(() => import('./pages/witness/WitnessRegistryPage').then(m => ({ default: m.WitnessRegistryPage })));
const ComplaintRegistryPage = safeLazy(() => import('./pages/ComplaintRegistryPage').then(m => ({ default: m.ComplaintRegistryPage })));
const RegisterPage = safeLazy(() => import('./pages/RegisterPage').then(m => ({ default: m.RegisterPage })));
const PrivacyPolicyPage = safeLazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsPage = safeLazy(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const DisclaimerPage = safeLazy(() => import('./pages/DisclaimerPage').then(m => ({ default: m.DisclaimerPage })));
const UserManualPage = safeLazy(() => import('./pages/UserManualPage').then(m => ({ default: m.UserManualPage })));

// Components
import { Sidebar } from './components/layout/Sidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { Footer } from './components/layout/Footer';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ComingSoon } from './components/common/ComingSoon';
import { InactivityTimer } from './components/common/InactivityTimer';

// React Error Boundary Component to prevent white screen crashes
class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught Error Boundary catch:", error, errorInfo);
  }

  handleReload = () => {
    sessionStorage.removeItem('kavach_chunk_reload_attempt');
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '70vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            maxWidth: '480px',
            width: '100%',
            padding: '2rem',
            textAlign: 'center',
            boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.1)',
            border: '1px solid #cbd5e1'
          }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem'
            }}>
              <span style={{ fontSize: '22px' }}>⚠️</span>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', color: '#0f172a', fontSize: '18px', fontWeight: '700' }}>
              Workstation Refresh Required
            </h3>
            <p style={{ margin: '0 0 1.5rem', color: '#64748b', fontSize: '13px', lineHeight: '1.5' }}>
              A workstation update or asset version change was detected. Click below to reload your station session cleanly.
            </p>
            {this.state.error && (
              <div style={{
                textAlign: 'left',
                backgroundColor: '#fef2f2',
                border: '1px solid #fca5a5',
                color: '#991b1b',
                padding: '0.75rem',
                borderRadius: '8px',
                fontSize: '11.5px',
                marginBottom: '1rem',
                maxHeight: '120px',
                overflowY: 'auto',
                fontFamily: 'monospace'
              }}>
                {this.state.error.message || String(this.state.error)}
              </div>
            )}
            <button
              onClick={this.handleReload}
              style={{
                backgroundColor: 'var(--color-saffron, #d4860b)',
                color: 'var(--color-navy, #0f172a)',
                border: 'none',
                padding: '0.75rem 1.5rem',
                borderRadius: '8px',
                fontWeight: '700',
                fontSize: '14px',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(212, 134, 11, 0.25)'
              }}
            >
              ↻ Refresh Workstation
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '300px' }}>
    <div style={{ color: 'var(--color-saffron, #d4860b)', fontWeight: 700 }}>Loading Workstation Module...</div>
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
            <AppErrorBoundary>
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </AppErrorBoundary>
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
        <Route path="/user-manual" element={<UserManualPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-and-conditions" element={<TermsPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />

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
            path="/developer/monitoring"
            element={
              <ProtectedRoute requiredPermission="canAccessDeveloperPanel">
                <CloudMonitoringPage />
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
            path="/panchanama/*"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <PanchanamaModule />
              </ProtectedRoute>
            }
          />

          <Route
            path="/panchanama-registry"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <PanchanamaRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/panchanama-registry/:id"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <PanchanamaRegistryPage />
              </ProtectedRoute>
            }
          />
          
          {/* ── Inquest Module Routes ─────────────────────────────────────── */}
          <Route
            path="/inquest/*"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <InquestModule />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inquest-registry"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <InquestRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inquest-registry/:id"
            element={
              <ProtectedRoute requiredPermission="canAccessPanchanama">
                <InquestRegistryPage />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/witness/*"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <WitnessModule />
              </ProtectedRoute>
            }
          />
          <Route
            path="/witness"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <WitnessModule />
              </ProtectedRoute>
            }
          />
          <Route
            path="/witness/registry"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <WitnessRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/witness-registry"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <WitnessRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/witness-registry/:id"
            element={
              <ProtectedRoute requiredPermission="canAccessWitness">
                <WitnessRegistryPage />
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
        </Route>

        {/* Fallback Catch-All */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Router>
  );
};

export default App;
