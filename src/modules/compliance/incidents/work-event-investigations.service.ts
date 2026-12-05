import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ConflictException } from '@common/exceptions/conflict.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import { UpsertInvestigationTeamDto } from './dtos/investigation-team.dto';
import { InvestigationTeamParticipant } from './entities/investigation-team-participant.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import { evaluateInvestigationTeam } from './services/investigation-team-policy';
import {
  InvestigationParticipantSource,
  InvestigationStatus,
} from './types/work-event.types';

@Injectable()
export class WorkEventInvestigationsService {
  constructor(
    @InjectRepository(WorkEvent)
    private readonly eventRepository: Repository<WorkEvent>,
    @InjectRepository(WorkEventInvestigation)
    private readonly investigationRepository: Repository<WorkEventInvestigation>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
  ) {}

  async saveTeam(
    companyId: string,
    actorId: string,
    eventId: string,
    dto: UpsertInvestigationTeamDto,
  ) {
    const event = await this.eventRepository.findOne({
      where: { id: eventId, companyId },
    });
    if (!event) throw new NotFoundException();

    const internalIds = [
      ...new Set(
        dto.participants
          .filter(
            (participant) =>
              participant.source === InvestigationParticipantSource.INTERNAL,
          )
          .map((participant) => participant.employeeId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const internalEmployees =
      internalIds.length === 0
        ? []
        : await this.employeeRepository.find({
            where: {
              id: In(internalIds),
              workCenter: { companyId },
            },
            relations: { workCenter: true },
          });
    if (internalEmployees.length !== internalIds.length) {
      throw new ValidationException([
        {
          field: 'participants',
          message: 'Una de las personas internas no pertenece a la empresa.',
        },
      ]);
    }
    const employeeById = new Map(
      internalEmployees.map((employee) => [employee.id, employee]),
    );

    let current = await this.investigationRepository.findOne({
      where: { eventId, companyId },
      relations: { participants: true },
    });
    if (current && current.status !== InvestigationStatus.DRAFT) {
      throw new ConflictException(
        'El equipo solo puede modificarse mientras la investigación está en borrador.',
      );
    }
    const saved = await this.dataSource.transaction(async (manager) => {
      const investigations = manager.getRepository(WorkEventInvestigation);
      const participants = manager.getRepository(InvestigationTeamParticipant);
      const locked = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (locked) current = locked;
      if (current && current.status !== InvestigationStatus.DRAFT) {
        throw new ConflictException(
          'El equipo solo puede modificarse mientras la investigación está en borrador.',
        );
      }
      if (!current) {
        current = investigations.create({
          id: randomUUID(),
          companyId,
          eventId,
          status: InvestigationStatus.DRAFT,
          teamVersion: 0,
          analysisVersion: 0,
          revision: 1,
          factualNarrative: null,
          analysisMethod: null,
          conclusions: null,
          createdBy: actorId,
          updatedBy: actorId,
          closedAt: null,
          closedBy: null,
        });
      }
      const nextVersion = current.teamVersion + 1;
      current.teamVersion = nextVersion;
      current.updatedBy = actorId;
      current = await investigations.save(current);
      await participants.softDelete({ investigationId: current.id });

      const created = dto.participants.map((participant) => {
        const employee = participant.employeeId
          ? employeeById.get(participant.employeeId)
          : undefined;
        return participants.create({
          id: randomUUID(),
          investigationId: current!.id,
          teamVersion: nextVersion,
          role: participant.role,
          source: participant.source,
          employeeId: employee?.id ?? null,
          fullName: employee
            ? `${employee.firstName} ${employee.lastName}`
            : participant.fullName!.trim(),
          roleTitle: participant.roleTitle.trim(),
          organization: participant.organization?.trim() || null,
          licenseNumber: participant.licenseNumber?.trim() || null,
          licenseIssuedBy: participant.licenseIssuedBy?.trim() || null,
          createdBy: actorId,
        });
      });
      const team = await participants.save(created);
      return { investigation: current, participants: team };
    });

    return this.toView(event, saved.investigation, saved.participants);
  }

  private toView(
    event: WorkEvent,
    investigation: WorkEventInvestigation,
    participants: InvestigationTeamParticipant[],
  ) {
    const evaluation = evaluateInvestigationTeam(
      event.type,
      event.accidentSeverity,
      participants,
    );
    return {
      id: investigation.id,
      status: investigation.status,
      team_version: investigation.teamVersion,
      team_ready_for_closure: evaluation.readyForClosure,
      team_issues: evaluation.issues,
      participants: participants.map((participant) => ({
        id: participant.id,
        team_version: participant.teamVersion,
        role: participant.role,
        source: participant.source,
        employee_id: participant.employeeId,
        full_name: participant.fullName,
        role_title: participant.roleTitle,
        organization: participant.organization,
        license_number: participant.licenseNumber,
        license_issued_by: participant.licenseIssuedBy,
      })),
    };
  }
}
