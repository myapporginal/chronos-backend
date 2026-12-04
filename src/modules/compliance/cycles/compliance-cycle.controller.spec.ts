import type { RequestWithUser } from '@common/guards/tenant-permissions.guard';
import { ComplianceCycleController } from './compliance-cycle.controller';
import { ComplianceCycleService } from './compliance-cycle.service';
import {
  StandardPreparationStatus,
  StandardSelfAssessmentStatus,
} from './types/compliance-cycle.types';

describe('ComplianceCycleController', () => {
  const service = {
    synchronizeCurrent: jest.fn(),
    updateAssessment: jest.fn(),
  };
  const controller = new ComplianceCycleController(
    service as unknown as ComplianceCycleService,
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
    );
  });
});
