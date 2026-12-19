import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { EvidenceController } from './evidence.controller';
import { EvidenceService } from './evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
  type EvidenceVersionView,
} from './types/evidence.types';

describe('EvidenceController', () => {
  const companyId = '46d789c5-a737-4f23-853f-45a49a672c1a';
  const actorId = 'df1ab929-fd8c-4b9b-997c-c8ddd77d89b7';

  it('identifies evidence managed by a specialized module as read-only', async () => {
    const evidenceService = {
      listStandardEvidence: jest
        .fn()
        .mockResolvedValue([
          evidenceView(EvidenceTargetType.ANNUAL_PLAN_ACTIVITY),
        ]),
    };
    const controller = new EvidenceController(
      evidenceService as unknown as EvidenceService,
    );

    const response = await controller.listStandard(
      'ART9-08',
      '2026',
      requestWithScopes(),
    );

    expect(response.data[0]).toEqual(
      expect.objectContaining({
        source: 'annual_plan_activity',
        can_add_version: false,
      }),
    );
  });

  it('identifies direct standard evidence as versionable in the workspace', async () => {
    const evidenceService = {
      listStandardEvidence: jest
        .fn()
        .mockResolvedValue([evidenceView(EvidenceTargetType.STANDARD)]),
    };
    const controller = new EvidenceController(
      evidenceService as unknown as EvidenceService,
    );

    const response = await controller.listStandard(
      'ART9-08',
      '2026',
      requestWithScopes(),
    );

    expect(response.data[0]).toEqual(
      expect.objectContaining({
        source: 'standard',
        can_add_version: true,
      }),
    );
  });

  it('prevents direct uploads from bypassing the confidential committee module', async () => {
    const evidenceService = { createStandardEvidence: jest.fn() };
    const controller = new EvidenceController(
      evidenceService as unknown as EvidenceService,
    );

    await expect(
      controller.createStandard(
        'ART9-05',
        { year: 2026, classification: 'formation_record' },
        {
          originalname: 'acta.pdf',
          mimetype: 'application/pdf',
          size: 4,
          buffer: Buffer.from('test'),
        },
        requestWithScopes(),
      ),
    ).rejects.toThrow('Los datos enviados contienen errores.');
    expect(evidenceService.createStandardEvidence).not.toHaveBeenCalled();
  });

  function requestWithScopes(): RequestWithUser {
    return {
      tenantId: companyId,
      user: {
        sub: actorId,
        tenant_id: companyId,
        scopes: ['view:compliance:own-company'],
      },
    } as RequestWithUser;
  }

  function evidenceView(targetType: EvidenceTargetType): EvidenceVersionView {
    return {
      id: '366def27-6d46-42e4-ac2a-cfab6a6588ce',
      documentId: 'a1a5e888-a82c-44c8-8827-885d30125ec7',
      companyId,
      classification: 'supporting_document',
      sensitivity: EvidenceSensitivity.INTERNAL,
      validityYear: 2026,
      originalName: 'soporte.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 128,
      contentHash: 'hash',
      version: 1,
      isCurrent: true,
      uploadedBy: actorId,
      uploadedAt: new Date('2026-12-04T12:00:00.000Z'),
      metadata: {},
      targetType,
      targetId: companyId,
      contextKey: null,
      standardCodes: ['ART9-08'],
      uploadedByName: 'Ana Responsable',
      validFrom: null,
      validUntil: null,
      reviewDueOn: null,
      validitySource: null,
      warningDays: 30,
      vigency: {
        state: 'without_expiry',
        kind: null,
        dueOn: null,
        daysRemaining: null,
      },
    };
  }
});
