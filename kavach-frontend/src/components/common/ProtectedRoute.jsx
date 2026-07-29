import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = ({ children, requiredPermission }) => {
  const { user, loading, hasPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-off-white)' }}>
        <div className="loading-spinner"></div>
      </div>
    );
  }

  if (!user) {
    // Redirect to login but save current location to return to it
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    // User is logged in but does not have permission for this route
    return <Navigate to="/dashboard" state={{ accessDenied: true }} replace />;
  }

  return children;
};
export default ProtectedRoute;
