export interface SavePrivateFileInput {
  tenantId: string;
  extension: string;
  content: Buffer;
}

export interface StoredPrivateFile {
  key: string;
}

export abstract class PrivateStoragePort {
  abstract save(input: SavePrivateFileInput): Promise<StoredPrivateFile>;
  abstract read(key: string): Promise<Buffer>;
  abstract remove(key: string): Promise<void>;
}
