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
} from 'lucide-react';
import { contractsApi, documentsApi } from '../../api/domain.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { AuditLogEntry, Contract, ContractDocument, ContractStatus, DocumentCategory } from '../../types';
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
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  LoadingSkeleton,
  Modal,
} from '../../components/ui/UiPrimitives';
import { PermissionGate } from '../../components/auth/ProtectedRoute';
import { ContractFormModal } from './ContractFormModal';

export function ContractDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [contract, setContract] = useState<Contract | null>(null);
  const [activity, setActivity] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'counterparty' | 'activity'>('overview');

  const [editOpen, setEditOpen] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Document modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [replaceDoc, setReplaceDoc] = useState<ContractDocument | null>(null);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('MAIN_AGREEMENT');
  const [docSummary, setDocSummary] = useState('');
  const [docUploading, setDocUploading] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [c, act] = await Promise.all([
        contractsApi.getById(id),
        contractsApi.activity(id),
      ]);
      setContract(c);
      setActivity(act);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (nextStatus: ContractStatus) => {
    if (!contract || nextStatus === contract.status) return;
    try {
      const updated = await contractsApi.transitionStatus(contract.id, nextStatus);
      setContract(updated);
      dispatch(pushToast({ type: 'success', title: `Status updated to ${STATUS_STYLE[nextStatus].label}` }));
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Status transition failed', description: getApiErrorMessage(err) }));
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
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      fd.append('title', docTitle.trim() || docFile.name);
      fd.append('category', docCategory);
      if (docSummary.trim()) fd.append('changeSummary', docSummary.trim());
      await documentsApi.upload(contract.id, fd);
      dispatch(pushToast({ type: 'success', title: 'Document uploaded' }));
      setUploadOpen(false);
      setDocFile(null);
      setDocTitle('');
      setDocSummary('');
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Upload failed', description: getApiErrorMessage(err) }));
    } finally {
      setDocUploading(false);
    }
  };

  const handleReplaceVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceDoc || !docFile) return;
    setDocUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', docFile);
      if (docSummary.trim()) fd.append('changeSummary', docSummary.trim());
      await documentsApi.replace(replaceDoc.id, fd);
      dispatch(pushToast({ type: 'success', title: 'New document version uploaded' }));
      setReplaceDoc(null);
      setDocFile(null);
      setDocSummary('');
      loadData();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Replacement failed', description: getApiErrorMessage(err) }));
    } finally {
      setDocUploading(false);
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
      dispatch(pushToast({ type: 'error', title: 'Download failed', description: getApiErrorMessage(err) }));
    }
  };

  if (loading || !contract) {
    return <LoadingSkeleton rows={8} />;
  }

  const nextStatuses = ALLOWED_STATUS_TRANSITIONS[contract.status] || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/contracts"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Contracts
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold rounded bg-slate-200/70 px-2 py-0.5 text-slate-700">
              {contract.contractNumber}
            </span>
            <Badge className={STATUS_STYLE[contract.status].badgeClass}>
              {STATUS_STYLE[contract.status].label}
            </Badge>
            <Badge className={PRIORITY_STYLE[contract.priority]}>{contract.priority}</Badge>
            <Badge className={CONFIDENTIALITY_STYLE[contract.confidentiality]}>
              {contract.confidentiality}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{contract.title}</h1>
          <p className="text-sm text-slate-500">
            {contract.contractType.name} · {contract.department.name} · Counterparty:{' '}
            <Link
              to={`/counterparties/${contract.counterparty.id}`}
              className="font-medium text-indigo-600 hover:underline"
            >
              {contract.counterparty.name}
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PermissionGate permission="drafts:read">
            <Link
              to={`/contracts/${contract.id}/draft`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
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
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">Change Status...</option>
              {nextStatuses.map((s) => (
                <option key={s} value={s}>
                  Move to {STATUS_STYLE[s].label}
                </option>
              ))}
            </select>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Edit3 className="h-4 w-4" /> Edit
            </Button>
          </PermissionGate>

          <PermissionGate permission="contracts:archive">
            {contract.status !== 'ARCHIVED' && (
              <Button variant="outline" onClick={() => setArchiveConfirm(true)}>
                <Archive className="h-4 w-4" /> Archive
              </Button>
            )}
          </PermissionGate>

          <PermissionGate permission="contracts:delete">
            <Button variant="danger" onClick={() => setDeleteConfirm(true)}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        {[
          { key: 'overview', label: 'Overview & Metadata' },
          { key: 'documents', label: `Documents (${contract.documents?.length || 0})` },
          { key: 'counterparty', label: 'Counterparty' },
          { key: 'activity', label: `Activity Timeline (${activity.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key as typeof activeTab)}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === t.key
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 mb-2">Contract Summary</h2>
              <p className="text-sm text-slate-600 whitespace-pre-line">
                {contract.description || 'No description provided.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-5">
              <div>
                <div className="text-xs text-slate-500">Contract Value</div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {formatCurrency(contract.contractValue, contract.currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Effective Date</div>
                <div className="mt-1 text-sm font-medium text-slate-900">
                  {formatDate(contract.effectiveDate)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Expiration Date</div>
                <div className="mt-1 text-sm font-medium text-slate-900">
                  {formatDate(contract.expirationDate)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Signing Date</div>
                <div className="mt-1 text-sm font-medium text-slate-900">
                  {formatDate(contract.signingDate)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Auto-Renewal</div>
                <div className="mt-1 text-sm font-medium text-slate-900">
                  {contract.autoRenew ? 'Enabled' : 'Disabled'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Internal Owner</div>
                <div className="mt-1 text-sm font-medium text-slate-900">
                  {contract.owner.firstName} {contract.owner.lastName}
                </div>
              </div>
            </div>

            {contract.customFieldValues && contract.customFieldValues.length > 0 && (
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  Custom Metadata
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {contract.customFieldValues.map((cfv) => (
                    <div key={cfv.id} className="rounded-lg bg-slate-50 px-3.5 py-2.5">
                      <div className="text-xs text-slate-500">{cfv.field.label}</div>
                      <div className="mt-0.5 text-sm font-medium text-slate-900">
                        {cfv.valueText || '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-slate-900">Governance & Ownership</h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Department</span>
                <span className="font-medium text-slate-900">{contract.department.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Category</span>
                <span className="font-medium text-slate-900">{contract.contractType.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Owner Email</span>
                <span className="font-medium text-slate-900">{contract.owner.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Created On</span>
                <span className="font-medium text-slate-900">{formatDate(contract.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Last Updated</span>
                <span className="font-medium text-slate-900">{formatDate(contract.updatedAt)}</span>
              </div>
            </div>
            {Array.isArray(contract.tags) && contract.tags.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs text-slate-500 mb-2">Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {contract.tags.map((tag) => (
                    <Badge key={tag}>{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'documents' && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Contract Documents</h2>
              <p className="text-xs text-slate-500">
                Secure object-stored attachments with immutable version history.
              </p>
            </div>
            <PermissionGate permission="documents:upload">
              <Button onClick={() => setUploadOpen(true)}>
                <Upload className="h-4 w-4" /> Upload Document
              </Button>
            </PermissionGate>
          </div>

          {!contract.documents || contract.documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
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
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 truncate">
                              {doc.title}
                            </h3>
                            <Badge className="bg-slate-100 text-slate-700 border-slate-200">
                              {doc.category}
                            </Badge>
                            {latest && (
                              <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200">
                                v{latest.versionNumber}
                              </Badge>
                            )}
                          </div>
                          {latest && (
                            <p className="mt-0.5 text-xs text-slate-500">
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

                    {isExpanded && (
                      <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="text-xs font-semibold text-slate-700 mb-2">
                          Immutable Version History
                        </div>
                        <div className="space-y-2">
                          {doc.versions.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-slate-900">
                                  Version {v.versionNumber}
                                </span>{' '}
                                — <span className="font-mono">{v.fileName}</span> (
                                {formatFileSize(v.fileSize)})
                                <div className="text-slate-500 mt-0.5">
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
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'counterparty' && (
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {contract.counterparty.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {contract.counterparty.type} · {contract.counterparty.status}
                </p>
              </div>
            </div>
            <Link
              to={`/counterparties/${contract.counterparty.id}`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              View Full Directory Profile →
            </Link>
          </div>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Contact Person</div>
              <div className="font-medium text-slate-900">
                {contract.counterparty.contactPerson || '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Email</div>
              <div className="font-medium text-slate-900">
                {contract.counterparty.email || '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Phone</div>
              <div className="font-medium text-slate-900">
                {contract.counterparty.phone || '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Tax ID</div>
              <div className="font-medium text-slate-900">
                {contract.counterparty.taxId || '—'}
              </div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs text-slate-500">Address</div>
              <div className="font-medium text-slate-900">
                {contract.counterparty.address || '—'}
              </div>
            </div>
          </div>
        </Card>
      )}

      {activeTab === 'activity' && (
        <Card className="p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Contract Activity Timeline</h2>
          <div className="space-y-4">
            {activity.map((a) => (
              <div key={a.id} className="flex items-start gap-3 border-l-2 border-indigo-200 pl-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-700">
                      {a.action}
                    </span>
                    <span className="text-xs text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Actor: {a.actor ? `${a.actor.firstName} ${a.actor.lastName} (${a.actor.email})` : 'System'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Document Title
            </label>
            <input
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="e.g. Executed Master Services Agreement"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">File *</label>
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
            />
          </div>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Change Summary
            </label>
            <input
              value={docSummary}
              onChange={(e) => setDocSummary(e.target.value)}
              placeholder="e.g. Updated indemnity clause per legal review"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Replacement File *
            </label>
            <input
              type="file"
              required
              accept=".pdf,.doc,.docx"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
            />
          </div>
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
