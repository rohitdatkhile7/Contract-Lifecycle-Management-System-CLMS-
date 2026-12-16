import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import {
  ClauseLibrarySkeleton,
  ContractDetailSkeleton,
  DashboardSkeleton,
  DraftingSkeleton,
  FormSkeleton,
  ListSkeleton,
  NotificationsSkeleton,
  TableSkeleton,
  TemplateLibrarySkeleton,
  WorkflowSkeleton,
} from '../components/skeletons';
import { PageLoader } from '../components/loaders';

const LoginPage = lazy(() =>
  import('../features/auth/AuthPages').then((m) => ({ default: m.LoginPage }))
);
const RegisterOrganizationPage = lazy(() =>
  import('../features/auth/AuthPages').then((m) => ({ default: m.RegisterOrganizationPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('../features/auth/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);

const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ContractsListPage = lazy(() =>
  import('../features/contracts/ContractsListPage').then((m) => ({ default: m.ContractsListPage }))
);
const ContractDetailPage = lazy(() =>
  import('../features/contracts/ContractDetailPage').then((m) => ({
    default: m.ContractDetailPage,
  }))
);
const CounterpartiesListPage = lazy(() =>
  import('../features/counterparties/CounterpartiesPages').then((m) => ({
    default: m.CounterpartiesListPage,
  }))
);
const CounterpartyDetailPage = lazy(() =>
  import('../features/counterparties/CounterpartiesPages').then((m) => ({
    default: m.CounterpartyDetailPage,
  }))
);
const DepartmentsPage = lazy(() =>
  import('../features/departments/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage }))
);
const UsersAndRolesPage = lazy(() =>
  import('../features/users/UsersRolesPages').then((m) => ({ default: m.UsersAndRolesPage }))
);
const UserProfilePage = lazy(() =>
  import('../features/users/UsersRolesPages').then((m) => ({ default: m.UserProfilePage }))
);
const NotificationsPage = lazy(() =>
  import('../features/admin/AdminAndSystemPages').then((m) => ({ default: m.NotificationsPage }))
);
const AuditLogsPage = lazy(() =>
  import('../features/admin/AdminAndSystemPages').then((m) => ({ default: m.AuditLogsPage }))
);
const OrganizationSettingsPage = lazy(() =>
  import('../features/admin/AdminAndSystemPages').then((m) => ({
    default: m.OrganizationSettingsPage,
  }))
);
const FutureModulePage = lazy(() =>
  import('../features/admin/AdminAndSystemPages').then((m) => ({ default: m.FutureModulePage }))
);
const RequestsListPage = lazy(() =>
  import('../features/requests/RequestsPages').then((m) => ({ default: m.RequestsListPage }))
);
const RequestDetailPage = lazy(() =>
  import('../features/requests/RequestsPages').then((m) => ({ default: m.RequestDetailPage }))
);
const TasksPage = lazy(() =>
  import('../features/tasks/TasksPage').then((m) => ({ default: m.TasksPage }))
);
const ContractTypesConfigPage = lazy(() =>
  import('../features/contract-types/ContractTypesConfigPage').then((m) => ({
    default: m.ContractTypesConfigPage,
  }))
);
const FormsListPage = lazy(() =>
  import('../features/forms/FormBuilderPages').then((m) => ({ default: m.FormsListPage }))
);
const FormBuilderPage = lazy(() =>
  import('../features/forms/FormBuilderPages').then((m) => ({ default: m.FormBuilderPage }))
);
const TemplatesListPage = lazy(() =>
  import('../features/templates/TemplatesPages').then((m) => ({ default: m.TemplatesListPage }))
);
const TemplateBuilderPage = lazy(() =>
  import('../features/templates/TemplatesPages').then((m) => ({ default: m.TemplateBuilderPage }))
);
const ClauseLibraryPage = lazy(() =>
  import('../features/clauses/ClauseLibraryPage').then((m) => ({ default: m.ClauseLibraryPage }))
);
const DraftingIndexPage = lazy(() =>
  import('../features/drafting/DraftingWorkspacePage').then((m) => ({
    default: m.DraftingIndexPage,
  }))
);
const DraftingWorkspacePage = lazy(() =>
  import('../features/drafting/DraftingWorkspacePage').then((m) => ({
    default: m.DraftingWorkspacePage,
  }))
);
const WorkflowsListPage = lazy(() =>
  import('../features/workflows/WorkflowsPages').then((m) => ({ default: m.WorkflowsListPage }))
);
const WorkflowBuilderPage = lazy(() =>
  import('../features/workflows/WorkflowsPages').then((m) => ({
    default: m.WorkflowBuilderPage,
  }))
);

function wrapLazy(node: React.ReactNode, fallback?: React.ReactNode) {
  return <Suspense fallback={fallback || <TableSkeleton rows={6} columns={5} />}>{node}</Suspense>;
}

export function AppRouter() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={wrapLazy(<LoginPage />, <PageLoader message="Loading authentication..." />)} />
      <Route path="/register" element={wrapLazy(<RegisterOrganizationPage />, <PageLoader message="Loading workspace setup..." />)} />
      <Route path="/forgot-password" element={wrapLazy(<ForgotPasswordPage />, <PageLoader />)} />
      <Route path="/reset-password" element={wrapLazy(<ResetPasswordPage />, <PageLoader />)} />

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
              {wrapLazy(<DashboardPage />, <DashboardSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts"
          element={
            <ProtectedRoute permission="contracts:read">
              {wrapLazy(<ContractsListPage title="All Contracts" />, <TableSkeleton rows={8} columns={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="repository"
          element={
            <ProtectedRoute permission="contracts:read">
              {wrapLazy(<ContractsListPage title="Contract Repository" />, <TableSkeleton rows={8} columns={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts/:id"
          element={
            <ProtectedRoute permission="contracts:read">
              {wrapLazy(<ContractDetailPage />, <ContractDetailSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="counterparties"
          element={
            <ProtectedRoute permission="counterparties:read">
              {wrapLazy(<CounterpartiesListPage />, <TableSkeleton rows={6} columns={5} showActions />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="counterparties/:id"
          element={
            <ProtectedRoute permission="counterparties:read">
              {wrapLazy(<CounterpartyDetailPage />, <ContractDetailSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="departments"
          element={
            <ProtectedRoute permission="departments:read">
              {wrapLazy(<DepartmentsPage />, <TemplateLibrarySkeleton cards={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute permission="users:read">
              {wrapLazy(<UsersAndRolesPage />, <TableSkeleton rows={6} columns={5} showAvatar showActions />)}
            </ProtectedRoute>
          }
        />
        <Route path="notifications" element={wrapLazy(<NotificationsPage />, <NotificationsSkeleton />)} />
        <Route
          path="audit-logs"
          element={
            <ProtectedRoute permission="audit:read">
              {wrapLazy(<AuditLogsPage />, <TableSkeleton rows={8} columns={5} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute permission="organizations:read">
              {wrapLazy(<OrganizationSettingsPage />, <FormSkeleton fields={6} />)}
            </ProtectedRoute>
          }
        />
        <Route path="profile" element={wrapLazy(<UserProfilePage />, <FormSkeleton fields={5} />)} />

        {/* Phase 2 Modules */}
        <Route
          path="requests"
          element={
            <ProtectedRoute permission="requests:read">
              {wrapLazy(<RequestsListPage />, <TableSkeleton rows={6} columns={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="my-requests"
          element={
            <ProtectedRoute permission="requests:read">
              {wrapLazy(<RequestsListPage mineOnly />, <TableSkeleton rows={6} columns={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="requests/:id"
          element={
            <ProtectedRoute permission="requests:read">
              {wrapLazy(<RequestDetailPage />, <ContractDetailSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="tasks"
          element={
            <ProtectedRoute permission="tasks:read">
              {wrapLazy(<TasksPage />, <ListSkeleton rows={5} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="contract-types"
          element={
            <ProtectedRoute permission="contracts:read">
              {wrapLazy(<ContractTypesConfigPage />, <TableSkeleton rows={6} columns={6} showActions />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="forms"
          element={
            <ProtectedRoute permission="forms:read">
              {wrapLazy(<FormsListPage />, <TemplateLibrarySkeleton cards={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="forms/:id/builder"
          element={
            <ProtectedRoute permission="forms:read">
              {wrapLazy(<FormBuilderPage />, <FormSkeleton fields={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="templates"
          element={
            <ProtectedRoute permission="templates:read">
              {wrapLazy(<TemplatesListPage />, <TemplateLibrarySkeleton cards={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="templates/:id/builder"
          element={
            <ProtectedRoute permission="templates:read">
              {wrapLazy(<TemplateBuilderPage />, <DraftingSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="clauses"
          element={
            <ProtectedRoute permission="clauses:read">
              {wrapLazy(<ClauseLibraryPage />, <ClauseLibrarySkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="drafting"
          element={
            <ProtectedRoute permission="drafts:read">
              {wrapLazy(<DraftingIndexPage />, <TemplateLibrarySkeleton cards={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts/:id/draft"
          element={
            <ProtectedRoute permission="drafts:read">
              {wrapLazy(<DraftingWorkspacePage />, <DraftingSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="workflows"
          element={
            <ProtectedRoute permission="workflows:read">
              {wrapLazy(<WorkflowsListPage />, <TemplateLibrarySkeleton cards={6} />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="workflows/:id/builder"
          element={
            <ProtectedRoute permission="workflows:read">
              {wrapLazy(<WorkflowBuilderPage />, <WorkflowSkeleton />)}
            </ProtectedRoute>
          }
        />
        <Route
          path="reports"
          element={wrapLazy(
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
          )}
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
