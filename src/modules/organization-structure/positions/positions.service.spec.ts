import { Position } from './position.entity';
import { PositionsService } from './positions.service';

describe('PositionsService', () => {
  const positionRepository = {
    metadata: { name: 'Position' },
    findOne: jest.fn(),
    save: jest.fn(),
  };
  const workCenterRepository = { findOne: jest.fn() };
  const service = new PositionsService(
    positionRepository as never,
    workCenterRepository as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('does not allow an existing position from another tenant to be reassigned', async () => {
    const position = Object.assign(new Position(), {
      id: '14bb5855-c7b7-45ed-8d85-b52767cde108',
      workCenterId: '0d1c44b4-9003-4730-a6c0-d2bd759e180a',
      name: 'Operario de producción',
    });

    positionRepository.findOne.mockResolvedValue({
      id: position.id,
      workCenter: { companyId: 'tenant-b' },
    });
    workCenterRepository.findOne.mockResolvedValue({
      id: position.workCenterId,
      companyId: 'tenant-a',
    });

    await expect(
      service.saveForTenant(position, 'tenant-a'),
    ).rejects.toBeDefined();
    expect(positionRepository.save).not.toHaveBeenCalled();
  });
});
