# Enterprise CLMS UI/UX Redesign Plan (Milestones 1–8)

## 1. Existing Frontend Audit Summary
- **Stack**: React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Redux Toolkit (`auth`, `ui`, `notifications`), React Router v7, React Hook Form + Zod, Axios, Lucide React, Tiptap v3, React Flow (`@xyflow/react`).
- **Gaps Identified**:
  1. Light-only `bg-slate-50` / `bg-white` hardcoded colors across components instead of semantic design tokens.
  2. No motion system, reduced-motion guard, or animated tab/dropdown/modal/drawer/sidebar transitions.
  3. Flat sidebar without grouped workspace/authoring/automation/admin hierarchy, collapsed tooltips, or quick-create/breadcrumbs/command search (`⌘K` / `Ctrl+K`).
  4. Dashboard uses CSS bars instead of interactive theme-aware visualizations (Recharts) and lacks pending tasks + workflow execution cards + date-range filtering.
  5. Contract creation modal is a single long form rather than a 6-step guided experience.
  6. Drafting Workspace and Visual Workflow Builder need dedicated 3-panel Linear/Notion/MotionSites-grade layouts with subtle dark surfaces and crisp contrast.
  7. Routes are eagerly imported in `AppRouter.tsx` instead of lazy-loaded for optimal bundle splitting.

---

## 2. Target Architecture & Design System
- **Theme Engine**: Dark-first (`#121212` canvas, `#151619` sidebar, `#1B1B1F` surface, `#23262A` elevated, `#2A2C32` hover, `#9A5CF0` primary accent, `#6366F1` secondary accent) + optional Light theme persisted in Redux (`uiSlice.theme`) and `localStorage` (`clms_theme`) applied via `data-theme` on `<html>`.
- **Motion System (`src/design-system/motion.ts`)**: Shared variants (`pageTransition`, `modalVariants`, `drawerVariants`, `dropdownVariants`, `toastVariants`, `cardHover`) wrapped in `<MotionConfig reducedMotion="user">`.
- **Reusable Component Library (`src/components/ui/`)**:
  - Layout: `AppShell`, `Sidebar`, `Topbar`, `Breadcrumbs`, `PageHeader`
  - Data: `DataTable`, `SearchBar`, `FilterBar`, `PaginationBar`, `StatusBadge`, `MetricCard`, `ActivityTimeline`, `Skeleton`
  - Forms: `FormField`, `SelectField`, `DateField`, `FileUploader`, `FormSection`, `Stepper`
  - Overlays: `Modal`, `Drawer`, `Dropdown`, `Tooltip`, `ConfirmDialog`, `ToastContainer`
- **Performance**: Route-level `React.lazy` + `Suspense`, debounced search inputs, memoized table/chart selectors.
