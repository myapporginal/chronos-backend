import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import type { Response } from 'express';
import { Readable, Writable } from 'node:stream';
import { ComplianceCycleController } from './compliance-cycle.controller';
import { ComplianceCycleService } from './compliance-cycle.service';
import { ComplianceExportService } from './services/compliance-export.service';
import {
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from './types/compliance-cycle.types';

describe('ComplianceCycleController', () => {
  const service = {
    synchronizeCurrent: jest.fn(),
    getResponsibilityOptions: jest.fn(),
    updateAssessment: jest.fn(),
    updateResponsibility: jest.fn(),
  };
  const exportService = {
    reviewPdf: jest.fn(),
    evidenceZip: jest.fn(),
  };
  const controller = new ComplianceCycleController(
    service as unknown as ComplianceCycleService,
    exportService as unknown as ComplianceExportService,
  );
  const request = {
    tenantId: '9baef0cb-d95f-4a8b-a869-a2110f8797a9',
    user: { sub: '01431dce-9d75-4034-b6c5-a7de7df18d50' },
  } as RequestWithUser;

  beforeEach(() => jest.clearAllMocks());

  it('scopes cycle synchronization to the authenticated company', async () => {
    service.synchronizeCurrent.mockResolvedValue({ id: 'cycle-id' });

    await controller.synchronizeCurrent(request);

    expect(service.synchronizeCurrent).toHaveBeenCalledWith(
      request.tenantId,
      request.user.sub,
    );
  });

  it('normalizes the standard code and forwards the authenticated actor', async () => {
    const dto = {
      preparationStatus: StandardPreparationStatus.IN_PROGRESS,
      selfAssessmentStatus: StandardSelfAssessmentStatus.NON_COMPLIANT,
      observation: 'Pendiente.',
    };
    service.updateAssessment.mockResolvedValue({ id: 'cycle-id' });

    await controller.updateAssessment('art9-02', dto, request);

    expect(service.updateAssessment).toHaveBeenCalledWith(
      request.tenantId,
      request.user.sub,
      'ART9-02',
      dto,
      expect.any(Date),
      expect.arrayContaining(['standard', 'sst_policy_version']),
    );
  });

  it('assigns responsibility within the authenticated company', async () => {
    const dto = {
      primaryEmployeeId: '11a041c5-25d0-466d-97c5-69807212e61f',
      collaboratorEmployeeIds: ['860c1f7d-f290-4330-a25c-97112d722a8a'],
    };
    service.updateResponsibility.mockResolvedValue({ id: 'cycle-id' });

    await controller.updateResponsibility('art9-03', dto, request);

    expect(service.updateResponsibility).toHaveBeenCalledWith(
      request.tenantId,
      request.user.sub,
      'ART9-03',
      dto,
    );
  });

  it('lists responsibility options for the authenticated company', async () => {
    service.getResponsibilityOptions.mockResolvedValue([]);

    await controller.responsibilityOptions(request);

    expect(service.getResponsibilityOptions).toHaveBeenCalledWith(
      request.tenantId,
    );
  });

  it('exports the review PDF with private download headers', async () => {
    const stream = Readable.from(['pdf']);
    exportService.reviewPdf.mockResolvedValue({
      fileName: 'revision-articulo-9-2026.pdf',
      mimeType: 'application/pdf',
      stream,
    });
    const response = writableResponse();

    await controller.exportFile('review.pdf', 2026, request, response.value);

    expect(exportService.reviewPdf).toHaveBeenCalledWith(
      request.tenantId,
      request.user.sub,
      2026,
      expect.arrayContaining(['standard', 'sst_policy_version']),
    );
    expect(response.headers['Content-Type']).toBe('application/pdf');
    expect(response.headers['Cache-Control']).toBe('private, no-store');
    expect(response.content()).toBe('pdf');
  });

  it('rejects export file names outside the explicit contract', () => {
    const response = writableResponse();

    expect(() =>
      controller.exportFile('all.zip', 2026, request, response.value),
    ).toThrow(NotFoundException);
    expect(exportService.evidenceZip).not.toHaveBeenCalled();
  });
});

function writableResponse() {
  const chunks: Buffer[] = [];
  const headers: Record<string, string> = {};
  const value = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(Buffer.from(chunk));
      callback();
    },
  }) as unknown as Response;
  value.setHeader = ((name: string, content: string) => {
    headers[name] = content;
    return value;
  }) as Response['setHeader'];
  return {
    value,
    headers,
    content: () => Buffer.concat(chunks).toString('utf8'),
  };
}
