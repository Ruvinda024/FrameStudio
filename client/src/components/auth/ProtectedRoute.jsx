import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import PublicLayout from '../layout/PublicLayout';
import GoldButton from '../common/GoldButton';
import { LoadingState } from '../common/StateFeedback';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <PublicLayout>
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container">
            <LoadingState message="Verifying studio session..." />
          </div>
        </section>
      </PublicLayout>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.map((r) => r.toLowerCase()).includes(String(user.role).toLowerCase())
  ) {
    return (
      <PublicLayout>
        <section className="fs-section fs-surface-obsidian" style={{ paddingTop: '9rem' }}>
          <div className="container" style={{ maxWidth: '640px' }}>
            <div className="p-5 border border-warning-subtle bg-dark bg-opacity-50 text-center">
              <i className="bi bi-shield-lock fs-1 fs-text-gold d-block mb-3" />
              <h1 className="h3 text-light mb-2">Access Restricted</h1>
              <p className="fs-text-muted-light mb-4">
                Your current role (<strong>{user.role.toUpperCase()}</strong>) does not have
                permission to open this area.
              </p>
              <div className="d-flex justify-content-center gap-3">
                <GoldButton variant="gold" size="sm" to="/profile">
                  Return to My Profile
                </GoldButton>
                <GoldButton variant="outline-gold" size="sm" to="/">
                  Home
                </GoldButton>
              </div>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  return children;
}
