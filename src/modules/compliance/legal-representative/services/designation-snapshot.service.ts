import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { User } from '@modules/access-control/users/user.entity';
import type { Company } from '@modules/organization-structure/companies/companies.entity';
import type { DesignationSnapshot } from '../entities/designation-acceptance.entity';
import type { LegalRepresentative } from '../entities/legal-representative.entity';
import type { SstResponsible } from '../../responsible-sst/entities/sst-responsible.entity';

@Injectable()
export class DesignationSnapshotService {
  build(
    company: Company,
    responsible: SstResponsible,
    representative: LegalRepresentative,
    user: User,
  ): DesignationSnapshot {
    return {
      company: {
        name: company.name,
        nit: company.nit,
        city: company.city,
        department: company.department,
      },
      responsible: {
        full_name: responsible.fullName,
        document_type: responsible.documentType,
        document_number: responsible.documentNumber,
        designation_date: responsible.designationDate,
      },
      representative: {
        full_name: `${user.firstName} ${user.lastName}`.trim(),
        document_type: representative.documentType,
        document_number: representative.documentNumber,
        job_title: representative.jobTitle,
      },
    };
  }

  hash(snapshot: DesignationSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
