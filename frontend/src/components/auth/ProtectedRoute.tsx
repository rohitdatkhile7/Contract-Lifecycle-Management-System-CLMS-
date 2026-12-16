import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { hasPermission } from '../../utils/permissions';

export function ProtectedRoute({
  children,
  permission,
}: {
  children: React.ReactNode;
  permission?: string;
}) {
  const { accessToken, user, initialized } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!initialized || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
          <p className="text-xs font-medium text-secondary">Initializing enterprise workspace...</p>
        </div>
      </div>
    );
  }

  if (permission && !hasPermission(user.permissions, permission)) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-subtle bg-surface p-12 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-danger-soft text-danger">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h2 className="text-sm font-semibold text-primary">Access Restricted</h2>
        <p className="mt-1 text-xs text-secondary max-w-md">
          Your role does not include the{' '}
          <code className="font-mono text-[11px] bg-elevated px-1.5 py-0.5 rounded border border-subtle">
            {permission}
          </code>{' '}
          permission required for this module.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const user = useAppSelector((s) => s.auth.user);
  if (!hasPermission(user?.permissions, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
