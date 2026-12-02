import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import {
  PrivateStoragePort,
  SavePrivateFileInput,
  StoredPrivateFile,
} from './private-storage.port';
import { PRIVATE_STORAGE_ROOT } from './storage.constants';

@Injectable()
export class LocalPrivateStorageService implements PrivateStoragePort {
  private readonly resolvedRoot: string;

  constructor(@Inject(PRIVATE_STORAGE_ROOT) rootPath: string) {
    this.resolvedRoot = resolve(rootPath);
  }

  async save(input: SavePrivateFileInput): Promise<StoredPrivateFile> {
    const safeExtension = input.extension
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const key = `${input.tenantId}/${randomUUID()}.${safeExtension}`;
    const absolutePath = this.resolveKey(key);

    await mkdir(resolve(absolutePath, '..'), { recursive: true, mode: 0o700 });
    await writeFile(absolutePath, input.content, { mode: 0o600 });

    return { key };
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.resolveKey(key));
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }

  private resolveKey(key: string): string {
    const absolutePath = resolve(this.resolvedRoot, key);
    const relativePath = relative(this.resolvedRoot, absolutePath);

    if (
      relativePath.startsWith('..') ||
      isAbsolute(relativePath) ||
      relativePath.length === 0
    ) {
      throw new Error('Ruta de almacenamiento inválida.');
    }

    return absolutePath;
  }
}
