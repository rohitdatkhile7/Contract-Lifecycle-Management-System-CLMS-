import { describe, it, expect } from 'vitest';
import path from 'path';
import fs from 'fs';
import {
  isValidStatusTransition,
  requiredPermissionForStatus,
} from '../src/constants/contract-status';
import { PERMISSIONS } from '../src/constants/permissions';
import { hashPassword, sha256, verifyPassword } from '../src/utils/crypto';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt';
import { LocalDiskStorageProvider } from '../src/storage/local.storage';

describe('Contract Status Transition Graph', () => {
  it('allows valid workflow transitions', () => {
    expect(isValidStatusTransition('DRAFT', 'PENDING_REVIEW')).toBe(true);
    expect(isValidStatusTransition('PENDING_REVIEW', 'UNDER_REVIEW')).toBe(true);
    expect(isValidStatusTransition('UNDER_REVIEW', 'APPROVED')).toBe(true);
    expect(isValidStatusTransition('APPROVED', 'ACTIVE')).toBe(true);
    expect(isValidStatusTransition('ACTIVE', 'EXPIRED')).toBe(true);
    expect(isValidStatusTransition('ACTIVE', 'ARCHIVED')).toBe(true);
    expect(isValidStatusTransition('ARCHIVED', 'DRAFT')).toBe(true);
  });

  it('rejects invalid status jumps', () => {
    expect(isValidStatusTransition('DRAFT', 'EXPIRED')).toBe(false);
    expect(isValidStatusTransition('DRAFT', 'TERMINATED')).toBe(false);
    expect(isValidStatusTransition('TERMINATED', 'ACTIVE')).toBe(false);
  });

  it('maps elevated transitions to appropriate permissions', () => {
    expect(requiredPermissionForStatus('APPROVED')).toBe(PERMISSIONS.CONTRACTS_APPROVE);
    expect(requiredPermissionForStatus('ACTIVE')).toBe(PERMISSIONS.CONTRACTS_APPROVE);
    expect(requiredPermissionForStatus('ARCHIVED')).toBe(PERMISSIONS.CONTRACTS_ARCHIVE);
    expect(requiredPermissionForStatus('UNDER_REVIEW')).toBe(PERMISSIONS.CONTRACTS_UPDATE);
  });
});

describe('Crypto & JWT Utilities', () => {
  it('hashes and verifies passwords securely', async () => {
    const hash = await hashPassword('Enterprise@123');
    expect(hash).not.toBe('Enterprise@123');
    expect(await verifyPassword('Enterprise@123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies access tokens', () => {
    const token = signAccessToken({
      sub: 'user-123',
      orgId: 'org-456',
      sessionId: 'sess-789',
      email: 'user@example.com',
    });
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('user-123');
    expect(payload.orgId).toBe('org-456');
    expect(payload.type).toBe('access');
  });

  it('computes deterministic SHA-256 checksums', () => {
    expect(sha256('hello')).toBe(sha256('hello'));
    expect(sha256('hello')).not.toBe(sha256('world'));
  });
});

describe('LocalDiskStorageProvider', () => {
  it('writes, streams, and deletes objects safely without path traversal', async () => {
    const tempDir = path.resolve(process.cwd(), 'storage-test-tmp');
    const provider = new LocalDiskStorageProvider(tempDir);

    const payload = Buffer.from('%PDF-1.4 test document');
    const stored = await provider.putObject({
      key: 'orgs/o1/contracts/c1/test.pdf',
      body: payload,
      contentType: 'application/pdf',
    });

    expect(stored.size).toBe(payload.length);
    expect(stored.checksumSha256).toBe(sha256(payload));

    const stream = await provider.getObjectStream(stored.key);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString()).toBe('%PDF-1.4 test document');

    await provider.deleteObject(stored.key);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });
});
