import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { CompaniesService } from '@modules/organization-structure/companies/companies.service';
import { SstResponsible } from '../responsible-sst/entities/sst-responsible.entity';
import {
  DesignationAcceptance,
  DesignationSnapshot,
} from './entities/designation-acceptance.entity';
import { LegalRepresentative } from './entities/legal-representative.entity';
import { DesignationSnapshotService } from './services/designation-snapshot.service';

export const DESIGNATION_DECLARATION_VERSION = 'sst-designation-v1';
export const DESIGNATION_DECLARATION_TEXT =
  'Confirmo que tengo autoridad para aceptar esta designación y que revisé los datos presentados.';

@Injectable()
export class DesignationService {
  constructor(
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    @InjectRepository(DesignationAcceptance)
    private readonly acceptanceRepository: Repository<DesignationAcceptance>,
    private readonly companiesService: CompaniesService,
    private readonly snapshotService: DesignationSnapshotService,
  ) {}

  async getState(
    companyId: string,
    responsible: SstResponsible | null,
    userId?: string,
  ) {
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: ['user'],
    });
    const latest = await this.acceptanceRepository.findOne({
      where: { companyId },
      order: { acceptedAt: 'DESC' },
      relations: ['acceptingUser'],
    });
    let currentHash: string | null = null;
    if (representative && responsible) {
      const company = await this.companiesService.findById(companyId);
      currentHash = this.snapshotService.hash(
        this.snapshotService.build(
          company,
          responsible,
          representative,
          representative.user,
        ),
      );
    }
    const isCurrent = Boolean(
      latest && currentHash && latest.snapshotHash === currentHash,
    );

    let status = 'missing_representative';
    if (representative && !representative.user.isActive)
      status = 'pending_activation';
    else if (representative && !responsible) status = 'missing_responsible';
    else if (representative && responsible && !latest)
      status = 'pending_acceptance';
    else if (latest && isCurrent) status = 'accepted';
    else if (latest) status = 'needs_reacceptance';

    return {
      representative: representative
        ? {
            id: representative.id,
            first_name: representative.user.firstName,
            last_name: representative.user.lastName,
            email: representative.user.email,
            document_type: representative.documentType,
            document_number: representative.documentNumber,
            job_title: representative.jobTitle,
            access_status: representative.user.isActive
              ? 'active'
              : 'pending_activation',
          }
        : null,
      designation: {
        status,
        can_accept: Boolean(
          representative?.user.isActive &&
          representative.userId === userId &&
          responsible,
        ),
        acceptance: latest
          ? {
              id: latest.id,
              accepted_at: latest.acceptedAt,
              accepted_by:
                `${latest.acceptingUser.firstName} ${latest.acceptingUser.lastName}`.trim(),
              is_current: isCurrent,
            }
          : null,
        letter_available: isCurrent,
      },
    };
  }

  async accept(companyId: string, userId: string) {
    const responsible = await this.acceptanceRepository.manager
      .getRepository(SstResponsible)
      .findOne({ where: { companyId } });
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: ['user'],
    });
    if (
      !representative ||
      !representative.user.isActive ||
      representative.userId !== userId
    ) {
      throw new ForbiddenException();
    }
    if (!responsible) {
      throw new NotFoundException([
        {
          field: 'responsible',
          message: 'Primero registra al responsable del SG-SST.',
        },
      ]);
    }

    const company = await this.companiesService.findById(companyId);
    const snapshot = this.snapshotService.build(
      company,
      responsible,
      representative,
      representative.user,
    );
    const snapshotHash = this.snapshotService.hash(snapshot);
    const existing = await this.acceptanceRepository.findOne({
      where: { companyId, snapshotHash, acceptedBy: userId },
    });
    if (!existing) {
      await this.acceptanceRepository.save(
        this.acceptanceRepository.create({
          id: randomUUID(),
          companyId,
          responsibleId: responsible.id,
          representativeId: representative.id,
          acceptedBy: userId,
          acceptedAt: new Date(),
          declarationVersion: DESIGNATION_DECLARATION_VERSION,
          declarationText: DESIGNATION_DECLARATION_TEXT,
          snapshot,
          snapshotHash,
        }),
      );
    }
    return this.getState(companyId, responsible, userId);
  }

  async getCurrentLetter(
    companyId: string,
  ): Promise<DesignationSnapshot & { accepted_at: Date }> {
    const responsible = await this.acceptanceRepository.manager
      .getRepository(SstResponsible)
      .findOne({ where: { companyId } });
    const state = await this.getState(companyId, responsible);
    if (!state.designation.letter_available || !state.designation.acceptance) {
      throw new NotFoundException([
        {
          field: 'designation',
          message: 'No hay una carta aceptada y vigente.',
        },
      ]);
    }
    const acceptance = await this.acceptanceRepository.findOne({
      where: { id: state.designation.acceptance.id, companyId },
    });
    if (!acceptance) throw new NotFoundException();
    return { ...acceptance.snapshot, accepted_at: acceptance.acceptedAt };
  }
}
