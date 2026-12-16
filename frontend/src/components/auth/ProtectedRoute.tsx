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
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (permission && !hasPermission(user.permissions, permission)) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-center">
        <ShieldAlert className="h-10 w-10 text-rose-500 mb-3" />
        <h2 className="text-base font-semibold text-slate-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-slate-500 max-w-md">
          Your current role does not include the <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">{permission}</code> permission required to view this module.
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
