import { Readable } from 'stream';

export interface StoredObject {
  provider: string;
  key: string;
  size: number;
  checksumSha256: string;
}

export interface StorageProvider {
  readonly name: string;
  putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<StoredObject>;
  getObjectStream(key: string): Promise<Readable>;
  deleteObject(key: string): Promise<void>;
}
