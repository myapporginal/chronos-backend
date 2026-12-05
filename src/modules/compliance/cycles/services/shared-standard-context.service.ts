import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { ApplicabilityService } from '@modules/organization-structure/companies/services/applicability.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ComplianceApplicabilityVersion } from '../entities/compliance-applicability-version.entity';
import { ComplianceCycle } from '../entities/compliance-cycle.entity';
import { dateInColombia } from './compliance-cycle-policy';
import {
  resolveSharedStandardCodes,
  selectApplicabilityArticle,
  SharedComplianceDomain,
} from './shared-standard-context';

export interface SharedStandardContext {
  applicableArticle: number;
  standardCodes: string[];
}

@Injectable()
export class SharedStandardContextService {
  constructor(
    @InjectRepository(ComplianceCycle)
    private readonly cycleRepository: Repository<ComplianceCycle>,
    @InjectRepository(ComplianceApplicabilityVersion)
    private readonly applicabilityRepository: Repository<ComplianceApplicabilityVersion>,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
    private readonly applicabilityService: ApplicabilityService,
  ) {}

  async resolve(
    companyId: string,
    reference: string | Date,
    domain: SharedComplianceDomain,
    now = new Date(),
  ): Promise<SharedStandardContext> {
    const applicableArticle = await this.resolveApplicableArticle(
      companyId,
      reference,
      now,
    );
    return {
      applicableArticle,
      standardCodes: resolveSharedStandardCodes(domain, applicableArticle),
    };
  }

  async resolveApplicableArticle(
    companyId: string,
    reference: string | Date,
    now = new Date(),
  ): Promise<number> {
    const referenceDate = this.asReferenceDate(reference);
    const year = Number(dateInColombia(referenceDate).slice(0, 4));
    const cycle = await this.cycleRepository.findOne({
      where: { companyId, year },
    });

    let applicableArticle: number | null = null;
    if (cycle) {
      const versions = await this.applicabilityRepository.find({
        where: { cycleId: cycle.id, companyId },
        order: { version: 'ASC' },
      });
      applicableArticle = selectApplicabilityArticle(versions, referenceDate);
    } else if (year === Number(dateInColombia(now).slice(0, 4))) {
      const company = await this.companyRepository.findOne({
        where: { id: companyId },
      });
      if (!company) throw new NotFoundException();
      applicableArticle = this.applicabilityService.calculate(
        company.employeeCount,
        company.riskClass,
      ).article;
    } else {
      throw new ValidationException([
        {
          field: 'year',
          message:
            'No existe un historial de aplicabilidad para la vigencia seleccionada.',
        },
      ]);
    }

    if (applicableArticle === null) throw new NotFoundException();
    return applicableArticle;
  }

  private asReferenceDate(reference: string | Date): Date {
    if (reference instanceof Date) return reference;
    return new Date(`${reference.slice(0, 10)}T12:00:00-05:00`);
  }
}
