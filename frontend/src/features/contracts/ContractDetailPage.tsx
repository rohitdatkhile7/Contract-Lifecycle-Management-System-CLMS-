import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Archive,
  Trash2,
  Edit3,
  Upload,
  Download,
  RefreshCw,
  FileText,
  History,
  Building2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Layers,
} from 'lucide-react';
import { contractsApi, documentsApi } from '../../api/domain.api';
import { draftingApi, workflowsApi } from '../../api/phase2.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import {
  AuditLogEntry,
  Contract,
  ContractDocument,
  ContractDraftWorkspace,
  ContractStatus,
  DocumentCategory,
  WorkflowInstance,
} from '../../types';
import {
  ALLOWED_STATUS_TRANSITIONS,
  CONFIDENTIALITY_STYLE,
  PRIORITY_STYLE,
  STATUS_STYLE,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatFileSize,
} from '../../utils/formatters';
import { useAppDispatch } from '../../store/hooks';
import { pushToast } from '../../store/slices/uiSlice';
import { AnimatePresence } from 'motion/react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Modal,
} from '../../components/ui/UiPrimitives';
import { ContractDetailSkeleton } from '../../components/skeletons';
import { ProgressLoader } from '../../components/loaders';
import { AnimatedTabs, ExpandableSection, FadeIn } from '../../components/motion';
import { usePageLoading } from '../../hooks/usePageLoading';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { ContractFormModal } from './ContractFormModal';

type DetailTab = 'overview' | 'details' | 'documents' | 'versions' | 'workflow' | 'activity';

export function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [contract, setContract] = useState<Contract | null>(null);
  const [activity, setActivity] = useState<AuditLogEntry[]>([]);
  const [draftWorkspace, setDraftWorkspace] = useState<ContractDraftWorkspace | null>(null);
  const [workflowInstances, setWorkflowInstances] = useState<WorkflowInstance[]>([]);
  const { initialLoading, error, runLoad } = usePageLoading(true);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  const [editOpen, setEditOpen] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [replaceDoc, setReplaceDoc] = useState<ContractDocument | null>(null);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('MAIN_AGREEMENT');
  const [docSummary, setDocSummary] = useState('');
  const [docUploading, setDocUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const loadData = useCallback(async () => {
    if (!id) return;
    await runLoad(
      async () => {
        const [c, act, ws, wfs] = await Promise.all([
          contractsApi.getById(id),
          contractsApi.activity(id),
          draftingApi.getWorkspace(id).catch(() => null),
          workflowsApi.listInstances({ contractId: id }).catch(() => []),
        ]);
        setContract(c);
        setActivity(act);
        setDraftWorkspace(ws);
        setWorkflowInstances(wfs);
      },
      (err) => getApiErrorMessage(err, 'Unable to load contract record')
    );
  }, [id, runLoad]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (nextStatus: ContractStatus) => {
    if (!contract || nextStatus === contract.status) return;
    try {
      const updated = await contractsApi.transitionStatus(contract.id, nextStatus);
      setContract(updated);
      dispatch(
        pushToast({ type: 'success', title: `Status updated to ${STATUS_STYLE[nextStatus].label}` })
      );
      loadData();
    } catch (err) {
      dispatch(
        pushToast({
          type: 'error',
          title: 'Status transition failed',
          description: getApiErrorMessage(err),
        })
      );
    }
  };

  const handleArchive = async () => {
    if (!contract) return;
    setActionLoading(true);
    try {
      await contractsApi.archive(contract.id, 'Archived from repository');
      dispatch(pushToast({ type: 'success', title: 'Contract archived' }));
      setArchiveConfirm(false);
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!contract) return;
    setActionLoading(true);
    try {
      await contractsApi.remove(contract.id);
      dispatch(pushToast({ type: 'success', title: 'Contract removed' }));
      navigate('/contracts');
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: getApiErrorMessage(err) }));
    } finally {
      setActionLoading(false);
    }
  };

  const handleUploadNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract || !docFile) return;
    setDocUploading(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('title', docTitle.trim() || docFile.name);
      fd.append('category', docCategory);
      if (docSummary.trim()) fd.append('changeSummary', docSummary.trim());
      await documentsApi.upload(contract.id, fd, setUploadProgress);
      dispatch(pushToast({ type: 'success', title: 'Document uploaded' }));
      setUploadOpen(false);
      setDocFile(null);
      setDocTitle('');
      setDocSummary('');
      loadData();
    } catch (err) {
      dispatch(
        pushToast({ type: 'error', title: 'Upload failed', description: getApiErrorMessage(err) })
      );
    } finally {
      setDocUploading(false);
      setUploadProgress(0);
    }
  };

  const handleReplaceVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceDoc || !docFile) return;
    setDocUploading(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      if (docSummary.trim()) fd.append('changeSummary', docSummary.trim());
      await documentsApi.replace(replaceDoc.id, fd, setUploadProgress);
      dispatch(pushToast({ type: 'success', title: 'New document version uploaded' }));
      setReplaceDoc(null);
      setDocFile(null);
      setDocSummary('');
      loadData();
    } catch (err) {
      dispatch(
        pushToast({
          type: 'error',
          title: 'Replacement failed',
          description: getApiErrorMessage(err),
        })
      );
    } finally {
      setDocUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDownload = async (docId: string, fileName: string, versionId?: string) => {
    try {
      const blob = await documentsApi.downloadBlob(docId, versionId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(
        pushToast({ type: 'error', title: 'Download failed', description: getApiErrorMessage(err) })
      );
    }
  };

  if (initialLoading) {
    return <ContractDetailSkeleton />;
  }

  if (error && !contract) {
    return (
      <Card className="p-8 text-center">
        <div className="text-sm font-medium text-primary">{error}</div>
        <Button variant="outline" size="sm" className="mt-3" onClick={loadData}>
          Retry
        </Button>
      </Card>
    );
  }

  if (!contract) return null;

  const nextStatuses = ALLOWED_STATUS_TRANSITIONS[contract.status] || [];
  const draftVersions = draftWorkspace?.draft?.versions || [];

  const tabs: Array<{ key: DetailTab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'details', label: 'Details & Counterparty' },
    { key: 'documents', label: `Documents (${contract.documents?.length || 0})` },
    { key: 'versions', label: `Draft Versions (${draftVersions.length})` },
    { key: 'workflow', label: `Workflow (${workflowInstances.length})` },
    { key: 'activity', label: `Activity (${activity.length})` },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/contracts"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Contracts
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium rounded-md border border-subtle bg-elevated px-2 py-0.5 text-secondary tabular-nums">
              {contract.contractNumber}
            </span>
            <Badge
              className={STATUS_STYLE[contract.status].badgeClass}
              dotClass={STATUS_STYLE[contract.status].dotColor}
            >
              {STATUS_STYLE[contract.status].label}
            </Badge>
            <Badge className={PRIORITY_STYLE[contract.priority]}>{contract.priority}</Badge>
            <Badge className={CONFIDENTIALITY_STYLE[contract.confidentiality]}>
              {contract.confidentiality}
            </Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-primary">
            {contract.title}
          </h1>
          <p className="text-xs sm:text-sm text-secondary">
            {contract.contractType.name} · {contract.department.name} · Counterparty:{' '}
            <Link
              to={`/counterparties/${contract.counterparty.id}`}
              className="font-medium text-accent hover:underline"
            >
              {contract.counterparty.name}
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PermissionGate permission="drafts:read">
            <Link
              to={`/contracts/${contract.id}/draft`}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" /> Drafting Workspace
            </Link>
          </PermissionGate>
          <PermissionGate permission="contracts:update">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) handleStatusChange(e.target.value as ContractStatus);
              }}
              aria-label="Transition contract status"
              className="h-8.5 rounded-lg border px-3 text-xs font-medium"
            >
              <option value="">Change Status...</option>
              {nextStatuses.map((s) => (
                <option key={s} value={s}>
                  Move to {STATUS_STYLE[s].label}
                </option>
              ))}
            </select>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Edit3 className="h-3.5 w-3.5" /> Edit
            </Button>
          </PermissionGate>

          <PermissionGate permission="contracts:archive">
            {contract.status !== 'ARCHIVED' && (
              <Button variant="outline" onClick={() => setArchiveConfirm(true)}>
                <Archive className="h-3.5 w-3.5" /> Archive
              </Button>
            )}
          </PermissionGate>

          <PermissionGate permission="contracts:delete">
            <Button variant="danger" onClick={() => setDeleteConfirm(true)}>
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Animated Tabs */}
      <AnimatedTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        layoutId="contract-detail-tabs"
      />

      <AnimatePresence mode="wait" initial={false}>
      {/* Tab: Overview */}
      {activeTab === 'overview' && (
        <FadeIn key="overview">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2 p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-primary mb-2">Contract Summary</h2>
              <p className="text-xs sm:text-sm text-secondary whitespace-pre-line leading-relaxed">
                {contract.description || 'No executive description provided.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-subtle pt-5">
              <div>
                <div className="text-[11px] text-muted">Contract Value</div>
                <div className="mt-1 text-base font-semibold text-primary tabular-nums">
                  {formatCurrency(contract.contractValue, contract.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Effective Date</div>
                <div className="mt-1 text-sm font-medium text-primary tabular-nums">
                  {formatDate(contract.effectiveDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Expiration Date</div>
                <div className="mt-1 text-sm font-medium text-primary tabular-nums">
                  {formatDate(contract.expirationDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Signing Date</div>
                <div className="mt-1 text-sm font-medium text-primary tabular-nums">
                  {formatDate(contract.signingDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Auto-Renewal</div>
                <div className="mt-1 text-sm font-medium text-primary">
                  {contract.autoRenew ? 'Enabled' : 'Disabled'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted">Internal Owner</div>
                <div className="mt-1 text-sm font-medium text-primary">
                  {contract.owner.firstName} {contract.owner.lastName}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-primary">Governance & Ownership</h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Department</span>
                <span className="font-medium text-primary">{contract.department.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Category</span>
                <span className="font-medium text-primary">{contract.contractType.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Owner Email</span>
                <span className="font-medium text-primary truncate">{contract.owner.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Created On</span>
                <span className="font-medium text-primary tabular-nums">
                  {formatDate(contract.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Last Updated</span>
                <span className="font-medium text-primary tabular-nums">
                  {formatDate(contract.updatedAt)}
                </span>
              </div>
            </div>
            {Array.isArray(contract.tags) && contract.tags.length > 0 && (
              <div className="border-t border-subtle pt-4">
                <div className="text-[11px] text-muted mb-2">Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {contract.tags.map((tag) => (
                    <Badge key={tag}>{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
        </FadeIn>
      )}

      {/* Tab: Details & Counterparty */}
      {activeTab === 'details' && (
        <FadeIn key="details">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-primary">
                    {contract.counterparty.name}
                  </h2>
                  <p className="text-xs text-secondary">
                    {contract.counterparty.type} · {contract.counterparty.status}
                  </p>
                </div>
              </div>
              <Link
                to={`/counterparties/${contract.counterparty.id}`}
                className="text-xs font-medium text-accent hover:underline"
              >
                Directory Profile →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
              <div>
                <div className="text-muted">Contact Person</div>
                <div className="mt-0.5 font-medium text-primary">
                  {contract.counterparty.contactPerson || '—'}
                </div>
              </div>
              <div>
                <div className="text-muted">Email</div>
                <div className="mt-0.5 font-medium text-primary">
                  {contract.counterparty.email || '—'}
                </div>
              </div>
              <div>
                <div className="text-muted">Phone</div>
                <div className="mt-0.5 font-medium text-primary tabular-nums">
                  {contract.counterparty.phone || '—'}
                </div>
              </div>
              <div>
                <div className="text-muted">Tax ID</div>
                <div className="mt-0.5 font-mono font-medium text-primary">
                  {contract.counterparty.taxId || '—'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-muted">Address</div>
                <div className="mt-0.5 font-medium text-primary">
                  {contract.counterparty.address || '—'}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-primary">Custom Metadata Attributes</h2>
            {!contract.customFieldValues || contract.customFieldValues.length === 0 ? (
              <p className="text-xs text-secondary">No custom metadata fields configured for this contract.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {contract.customFieldValues.map((cfv) => (
                  <div key={cfv.id} className="rounded-lg border border-subtle bg-elevated/60 px-3.5 py-2.5">
                    <div className="text-[11px] text-muted">{cfv.field.label}</div>
                    <div className="mt-0.5 text-sm font-medium text-primary">
                      {cfv.valueText || '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        </FadeIn>
      )}

      {/* Tab: Documents */}
      {activeTab === 'documents' && (
        <FadeIn key="documents">
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-primary">Contract Documents</h2>
              <p className="text-xs text-secondary">
                Object-stored files with immutable binary version history.
              </p>
            </div>
            <PermissionGate permission="documents:upload">
              <Button onClick={() => setUploadOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Upload Document
              </Button>
            </PermissionGate>
          </div>

          {!contract.documents || contract.documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-strong py-10 text-center text-xs sm:text-sm text-secondary">
              No documents attached to this contract yet.
            </div>
          ) : (
            <div className="space-y-3">
              {contract.documents.map((doc) => {
                const latest = doc.versions[0];
                const isExpanded = expandedDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-subtle bg-elevated/40 overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                          <FileText className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-medium text-primary truncate">
                              {doc.title}
                            </h3>
                            <Badge>{doc.category}</Badge>
                            {latest && (
                              <Badge className="bg-accent-soft text-accent border-accent/25">
                                v{latest.versionNumber}
                              </Badge>
                            )}
                          </div>
                          {latest && (
                            <p className="mt-0.5 text-xs text-secondary tabular-nums">
                              {latest.fileName} · {formatFileSize(latest.fileSize)} · Uploaded by{' '}
                              {latest.createdBy.firstName} {latest.createdBy.lastName} on{' '}
                              {formatDateTime(latest.createdAt)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {latest && (
                          <PermissionGate permission="documents:download">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDownload(doc.id, latest.fileName, latest.id)}
                            >
                              <Download className="h-3.5 w-3.5" /> Download
                            </Button>
                          </PermissionGate>
                        )}
                        <PermissionGate permission="documents:upload">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReplaceDoc(doc);
                              setDocFile(null);
                              setDocSummary('');
                            }}
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> New Version
                          </Button>
                        </PermissionGate>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setExpandedDocId(isExpanded ? null : doc.id)}
                        >
                          <History className="h-3.5 w-3.5" /> History ({doc.versions.length})
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <ExpandableSection open={isExpanded}>
                      <div className="border-t border-subtle bg-surface px-4 py-3">
                        <div className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2">
                          Immutable Version History
                        </div>
                        <div className="space-y-2">
                          {doc.versions.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between rounded-lg border border-subtle bg-elevated/50 px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-primary tabular-nums">
                                  Version {v.versionNumber}
                                </span>{' '}
                                — <span className="font-mono text-secondary">{v.fileName}</span> (
                                {formatFileSize(v.fileSize)})
                                <div className="text-muted mt-0.5 tabular-nums">
                                  {v.changeSummary || 'No summary'} · By {v.createdBy.firstName}{' '}
                                  {v.createdBy.lastName} · {formatDateTime(v.createdAt)}
                                </div>
                              </div>
                              <PermissionGate permission="documents:download">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDownload(doc.id, v.fileName, v.id)}
                                >
                                  <Download className="h-3.5 w-3.5" /> Get v{v.versionNumber}
                                </Button>
                              </PermissionGate>
                            </div>
                          ))}
                        </div>
                      </div>
                    </ExpandableSection>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        </FadeIn>
      )}

      {/* Tab: Draft Versions */}
      {activeTab === 'versions' && (
        <FadeIn key="versions">
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-primary">Authoring & Draft Versions</h2>
              <p className="text-xs text-secondary">
                Structured document snapshots linked to template versions and clause snapshots.
              </p>
            </div>
            <PermissionGate permission="drafts:read">
              <Link
                to={`/contracts/${contract.id}/draft`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
              >
                <Edit3 className="h-3.5 w-3.5" /> Open Drafting Workspace
              </Link>
            </PermissionGate>
          </div>

          {draftVersions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-strong py-10 text-center text-xs sm:text-sm text-secondary">
              <Layers className="mx-auto h-6 w-6 text-muted mb-2" />
              No authoring draft initialized yet. Open Drafting Workspace to generate one from a template.
            </div>
          ) : (
            <div className="space-y-2.5">
              {draftVersions.map((dv) => (
                <div
                  key={dv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-subtle bg-elevated/40 px-4 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-accent-soft text-accent border-accent/25">
                        Draft v{dv.versionNumber}
                      </Badge>
                      <span className="font-medium text-primary">
                        {dv.changeSummary || 'Draft snapshot'}
                      </span>
                    </div>
                    <div className="mt-1 text-muted tabular-nums">
                      Author: {dv.author?.firstName} {dv.author?.lastName} ·{' '}
                      {formatDateTime(dv.createdAt)}
                    </div>
                  </div>
                  <Link
                    to={`/contracts/${contract.id}/draft`}
                    className="text-xs font-medium text-accent hover:underline"
                  >
                    Inspect in Editor →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>
        </FadeIn>
      )}

      {/* Tab: Workflow */}
      {activeTab === 'workflow' && (
        <FadeIn key="workflow">
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-primary">Workflow Executions</h2>
              <p className="text-xs text-secondary">
                Automated drafting workflow instances pinned to their starting workflow version.
              </p>
            </div>
            <Link to="/workflows" className="text-xs font-medium text-accent hover:underline">
              Manage Workflows →
            </Link>
          </div>

          {workflowInstances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-strong py-10 text-center text-xs sm:text-sm text-secondary">
              <GitBranch className="mx-auto h-6 w-6 text-muted mb-2" />
              No drafting workflow instances recorded for this contract.
            </div>
          ) : (
            <div className="space-y-3">
              {workflowInstances.map((wf) => (
                <div
                  key={wf.id}
                  className="rounded-xl border border-subtle bg-elevated/40 p-4 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-primary">
                        {wf.workflowVersion?.workflow?.name || 'Drafting Workflow'}
                      </span>
                      <Badge>v{wf.workflowVersion?.versionNumber || 1}</Badge>
                      <Badge
                        className={
                          wf.status === 'COMPLETED'
                            ? 'bg-success-soft text-success border-success/25'
                            : wf.status === 'FAILED'
                              ? 'bg-danger-soft text-danger border-danger/25'
                              : 'bg-info-soft text-info border-info/25'
                        }
                      >
                        {wf.status}
                      </Badge>
                    </div>
                    <span className="text-muted tabular-nums">
                      Started {formatDateTime(wf.startedAt)}
                    </span>
                  </div>
                  {wf.stepInstances && wf.stepInstances.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {wf.stepInstances.map((si) => (
                        <Badge key={si.id} className="bg-surface text-secondary border-subtle">
                          {si.step.name} ({si.status})
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
        </FadeIn>
      )}

      {/* Tab: Activity */}
      {activeTab === 'activity' && (
        <FadeIn key="activity">
        <Card className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-primary mb-4">Contract Activity Timeline</h2>
          <div className="space-y-4">
            {activity.length === 0 ? (
              <p className="text-xs text-secondary">No activity recorded yet.</p>
            ) : (
              activity.map((a) => (
                <div key={a.id} className="flex items-start gap-3 border-l-2 border-accent/40 pl-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-accent">{a.action}</span>
                      <span className="text-xs text-muted tabular-nums">
                        {formatDateTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-secondary">
                      Actor:{' '}
                      {a.actor ? `${a.actor.firstName} ${a.actor.lastName} (${a.actor.email})` : 'System'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
        </FadeIn>
      )}
      </AnimatePresence>

      <ContractFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        contract={contract}
        onSaved={() => loadData()}
      />

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Contract Document"
        subtitle="Supported formats: PDF (.pdf), Word (.docx, .doc) up to 25MB."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUploadNew} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Document Title
            </label>
            <input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g. Executed Master Services Agreement"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">Category</label>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              <option value="MAIN_AGREEMENT">Main Agreement</option>
              <option value="AMENDMENT">Amendment</option>
              <option value="ADDENDUM">Addendum</option>
              <option value="ANNEX">Annex / Schedule</option>
              <option value="NDA">NDA</option>
              <option value="SUPPORTING">Supporting Document</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">File *</label>
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-secondary file:mr-3 file:rounded-lg file:border file:border-strong file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-primary hover:file:bg-hover"
            />
          </div>
          {docUploading && (
            <ProgressLoader progress={uploadProgress} label="Uploading to object storage..." />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={docUploading}>
              Upload Document
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(replaceDoc)}
        onClose={() => setReplaceDoc(null)}
        title={`Upload New Version — ${replaceDoc?.title}`}
        subtitle="Previous document versions are preserved immutably in version history."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleReplaceVersion} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Change Summary
            </label>
            <input
              value={docSummary}
              onChange={(e) => setDocSummary(e.target.value)}
              placeholder="e.g. Updated indemnity clause per legal review"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Replacement File *
            </label>
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-secondary file:mr-3 file:rounded-lg file:border file:border-strong file:bg-elevated file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-primary hover:file:bg-hover"
            />
          </div>
          {docUploading && (
            <ProgressLoader progress={uploadProgress} label="Uploading replacement version..." />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setReplaceDoc(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={docUploading}>
              Save New Version
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={archiveConfirm}
        onClose={() => setArchiveConfirm(false)}
        onConfirm={handleArchive}
        title="Archive Contract"
        description={`Move "${contract.title}" to Archived status? It will remain in the repository for audit and compliance history.`}
        confirmLabel="Archive Contract"
        variant="primary"
        loading={actionLoading}
      />

      <ConfirmDialog
        open={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Contract"
        description={`Soft-delete "${contract.title}" (${contract.contractNumber})? This removes it from active repository views while preserving audit records.`}
        confirmLabel="Delete Contract"
        variant="danger"
        loading={actionLoading}
      />
    </div>
  );
}
