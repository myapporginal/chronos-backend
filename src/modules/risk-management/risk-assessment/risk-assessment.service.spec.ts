import { RiskStatus } from '../common/utils/enums';
import { CreateOrUpdateRiskAssessmentDto } from './dtos/create-or-update.dto';
import { RiskAssessmentService } from './risk-assessment.service';

describe('RiskAssessmentService', () => {
  const assessmentRepository = {
    findOne: jest.fn(),
    save: jest.fn(),
  };
  const workCenterRepository = { findOne: jest.fn() };
  const workAreaRepository = { findOne: jest.fn() };
  const positionRepository = { findOne: jest.fn() };
  const hazardRepository = { findOne: jest.fn() };
  const workflowService = { mutateDraft: jest.fn() };
  const service = new RiskAssessmentService(
    assessmentRepository as never,
    workCenterRepository as never,
    workAreaRepository as never,
    positionRepository as never,
    hazardRepository as never,
    workflowService as never,
  );

  const dto: CreateOrUpdateRiskAssessmentDto = {
    work_center_id: '4e40a522-b8dd-4b7e-ad11-ab96b2bec403',
    work_area_id: null,
    position_id: null,
    hazard_id: '2153fb86-1794-43bd-a8c5-653bb44187b0',
    process_name: 'Producción',
    activity: 'Operar máquina',
    is_routine: true,
    workers_exposed: 2,
    existing_controls: null,
    nd: 6,
    ne: 3,
    nc: 25,
    status: RiskStatus.IDENTIFIED,
    last_review_date: '2026-12-02',
    next_review_date: '2027-12-02',
  };

  beforeEach(() => jest.clearAllMocks());

  it('does not update an assessment outside the current tenant', async () => {
    assessmentRepository.findOne.mockResolvedValue(null);

    await expect(
      service.updateForTenant(
        '77b7aa30-6bd8-42e1-b72b-f8e851398956',
        dto,
        'tenant-a',
        'user-a',
      ),
    ).rejects.toBeDefined();
    expect(assessmentRepository.save).not.toHaveBeenCalled();
  });
});
