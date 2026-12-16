# Role & Permission Matrix (Configurable RBAC)

Permissions are stored as atomic `module:action` records in the `permissions` table and mapped per organization via `role_permissions`. No endpoint hardcodes role names (e.g., `if (user.role === 'Legal Manager')`)—all authorization checks evaluate `user.effectivePermissions`.

## 1. Permission Catalog
| Module | Permission Code | Description |
| :--- | :--- | :--- |
| **Dashboard** | `dashboard:read` | View organization dashboard KPIs and analytics |
| **Organizations** | `organizations:read` | View organization profile and configuration |
| **Organizations** | `organizations:update` | Edit organization profile, settings, and trigger system jobs |
| **Departments** | `departments:read` | View departments |
| **Departments** | `departments:manage` | Create, update, and deactivate departments |
| **Users** | `users:read` | View user directory and user activity |
| **Users** | `users:manage` | Create, edit, activate/deactivate users and assign roles |
| **Roles** | `roles:read` | View roles and permission matrix |
| **Roles** | `roles:manage` | Create/edit custom roles and assign permissions |
| **Counterparties** | `counterparties:read` | View counterparty directory and associated contracts |
| **Counterparties** | `counterparties:create` | Create new counterparties |
| **Counterparties** | `counterparties:update` | Edit counterparty records |
| **Counterparties** | `counterparties:delete` | Soft-delete counterparties |
| **Contracts** | `contracts:read` | Search, view contracts and activity timelines |
| **Contracts** | `contracts:create` | Create contract records |
| **Contracts** | `contracts:update` | Edit contract metadata and transition non-approval statuses |
| **Contracts** | `contracts:approve` | Transition contracts to Approved / Active status |
| **Contracts** | `contracts:archive` | Archive contracts |
| **Contracts** | `contracts:delete` | Soft-delete contracts |
| **Contracts** | `contracts:configure` | Manage contract types and custom metadata fields |
| **Documents** | `documents:read` | View document metadata and version history |
| **Documents** | `documents:upload` | Upload new documents and replace versions |
| **Documents** | `documents:download` | Download/preview contract document binaries |
| **Documents** | `documents:delete` | Soft-delete contract document attachments |
| **Audit Logs** | `audit:read` | View immutable organization audit logs |

---

## 2. Default Role-to-Permission Mapping Matrix

| Permission | Super Admin | Org Admin | Legal Manager | Legal Exec | Contract Mgr | Dept Mgr | Finance Mgr | Employee / Requester | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `dashboard:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `organizations:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `organizations:update` | ✓ | ✓ | — | — | — | — | — | — | — |
| `departments:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `departments:manage` | ✓ | ✓ | — | — | — | — | — | — | — |
| `users:read` | ✓ | ✓ | ✓ | — | ✓ | ✓ | — | — | — |
| `users:manage` | ✓ | ✓ | — | — | — | — | — | — | — |
| `roles:read` | ✓ | ✓ | ✓ | — | — | — | — | — | — |
| `roles:manage` | ✓ | ✓ | — | — | — | — | — | — | — |
| `counterparties:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `counterparties:create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | — |
| `counterparties:update` | ✓ | ✓ | ✓ | ✓ | ✓ | — | — | — | — |
| `counterparties:delete` | ✓ | ✓ | ✓ | — | ✓ | — | — | — | — |
| `contracts:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `contracts:create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `contracts:update` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| `contracts:approve` | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | — | — |
| `contracts:archive` | ✓ | ✓ | ✓ | — | ✓ | — | — | — | — |
| `contracts:delete` | ✓ | ✓ | ✓ | — | — | — | — | — | — |
| `contracts:configure` | ✓ | ✓ | ✓ | — | ✓ | — | — | — | — |
| `documents:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `documents:upload` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | — |
| `documents:download` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `documents:delete` | ✓ | ✓ | ✓ | — | ✓ | — | — | — | — |
| `audit:read` | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | — | — |
