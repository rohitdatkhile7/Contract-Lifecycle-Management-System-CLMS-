import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { StorageProvider, StoredObject } from './storage.interface';
import { sha256 } from '../utils/crypto';
import { AppError } from '../utils/app-error';

export class LocalDiskStorageProvider implements StorageProvider {
  public readonly name = 'local';
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafePath(key: string): string {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(this.baseDir, normalized);
    if (!fullPath.startsWith(this.baseDir)) {
      throw AppError.badRequest('Invalid storage key path', 'INVALID_STORAGE_KEY');
    }
    return fullPath;
  }

  async putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredObject> {
    const fullPath = this.resolveSafePath(params.key);
    await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, params.body);
    return {
      provider: this.name,
      key: params.key,
      size: params.body.length,
      checksumSha256: sha256(params.body),
    };
  }

  async getObjectStream(key: string): Promise<Readable> {
    const fullPath = this.resolveSafePath(key);
    if (!fs.existsSync(fullPath)) {
      throw AppError.notFound('Stored document binary not found', 'FILE_NOT_FOUND');
    }
    return fs.createReadStream(fullPath);
  }

  async deleteObject(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  }
}
