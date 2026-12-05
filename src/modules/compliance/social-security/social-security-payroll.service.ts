import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { evaluatePayrollPeriod } from './services/payroll-period-evaluator';
import { PayrollEvidenceType } from './types/payroll.types';
import { SharedComplianceDomain } from '../cycles/services/shared-standard-context';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { UpsertHighRiskPensionPeriodDto } from './dtos/upsert-high-risk-pension-period.dto';
import { HighRiskPensionPeriod } from './entities/high-risk-pension-period.entity';
import { periodsOverlap } from './services/high-risk-pension-period-policy';

export interface UploadedPayrollFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

interface PayrollEvidenceView {
  id: string;
  evidence_type: PayrollEvidenceType;
  employee_id: string | null;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  version: number;
  uploaded_at: Date;
}

export interface PayrollOverview {
  year: number;
  current_period: string;
  periods: Array<{
    period: string;
    applicable_article: number;
    standard_codes: string[];
    status: string;
    missing_company_evidence: boolean;
    employee_count: number;
    contractor_count: number;
    supported_contractor_count: number;
    company_evidence: PayrollEvidenceView | null;
    contractors: Array<{
      id: string;
      first_name: string;
      last_name: string;
      document_number: string;
      has_support: boolean;
      evidence: PayrollEvidenceView | null;
    }>;
    high_risk_workers: Array<{
      id: string;
      first_name: string;
      last_name: string;
      document_number: string;
      has_support: boolean;
      evidence: PayrollEvidenceView | null;
    }>;
  }>;
  high_risk_pension_periods: Array<{
    id: string;
    employee_id: string;
    employee_name: string;
    start_date: string;
    end_date: string | null;
  }>;
  employees: Array<{
    id: string;
    first_name: string;
    last_name: string;
    document_number: string;
  }>;
  standard_context: {
    applicable_article: number;
    standard_codes: string[];
  };
  validation_scope: string;
}

interface PayrollEvidenceRecord extends EvidenceVersionView {
  period: string;
  evidenceType: PayrollEvidenceType;
  employeeId: string | null;
}

@Injectable()
export class SocialSecurityPayrollService {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(HighRiskPensionPeriod)
    private readonly highRiskPeriodRepository: Repository<HighRiskPensionPeriod>,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(
    companyId: string,
    requestedYear?: number,
  ): Promise<PayrollOverview> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const year = requestedYear ?? currentYear;

    if (!Number.isInteger(year) || year < 2000 || year > currentYear) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'Selecciona un año válido no posterior al actual.',
        },
      ]);
    }

    const [evidence, workers, highRiskPeriods] = await Promise.all([
      this.evidenceService
        .listDomainEvidence(
          companyId,
          EvidenceTargetType.SOCIAL_SECURITY_PAYROLL,
        )
        .then((items) =>
          items
            .filter((item) => item.validityYear === year && item.isCurrent)
            .map((item) => this.toPayrollRecord(item)),
        ),
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoinAndSelect('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .getMany(),
      this.highRiskPeriodRepository.find({
        where: { companyId },
        relations: { employee: true },
        order: { startDate: 'DESC' },
      }),
    ]);

    const monthCount = year === currentYear ? currentMonth : 12;
    const months = Array.from(
      { length: monthCount },
      (_, index) => monthCount - index,
    );
    const periods = await Promise.all(
      months.map(async (month) => {
        const period = `${year}-${String(month).padStart(2, '0')}`;
        const periodDate = `${period}-01`;
        const periodEnd = `${period}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, '0')}`;
        const context = await this.standardContext.resolve(
          companyId,
          periodDate,
          SharedComplianceDomain.SOCIAL_SECURITY,
          now,
        );
        const eligibleWorkers = workers.filter((worker) =>
          this.wasActiveDuringPeriod(worker, year, month),
        );
        const employees = eligibleWorkers.filter(
          (worker) => worker.workerType === WorkerType.EMPLOYEE,
        );
        const contractors = eligibleWorkers.filter(
          (worker) => worker.workerType === WorkerType.CONTRACTOR,
        );
        const periodEvidence = evidence.filter(
          (item) => item.period === periodDate,
        );
        const companyEvidence = periodEvidence.find(
          (item) => item.evidenceType === PayrollEvidenceType.COMPANY_PAYROLL,
        );
        const contractorEvidence = periodEvidence.filter(
          (item) =>
            item.evidenceType === PayrollEvidenceType.CONTRACTOR_SUPPORT,
        );
        const highRiskEvidence = periodEvidence.filter(
          (item) =>
            item.evidenceType === PayrollEvidenceType.HIGH_RISK_PENSION_SUPPORT,
        );
        const evidenceByContractor = new Map(
          contractorEvidence.map((item) => [item.employeeId, item]),
        );
        const evidenceByHighRiskWorker = new Map(
          highRiskEvidence.map((item) => [item.employeeId, item]),
        );
        const highRiskEmployees =
          context.applicableArticle === 9
            ? employees.filter((employee) =>
                highRiskPeriods.some(
                  (item) =>
                    item.employeeId === employee.id &&
                    item.startDate <= periodEnd &&
                    (!item.endDate || item.endDate >= periodDate),
                ),
              )
            : [];
        const evaluation = evaluatePayrollPeriod({
          employeeCount: employees.length,
          contractorIds: contractors.map((worker) => worker.id),
          hasCompanyEvidence: Boolean(companyEvidence),
          supportedContractorIds: contractorEvidence
            .map((item) => item.employeeId)
            .filter((id): id is string => Boolean(id)),
          highRiskEmployeeIds: highRiskEmployees.map((worker) => worker.id),
          supportedHighRiskEmployeeIds: highRiskEvidence
            .map((item) => item.employeeId)
            .filter((id): id is string => Boolean(id)),
        });

        return {
          period,
          applicable_article: context.applicableArticle,
          standard_codes: context.standardCodes,
          status: evaluation.status,
          missing_company_evidence: evaluation.missingCompanyEvidence,
          employee_count: employees.length,
          contractor_count: contractors.length,
          supported_contractor_count:
            contractors.length - evaluation.missingContractorIds.length,
          company_evidence: companyEvidence
            ? this.toEvidenceView(companyEvidence)
            : null,
          contractors: contractors.map((contractor) => {
            const contractorFile = evidenceByContractor.get(contractor.id);
            return {
              id: contractor.id,
              first_name: contractor.firstName,
              last_name: contractor.lastName,
              document_number: contractor.documentNumber,
              has_support: Boolean(contractorFile),
              evidence: contractorFile
                ? this.toEvidenceView(contractorFile)
                : null,
            };
          }),
          high_risk_workers: highRiskEmployees.map((worker) => {
            const workerEvidence = evidenceByHighRiskWorker.get(worker.id);
            return {
              id: worker.id,
              first_name: worker.firstName,
              last_name: worker.lastName,
              document_number: worker.documentNumber,
              has_support: Boolean(workerEvidence),
              evidence: workerEvidence
                ? this.toEvidenceView(workerEvidence)
                : null,
            };
          }),
        };
      }),
    );

    return {
      year,
      current_period: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
      periods,
      high_risk_pension_periods: highRiskPeriods.map((item) => ({
        id: item.id,
        employee_id: item.employeeId,
        employee_name:
          `${item.employee.firstName} ${item.employee.lastName}`.trim(),
        start_date: item.startDate,
        end_date: item.endDate,
      })),
      employees: workers
        .filter((worker) => worker.workerType === WorkerType.EMPLOYEE)
        .map((worker) => ({
          id: worker.id,
          first_name: worker.firstName,
          last_name: worker.lastName,
          document_number: worker.documentNumber,
        })),
      standard_context: {
        applicable_article: periods[0]?.applicable_article ?? 0,
        standard_codes: periods[0]?.standard_codes ?? [],
      },
      validation_scope:
        'El estado refleja archivos registrados y cobertura documental; no certifica el pago ni el cumplimiento.',
    };
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    period: string,
    evidenceType: PayrollEvidenceType,
    employeeId: string | undefined,
    file: UploadedPayrollFile,
  ): Promise<PayrollOverview> {
    const { periodDate, year, month } = this.validatePeriod(period);
    const context = await this.standardContext.resolve(
      companyId,
      periodDate,
      SharedComplianceDomain.SOCIAL_SECURITY,
    );
    if (
      evidenceType === PayrollEvidenceType.HIGH_RISK_PENSION_SUPPORT &&
      context.applicableArticle !== 9
    ) {
      throw new ValidationException([
        {
          field: 'type',
          message:
            'El soporte especial de pensión se gestiona en el estándar del Artículo 9.',
        },
      ]);
    }
    const targetEmployeeId = await this.validateTarget(
      companyId,
      year,
      month,
      evidenceType,
      employeeId,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: year,
      classification: evidenceType,
      sensitivity: EvidenceSensitivity.RESTRICTED,
      target: {
        type: EvidenceTargetType.SOCIAL_SECURITY_PAYROLL,
        id: targetEmployeeId ?? companyId,
        contextKey: periodDate,
      },
      standardCodes: context.standardCodes,
      documentMetadata: {
        period: periodDate,
        employee_id: targetEmployeeId,
      },
      file,
    });

    return this.getOverview(companyId, year);
  }

  async saveHighRiskPeriod(
    companyId: string,
    userId: string,
    dto: UpsertHighRiskPensionPeriodDto,
    periodId?: string,
  ): Promise<PayrollOverview> {
    if (dto.endDate && dto.endDate < dto.startDate) {
      throw new ValidationException([
        {
          field: 'end_date',
          message: 'La fecha final no puede ser anterior a la fecha inicial.',
        },
      ]);
    }
    const employee = await this.employeeRepository.findOne({
      where: { id: dto.employeeId },
      relations: { workCenter: true },
    });
    if (
      !employee ||
      employee.workCenter.companyId !== companyId ||
      employee.workerType !== WorkerType.EMPLOYEE
    ) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'Selecciona un empleado de esta empresa.',
        },
      ]);
    }
    const existing = periodId
      ? await this.highRiskPeriodRepository.findOne({
          where: { id: periodId, companyId },
        })
      : null;
    if (periodId && !existing) throw new NotFoundException();
    const periods = await this.highRiskPeriodRepository.find({
      where: { companyId, employeeId: dto.employeeId },
    });
    if (
      periods.some(
        (item) =>
          item.id !== periodId &&
          periodsOverlap(
            { startDate: item.startDate, endDate: item.endDate },
            { startDate: dto.startDate, endDate: dto.endDate ?? null },
          ),
      )
    ) {
      throw new ValidationException([
        {
          field: 'start_date',
          message: 'La vigencia se cruza con otro periodo de este trabajador.',
        },
      ]);
    }
    const record = existing ?? this.highRiskPeriodRepository.create();
    Object.assign(record, {
      id: existing?.id ?? randomUUID(),
      companyId,
      employeeId: dto.employeeId,
      startDate: dto.startDate,
      endDate: dto.endDate ?? null,
      createdBy: existing?.createdBy ?? userId,
      updatedBy: userId,
    });
    await this.highRiskPeriodRepository.save(record);
    return this.getOverview(companyId, Number(dto.startDate.slice(0, 4)));
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }

  private async validateTarget(
    companyId: string,
    year: number,
    month: number,
    evidenceType: PayrollEvidenceType,
    employeeId?: string,
  ): Promise<string | null> {
    if (evidenceType === PayrollEvidenceType.COMPANY_PAYROLL) {
      if (employeeId) {
        throw new ValidationException([
          {
            field: 'employee_id',
            message: 'La planilla principal no se vincula a un trabajador.',
          },
        ]);
      }
      return null;
    }

    if (!employeeId) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'Selecciona el contratista del soporte.',
        },
      ]);
    }
    const worker = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: { workCenter: true },
    });
    const expectedType =
      evidenceType === PayrollEvidenceType.CONTRACTOR_SUPPORT
        ? WorkerType.CONTRACTOR
        : WorkerType.EMPLOYEE;
    if (
      !worker ||
      worker.workCenter.companyId !== companyId ||
      worker.workerType !== expectedType ||
      !this.wasActiveDuringPeriod(worker, year, month)
    ) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'El trabajador no pertenece a este periodo o empresa.',
        },
      ]);
    }
    if (evidenceType === PayrollEvidenceType.HIGH_RISK_PENSION_SUPPORT) {
      const start = `${year}-${String(month).padStart(2, '0')}-01`;
      const end = `${year}-${String(month).padStart(2, '0')}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, '0')}`;
      const periods = await this.highRiskPeriodRepository.find({
        where: { companyId, employeeId: worker.id },
      });
      if (
        !periods.some(
          (item) =>
            item.startDate <= end && (!item.endDate || item.endDate >= start),
        )
      ) {
        throw new ValidationException([
          {
            field: 'employee_id',
            message:
              'El trabajador no tiene una condición de pensión de alto riesgo vigente en este periodo.',
          },
        ]);
      }
    }
    return worker.id;
  }

  private validatePeriod(period: string): {
    periodDate: string;
    year: number;
    month: number;
  } {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
    if (!match) {
      throw new ValidationException([
        {
          field: 'period',
          message: 'El periodo debe tener el formato AAAA-MM.',
        },
      ]);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const now = new Date();
    if (
      year < 2000 ||
      year > now.getFullYear() ||
      (year === now.getFullYear() && month > now.getMonth() + 1)
    ) {
      throw new ValidationException([
        {
          field: 'period',
          message: 'No puedes cargar evidencia para un periodo futuro.',
        },
      ]);
    }
    return { periodDate: `${period}-01`, year, month };
  }

  private wasActiveDuringPeriod(
    worker: Employee,
    year: number,
    month: number,
  ): boolean {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return (
      worker.entryDate <= end && (!worker.exitDate || worker.exitDate >= start)
    );
  }

  private toEvidenceView(evidence: PayrollEvidenceRecord): PayrollEvidenceView {
    return {
      id: evidence.id,
      evidence_type: evidence.evidenceType,
      employee_id: evidence.employeeId,
      original_name: evidence.originalName,
      mime_type: evidence.mimeType,
      size_bytes: evidence.sizeBytes,
      version: evidence.version,
      uploaded_at: evidence.uploadedAt,
    };
  }

  private toPayrollRecord(
    evidence: EvidenceVersionView,
  ): PayrollEvidenceRecord {
    return Object.assign(evidence, {
      period: String(evidence.metadata.period),
      evidenceType: evidence.classification as PayrollEvidenceType,
      employeeId: (evidence.metadata.employee_id as string | null) ?? null,
    });
  }
}
