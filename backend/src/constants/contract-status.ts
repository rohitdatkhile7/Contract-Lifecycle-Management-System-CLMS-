import { ContractStatus } from '@prisma/client';
import { PERMISSIONS } from './permissions';

/**
 * Extensible Contract Status Transition Graph.
 * Phase 1 enforces structural lifecycle integrity; Phase 3 will plug approval gates into
 * transitions targeting APPROVED / ACTIVE.
 */
export const CONTRACT_STATUS_TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'UNDER_REVIEW', 'ACTIVE', 'ARCHIVED'],
  PENDING_REVIEW: ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'ARCHIVED'],
  UNDER_REVIEW: ['DRAFT', 'PENDING_REVIEW', 'APPROVED', 'ARCHIVED'],
  APPROVED: ['ACTIVE', 'UNDER_REVIEW', 'TERMINATED', 'ARCHIVED'],
  ACTIVE: ['EXPIRED', 'TERMINATED', 'ARCHIVED'],
  EXPIRED: ['ACTIVE', 'ARCHIVED'],
  TERMINATED: ['ARCHIVED'],
  ARCHIVED: ['DRAFT'],
};

export function isValidStatusTransition(from: ContractStatus, to: ContractStatus): boolean {
  if (from === to) return true;
  return CONTRACT_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function requiredPermissionForStatus(targetStatus: ContractStatus): string {
  if (targetStatus === 'APPROVED' || targetStatus === 'ACTIVE') {
    return PERMISSIONS.CONTRACTS_APPROVE;
  }
  if (targetStatus === 'ARCHIVED') {
    return PERMISSIONS.CONTRACTS_ARCHIVE;
  }
  return PERMISSIONS.CONTRACTS_UPDATE;
}
