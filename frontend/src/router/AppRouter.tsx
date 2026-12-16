import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterOrganizationPage,
  ResetPasswordPage,
} from '../features/auth/AuthPages';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ContractsListPage } from '../features/contracts/ContractsListPage';
import { ContractDetailPage } from '../features/contracts/ContractDetailPage';
import {
  CounterpartiesListPage,
  CounterpartyDetailPage,
} from '../features/counterparties/CounterpartiesPages';
import { DepartmentsPage } from '../features/departments/DepartmentsPage';
import { UserProfilePage, UsersAndRolesPage } from '../features/users/UsersRolesPages';
import {
  AuditLogsPage,
  FutureModulePage,
  NotificationsPage,
  OrganizationSettingsPage,
} from '../features/admin/AdminAndSystemPages';

export function AppRouter() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterOrganizationPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Protected Enterprise Workspace */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute permission="dashboard:read">
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts"
          element={
            <ProtectedRoute permission="contracts:read">
              <ContractsListPage title="Contracts" />
            </ProtectedRoute>
          }
        />
        <Route
          path="repository"
          element={
            <ProtectedRoute permission="contracts:read">
              <ContractsListPage title="Contract Repository" />
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts/:id"
          element={
            <ProtectedRoute permission="contracts:read">
              <ContractDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="counterparties"
          element={
            <ProtectedRoute permission="counterparties:read">
              <CounterpartiesListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="counterparties/:id"
          element={
            <ProtectedRoute permission="counterparties:read">
              <CounterpartyDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="departments"
          element={
            <ProtectedRoute permission="departments:read">
              <DepartmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute permission="users:read">
              <UsersAndRolesPage />
            </ProtectedRoute>
          }
        />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="audit-logs"
          element={
            <ProtectedRoute permission="audit:read">
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute permission="organizations:read">
              <OrganizationSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route path="profile" element={<UserProfilePage />} />

        {/* Future Phase Modules (Navigation & Architecture Ready) */}
        <Route
          path="requests"
          element={
            <FutureModulePage
              title="Contract Requests & Self-Service Intake"
              phase="Planned: Phase 2"
              description="Dynamic business intake forms, automated template assembly, and clause library governance."
              capabilities={[
                'Self-service intake questionnaires per department & contract type',
                'Automated template generation with dynamic variable substitution',
                'Centralized Legal Clause Library with approved fallback clauses',
                'Seamless conversion from approved request into active contract record',
              ]}
            />
          }
        />
        <Route
          path="reports"
          element={
            <FutureModulePage
              title="Enterprise Analytics & Custom Reports"
              phase="Planned: Phase 6"
              description="Executive cycle-time intelligence, SLA compliance tracking, and scheduled compliance exports."
              capabilities={[
                'Contract turnaround & negotiation bottleneck analytics',
                'Obligation & renewal forecast reporting across fiscal quarters',
                'Custom report builder with scheduled CSV & PDF exports',
                'CRM/ERP bi-directional reconciliation metrics',
              ]}
            />
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
