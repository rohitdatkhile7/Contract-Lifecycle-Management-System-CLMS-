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
import { RequestDetailPage, RequestsListPage } from '../features/requests/RequestsPages';
import { TasksPage } from '../features/tasks/TasksPage';
import { ContractTypesConfigPage } from '../features/contract-types/ContractTypesConfigPage';
import { FormBuilderPage, FormsListPage } from '../features/forms/FormBuilderPages';
import { TemplateBuilderPage, TemplatesListPage } from '../features/templates/TemplatesPages';
import { ClauseLibraryPage } from '../features/clauses/ClauseLibraryPage';
import { DraftingWorkspacePage } from '../features/drafting/DraftingWorkspacePage';
import { WorkflowBuilderPage, WorkflowsListPage } from '../features/workflows/WorkflowsPages';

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

        {/* Phase 2 Modules */}
        <Route
          path="requests"
          element={
            <ProtectedRoute permission="requests:read">
              <RequestsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="my-requests"
          element={
            <ProtectedRoute permission="requests:read">
              <RequestsListPage mineOnly />
            </ProtectedRoute>
          }
        />
        <Route
          path="requests/:id"
          element={
            <ProtectedRoute permission="requests:read">
              <RequestDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="tasks"
          element={
            <ProtectedRoute permission="tasks:read">
              <TasksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="contract-types"
          element={
            <ProtectedRoute permission="contracts:read">
              <ContractTypesConfigPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="forms"
          element={
            <ProtectedRoute permission="forms:read">
              <FormsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="forms/:id/builder"
          element={
            <ProtectedRoute permission="forms:read">
              <FormBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="templates"
          element={
            <ProtectedRoute permission="templates:read">
              <TemplatesListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="templates/:id/builder"
          element={
            <ProtectedRoute permission="templates:read">
              <TemplateBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="clauses"
          element={
            <ProtectedRoute permission="clauses:read">
              <ClauseLibraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="contracts/:id/draft"
          element={
            <ProtectedRoute permission="drafts:read">
              <DraftingWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="workflows"
          element={
            <ProtectedRoute permission="workflows:read">
              <WorkflowsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="workflows/:id/builder"
          element={
            <ProtectedRoute permission="workflows:read">
              <WorkflowBuilderPage />
            </ProtectedRoute>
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
