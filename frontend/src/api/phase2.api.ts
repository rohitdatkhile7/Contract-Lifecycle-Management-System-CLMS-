import { axiosClient } from './axiosClient';
import {
  ClauseCategory,
  ClauseItem,
  ContractClauseInstance,
  ContractDraftWorkspace,
  ContractRequest,
  ContractType,
  DocumentTemplate,
  PaginationMeta,
  RequestForm,
  SmartVariable,
  TaskItem,
  WorkflowDefinition,
  WorkflowInstance,
} from '../types';

export const contractConfigApi = {
  updateType: async (id: string, payload: Record<string, any>): Promise<ContractType> => {
    const res = await axiosClient.patch(`/contract-types/${id}`, payload);
    return res.data.data;
  },
};

export const formsApi = {
  list: async (includeInactive = false): Promise<RequestForm[]> => {
    const res = await axiosClient.get('/forms', { params: { includeInactive } });
    return res.data.data;
  },
  getById: async (id: string): Promise<RequestForm> => {
    const res = await axiosClient.get(`/forms/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<RequestForm> => {
    const res = await axiosClient.post('/forms', payload);
    return res.data.data;
  },
  updateDraft: async (id: string, versionId: string, payload: Record<string, any>): Promise<RequestForm> => {
    const res = await axiosClient.patch(`/forms/${id}/versions/${versionId}`, payload);
    return res.data.data;
  },
  publish: async (id: string, versionId: string) => {
    const res = await axiosClient.post(`/forms/${id}/versions/${versionId}/publish`);
    return res.data.data;
  },
  cloneToDraft: async (id: string, sourceVersionId?: string) => {
    const res = await axiosClient.post(`/forms/${id}/versions`, { sourceVersionId });
    return res.data.data;
  },
  previewEvaluate: async (id: string, versionId: string, values: Record<string, any>) => {
    const res = await axiosClient.post(`/forms/${id}/versions/${versionId}/preview-evaluate`, { values });
    return res.data.data;
  },
};

export const requestsApi = {
  list: async (params: Record<string, any>): Promise<{ data: ContractRequest[]; meta: PaginationMeta }> => {
    const res = await axiosClient.get('/requests', { params });
    return { data: res.data.data, meta: res.data.meta };
  },
  getById: async (id: string): Promise<ContractRequest> => {
    const res = await axiosClient.get(`/requests/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<ContractRequest> => {
    const res = await axiosClient.post('/requests', payload);
    return res.data.data;
  },
  updateDraft: async (id: string, payload: Record<string, any>): Promise<ContractRequest> => {
    const res = await axiosClient.patch(`/requests/${id}`, payload);
    return res.data.data;
  },
  submit: async (id: string, payload?: { idempotencyKey?: string; formValues?: Record<string, any> }): Promise<ContractRequest> => {
    const res = await axiosClient.post(`/requests/${id}/submit`, payload || {});
    return res.data.data;
  },
  cancel: async (id: string): Promise<ContractRequest> => {
    const res = await axiosClient.post(`/requests/${id}/cancel`);
    return res.data.data;
  },
  reject: async (id: string, reason: string) => {
    await axiosClient.post(`/requests/${id}/reject`, { reason });
  },
  uploadAttachment: async (
    id: string,
    file: File,
    onUploadProgress?: (pct: number) => void
  ) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await axiosClient.post(`/requests/${id}/attachments`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onUploadProgress && evt.total) {
          onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return res.data.data;
  },
  downloadAttachment: async (requestId: string, attachmentId: string): Promise<Blob> => {
    const res = await axiosClient.get(`/requests/${requestId}/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    });
    return res.data;
  },
};

export const templatesApi = {
  variableCatalog: async (): Promise<SmartVariable[]> => {
    const res = await axiosClient.get('/templates/variables/catalog');
    return res.data.data;
  },
  list: async (params?: { q?: string; contractTypeId?: string; publishedOnly?: boolean }): Promise<DocumentTemplate[]> => {
    const res = await axiosClient.get('/templates', { params });
    return res.data.data;
  },
  getById: async (id: string): Promise<DocumentTemplate> => {
    const res = await axiosClient.get(`/templates/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<DocumentTemplate> => {
    const res = await axiosClient.post('/templates', payload);
    return res.data.data;
  },
  duplicate: async (id: string): Promise<DocumentTemplate> => {
    const res = await axiosClient.post(`/templates/${id}/duplicate`);
    return res.data.data;
  },
  updateDraft: async (id: string, versionId: string, payload: Record<string, any>): Promise<DocumentTemplate> => {
    const res = await axiosClient.patch(`/templates/${id}/versions/${versionId}`, payload);
    return res.data.data;
  },
  createNewDraft: async (id: string, sourceVersionId?: string) => {
    const res = await axiosClient.post(`/templates/${id}/versions`, { sourceVersionId });
    return res.data.data;
  },
  transitionStatus: async (id: string, versionId: string, status: string) => {
    const res = await axiosClient.post(`/templates/${id}/versions/${versionId}/status`, { status });
    return res.data.data;
  },
  preview: async (id: string, versionId: string, variables: Record<string, any>) => {
    const res = await axiosClient.post(`/templates/${id}/versions/${versionId}/preview`, { variables });
    return res.data.data;
  },
};

export const clausesApi = {
  listCategories: async (): Promise<ClauseCategory[]> => {
    const res = await axiosClient.get('/clauses/categories');
    return res.data.data;
  },
  list: async (params?: Record<string, any>): Promise<ClauseItem[]> => {
    const res = await axiosClient.get('/clauses', { params });
    return res.data.data;
  },
  getById: async (id: string): Promise<ClauseItem> => {
    const res = await axiosClient.get(`/clauses/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<ClauseItem> => {
    const res = await axiosClient.post('/clauses', payload);
    return res.data.data;
  },
  duplicate: async (id: string): Promise<ClauseItem> => {
    const res = await axiosClient.post(`/clauses/${id}/duplicate`);
    return res.data.data;
  },
  updateDraft: async (id: string, versionId: string, payload: Record<string, any>): Promise<ClauseItem> => {
    const res = await axiosClient.patch(`/clauses/${id}/versions/${versionId}`, payload);
    return res.data.data;
  },
  createNewVersion: async (id: string, sourceVersionId?: string) => {
    const res = await axiosClient.post(`/clauses/${id}/versions`, { sourceVersionId });
    return res.data.data;
  },
  publish: async (id: string, versionId: string) => {
    const res = await axiosClient.post(`/clauses/${id}/versions/${versionId}/publish`);
    return res.data.data;
  },
  retire: async (id: string) => {
    const res = await axiosClient.post(`/clauses/${id}/retire`);
    return res.data.data;
  },
  compare: async (id: string, v1: string, v2: string) => {
    const res = await axiosClient.get(`/clauses/${id}/compare`, { params: { v1, v2 } });
    return res.data.data;
  },
};

export const draftingApi = {
  getWorkspace: async (contractId: string): Promise<ContractDraftWorkspace> => {
    const res = await axiosClient.get(`/drafts/contract/${contractId}`);
    return res.data.data;
  },
  initialize: async (contractId: string, payload: { templateVersionId?: string; variableOverrides?: Record<string, any> }): Promise<ContractDraftWorkspace> => {
    const res = await axiosClient.post(`/drafts/contract/${contractId}/initialize`, payload);
    return res.data.data;
  },
  saveDraft: async (draftId: string, payload: Record<string, any>): Promise<ContractDraftWorkspace> => {
    const res = await axiosClient.patch(`/drafts/${draftId}`, payload);
    return res.data.data;
  },
  restoreVersion: async (draftId: string, versionId: string): Promise<ContractDraftWorkspace> => {
    const res = await axiosClient.post(`/drafts/${draftId}/versions/${versionId}/restore`);
    return res.data.data;
  },
  compare: async (draftId: string, v1: string, v2: string) => {
    const res = await axiosClient.get(`/drafts/${draftId}/compare`, { params: { v1, v2 } });
    return res.data.data;
  },
  insertClause: async (draftId: string, payload: { clauseId: string; clauseVersionId?: string }): Promise<ContractClauseInstance> => {
    const res = await axiosClient.post(`/drafts/${draftId}/clauses`, payload);
    return res.data.data;
  },
  replaceClause: async (draftId: string, instanceId: string, payload: { clauseId: string; clauseVersionId?: string }): Promise<ContractClauseInstance> => {
    const res = await axiosClient.patch(`/drafts/${draftId}/clauses/${instanceId}/replace`, payload);
    return res.data.data;
  },
  removeClause: async (draftId: string, instanceId: string): Promise<void> => {
    await axiosClient.delete(`/drafts/${draftId}/clauses/${instanceId}`);
  },
  reorderClauses: async (draftId: string, instanceIds: string[]): Promise<void> => {
    await axiosClient.post(`/drafts/${draftId}/clauses/reorder`, { instanceIds });
  },
  generate: async (draftId: string, payload: { format: 'DOCX' | 'PDF'; draftVersionId?: string; saveToRepository: boolean; documentTitle?: string }) => {
    const res = await axiosClient.post(`/drafts/${draftId}/generate`, payload);
    return res.data.data;
  },
  downloadRecordBlob: async (recordId: string): Promise<Blob> => {
    const res = await axiosClient.get(`/drafts/generation-records/${recordId}/download`, {
      responseType: 'blob',
    });
    return res.data;
  },
};

export const workflowsApi = {
  list: async (): Promise<WorkflowDefinition[]> => {
    const res = await axiosClient.get('/workflows');
    return res.data.data;
  },
  getById: async (id: string): Promise<WorkflowDefinition> => {
    const res = await axiosClient.get(`/workflows/${id}`);
    return res.data.data;
  },
  create: async (payload: Record<string, any>): Promise<WorkflowDefinition> => {
    const res = await axiosClient.post('/workflows', payload);
    return res.data.data;
  },
  duplicate: async (id: string): Promise<WorkflowDefinition> => {
    const res = await axiosClient.post(`/workflows/${id}/duplicate`);
    return res.data.data;
  },
  updateDraft: async (id: string, versionId: string, payload: Record<string, any>): Promise<WorkflowDefinition> => {
    const res = await axiosClient.patch(`/workflows/${id}/versions/${versionId}`, payload);
    return res.data.data;
  },
  validateGraph: async (id: string, versionId: string): Promise<{ valid: boolean; errors: string[] }> => {
    const res = await axiosClient.post(`/workflows/${id}/versions/${versionId}/validate`);
    return res.data.data;
  },
  publish: async (id: string, versionId: string) => {
    const res = await axiosClient.post(`/workflows/${id}/versions/${versionId}/publish`);
    return res.data.data;
  },
  cloneToDraft: async (id: string, sourceVersionId?: string) => {
    const res = await axiosClient.post(`/workflows/${id}/versions`, { sourceVersionId });
    return res.data.data;
  },
  setActive: async (id: string, isActive: boolean) => {
    const res = await axiosClient.patch(`/workflows/${id}/active`, { isActive });
    return res.data.data;
  },
  listInstances: async (params?: { status?: string; contractId?: string }): Promise<WorkflowInstance[]> => {
    const res = await axiosClient.get('/workflows/instances', { params });
    return res.data.data;
  },
  getInstance: async (instanceId: string): Promise<WorkflowInstance> => {
    const res = await axiosClient.get(`/workflows/instances/${instanceId}`);
    return res.data.data;
  },
  startInstance: async (payload: { workflowId: string; contractId?: string; requestId?: string; contextData?: Record<string, any> }): Promise<WorkflowInstance> => {
    const res = await axiosClient.post('/workflows/instances/start', payload);
    return res.data.data;
  },
  retryInstance: async (instanceId: string) => {
    const res = await axiosClient.post(`/workflows/instances/${instanceId}/retry`);
    return res.data.data;
  },
  cancelInstance: async (instanceId: string) => {
    const res = await axiosClient.post(`/workflows/instances/${instanceId}/cancel`);
    return res.data.data;
  },
};

export const tasksApi = {
  list: async (params?: { scope?: 'mine' | 'team' | 'all'; status?: string; contractId?: string }): Promise<TaskItem[]> => {
    const res = await axiosClient.get('/tasks', { params });
    return res.data.data;
  },
  start: async (id: string) => {
    const res = await axiosClient.post(`/tasks/${id}/start`);
    return res.data.data;
  },
  complete: async (id: string, payload: { completionNote?: string; outputData?: Record<string, any> }) => {
    const res = await axiosClient.post(`/tasks/${id}/complete`, payload);
    return res.data.data;
  },
  reassign: async (id: string, assignedUserId: string) => {
    const res = await axiosClient.patch(`/tasks/${id}/reassign`, { assignedUserId });
    return res.data.data;
  },
  markOverdue: async () => {
    const res = await axiosClient.post('/tasks/mark-overdue');
    return res.data.data;
  },
};
