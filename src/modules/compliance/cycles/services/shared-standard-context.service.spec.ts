import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { Repository } from 'typeorm';
import { ComplianceApplicabilityVersion } from '../entities/compliance-applicability-version.entity';
import { ComplianceCycle } from '../entities/compliance-cycle.entity';
import { SharedComplianceDomain } from './shared-standard-context';
import { SharedStandardContextService } from './shared-standard-context.service';

describe('SharedStandardContextService', () => {
  const companyId = 'd0f75380-d28a-4eb7-bb89-936178c9d18a';
  const cycle = Object.assign(new ComplianceCycle(), {
    id: 'e901ca69-3e74-48cd-945a-929d238e2550',
    companyId,
    year: 2026,
  });
  const company = Object.assign(new Company(), {
    id: companyId,
    employeeCount: 20,
    riskClass: 2,
  });

  it('resolves the standard from the version active on the record date', async () => {
    const service = new SharedStandardContextService(
      {
        findOne: jest.fn(async () => cycle),
      } as unknown as Repository<ComplianceCycle>,
      {
        find: jest.fn(async () => [
          Object.assign(new ComplianceApplicabilityVersion(), {
            applicableArticle: 3,
            effectiveFrom: new Date('2026-01-01T05:00:00.000Z'),
            effectiveTo: new Date('2026-06-01T15:00:00.000Z'),
          }),
          Object.assign(new ComplianceApplicabilityVersion(), {
            applicableArticle: 9,
            effectiveFrom: new Date('2026-06-01T15:00:00.000Z'),
            effectiveTo: null,
          }),
        ]),
      } as unknown as Repository<ComplianceApplicabilityVersion>,
      {
        findOne: jest.fn(async () => company),
      } as unknown as Repository<Company>,
      new ApplicabilityService(),
    );

    await expect(
      service.resolve(
        companyId,
        '2026-05-10',
        SharedComplianceDomain.SOCIAL_SECURITY,
      ),
    ).resolves.toEqual({ applicableArticle: 3, standardCodes: ['ART3-02'] });
  });

  it('does not infer a past-year applicability when no historical cycle exists', async () => {
    const service = new SharedStandardContextService(
      {
        findOne: jest.fn(async () => null),
      } as unknown as Repository<ComplianceCycle>,
      {
        find: jest.fn(),
      } as unknown as Repository<ComplianceApplicabilityVersion>,
      {
        findOne: jest.fn(async () => company),
      } as unknown as Repository<Company>,
      new ApplicabilityService(),
    );

    await expect(
      service.resolve(
        companyId,
        '2025-05-10',
        SharedComplianceDomain.SOCIAL_SECURITY,
        new Date('2026-12-04T12:00:00.000Z'),
      ),
    ).rejects.toBeInstanceOf(ValidationException);
  });
});
