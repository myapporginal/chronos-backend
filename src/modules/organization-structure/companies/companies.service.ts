import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Company } from './companies.entity';
import { Repository } from 'typeorm';
import { BaseCrudService } from '@common/utils/services/base-crud.service';
import { ApplicabilityService } from './services/applicability.service';
import { CompanyProfileResponseDto } from './dtos/company-profile-response.dto';
import { UpdateCompanyProfileDto } from './dtos/update-company-profile.dto';
import { ConflictException } from '@common/exceptions/conflict.exception';

@Injectable()
export class CompaniesService extends BaseCrudService<Company> {
  constructor(
    @InjectRepository(Company) repository: Repository<Company>,
    private readonly applicabilityService: ApplicabilityService,
  ) {
    super(repository);
  }

  async findCurrentProfile(
    companyId: string,
  ): Promise<CompanyProfileResponseDto> {
    const company = await this.findById(companyId);

    return {
      company,
      applicability: this.applicabilityService.calculate(
        company.employeeCount,
        company.riskClass,
      ),
    };
  }

  async updateCurrentProfile(
    companyId: string,
    dto: UpdateCompanyProfileDto,
  ): Promise<CompanyProfileResponseDto> {
    const company = await this.findById(companyId);

    if (dto.nit !== company.nit) {
      const companyWithNit = await this.repository.findOne({
        where: { nit: dto.nit },
      });
      if (companyWithNit) {
        throw new ConflictException(
          'Ya existe una empresa registrada con este NIT.',
          [
            {
              field: 'nit',
              message: 'El NIT ya está registrado para otra empresa.',
            },
          ],
        );
      }
    }

    Object.assign(company, {
      nit: dto.nit,
      name: dto.name,
      economicActivity: dto.economicActivity,
      riskClass: dto.riskClass,
      employeeCount: dto.employeeCount,
      city: dto.city,
      department: dto.department,
      arlName: dto.arlName ?? null,
    });

    const savedCompany = await this.repository.save(company);

    return {
      company: savedCompany,
      applicability: this.applicabilityService.calculate(
        savedCompany.employeeCount,
        savedCompany.riskClass,
      ),
    };
  }
}
