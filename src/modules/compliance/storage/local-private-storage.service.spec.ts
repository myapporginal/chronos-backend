import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalPrivateStorageService } from './local-private-storage.service';

describe('LocalPrivateStorageService', () => {
  let rootPath: string;
  let service: LocalPrivateStorageService;

  beforeEach(async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'chronos-storage-'));
    service = new LocalPrivateStorageService(rootPath);
  });

  afterEach(async () => {
    await rm(rootPath, { recursive: true, force: true });
  });

  it('stores and reads a tenant-scoped private file', async () => {
    const stored = await service.save({
      tenantId: '11111111-1111-4111-8111-111111111111',
      extension: 'pdf',
      content: Buffer.from('private evidence'),
    });

    await expect(service.read(stored.key)).resolves.toEqual(
      Buffer.from('private evidence'),
    );
    expect(stored.key).toMatch(
      /^11111111-1111-4111-8111-111111111111\/[a-f0-9-]+\.pdf$/,
    );
  });

  it('rejects path traversal when reading a storage key', async () => {
    await expect(service.read('../outside.pdf')).rejects.toThrow(
      'Ruta de almacenamiento inválida',
    );
  });
});
