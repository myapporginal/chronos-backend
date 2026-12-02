import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { DesignationService } from './designation.service';

describe('DesignationService', () => {
  const companyId = 'a17dc6dd-d21c-4586-a113-64534909dd15';
  const user = {
    id: '1ce2ad45-8df7-4c06-b3c8-58f2441aa63f',
    firstName: 'Laura',
    lastName: 'Gómez',
    isActive: true,
  };
  const responsible = { id: '829cb238-4328-441f-98ae-0c301352aa41' };
  const representative = {
    id: '44cc3c45-5109-41c9-a17e-f10bc412775e',
    userId: user.id,
    user,
    documentType: 'CC',
    documentNumber: '1098765432',
    jobTitle: 'Representante legal',
  };
  const acceptance = {
    id: '64ec2833-93e2-4316-8ff4-eb73f48fcce3',
    snapshotHash: 'current-hash',
    acceptedAt: new Date('2026-12-02T12:00:00.000Z'),
    acceptingUser: user,
  };

  const representativeRepository = { findOne: jest.fn() };
  const responsibleRepository = { findOne: jest.fn() };
  const acceptanceRepository = {
    findOne: jest.fn(),
    manager: { getRepository: jest.fn(() => responsibleRepository) },
    create: jest.fn(),
    save: jest.fn(),
  };
  const companiesService = { findById: jest.fn() };
  const snapshotService = { build: jest.fn(), hash: jest.fn() };
  const service = new DesignationService(
    representativeRepository as never,
    acceptanceRepository as never,
    companiesService as never,
    snapshotService as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    representativeRepository.findOne.mockResolvedValue(representative);
    acceptanceRepository.findOne.mockResolvedValue(acceptance);
    companiesService.findById.mockResolvedValue({});
    snapshotService.build.mockReturnValue({});
    snapshotService.hash.mockReturnValue('current-hash');
  });

  it('marks the accepted letter current only when its immutable data still matches', async () => {
    const result = await service.getState(
      companyId,
      responsible as never,
      user.id,
    );

    expect(result.designation.status).toBe('accepted');
    expect(result.designation.letter_available).toBe(true);
    expect(result.designation.can_accept).toBe(true);
  });

  it('requires a new acceptance after relevant data changes', async () => {
    snapshotService.hash.mockReturnValue('changed-hash');

    const result = await service.getState(
      companyId,
      responsible as never,
      user.id,
    );

    expect(result.designation.status).toBe('needs_reacceptance');
    expect(result.designation.letter_available).toBe(false);
  });

  it('rejects acceptance from a user other than the company legal representative', async () => {
    responsibleRepository.findOne.mockResolvedValue(responsible);

    await expect(
      service.accept(companyId, 'different-user'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(acceptanceRepository.save).not.toHaveBeenCalled();
  });
});
