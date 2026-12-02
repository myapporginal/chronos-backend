import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Between, IsNull, Repository } from 'typeorm';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkerType } from '@modules/organization-structure/employees/employee-affiliation';
import { PrivateStoragePort } from '../storage/private-storage.port';
import { PayrollEvidence } from './entities/payroll-evidence.entity';
import { evaluatePayrollPeriod } from './services/payroll-period-evaluator';
import { PayrollEvidenceType } from './types/payroll.types';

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
  }>;
  validation_scope: string;
}

@Injectable()
export class SocialSecurityPayrollService {
  constructor(
    @InjectRepository(PayrollEvidence)
    private readonly evidenceRepository: Repository<PayrollEvidence>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly storage: PrivateStoragePort,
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

    const [evidence, workers] = await Promise.all([
      this.evidenceRepository.find({
        where: {
          companyId,
          period: Between(`${year}-01-01`, `${year}-12-31`),
          isCurrent: true,
        },
        relations: { employee: true },
        order: { period: 'DESC', createdAt: 'DESC' },
      }),
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoinAndSelect('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .getMany(),
    ]);

    const monthCount = year === currentYear ? currentMonth : 12;
    const periods = Array.from(
      { length: monthCount },
      (_, index) => monthCount - index,
    ).map((month) => {
      const period = `${year}-${String(month).padStart(2, '0')}`;
      const periodDate = `${period}-01`;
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
        (item) => item.evidenceType === PayrollEvidenceType.CONTRACTOR_SUPPORT,
      );
      const evidenceByContractor = new Map(
        contractorEvidence.map((item) => [item.employeeId, item]),
      );
      const evaluation = evaluatePayrollPeriod({
        employeeCount: employees.length,
        contractorIds: contractors.map((worker) => worker.id),
        hasCompanyEvidence: Boolean(companyEvidence),
        supportedContractorIds: contractorEvidence
          .map((item) => item.employeeId)
          .filter((id): id is string => Boolean(id)),
      });

      return {
        period,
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
      };
    });

    return {
      year,
      current_period: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
      periods,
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
    const targetEmployeeId = await this.validateTarget(
      companyId,
      year,
      month,
      evidenceType,
      employeeId,
    );
    const extension = this.extensionFor(file.mimetype);
    const stored = await this.storage.save({
      tenantId: companyId,
      extension,
      content: file.buffer,
    });

    try {
      await this.evidenceRepository.manager.transaction(async (manager) => {
        const repository = manager.getRepository(PayrollEvidence);
        const employeeCriterion = targetEmployeeId ?? IsNull();
        const scope = {
          companyId,
          period: periodDate,
          evidenceType,
          employeeId: employeeCriterion,
        };
        const latest = await repository.findOne({
          where: scope,
          order: { version: 'DESC' },
        });

        await repository.update(
          { ...scope, isCurrent: true },
          { isCurrent: false },
        );
        await repository.save(
          repository.create({
            id: randomUUID(),
            companyId,
            period: periodDate,
            evidenceType,
            employeeId: targetEmployeeId,
            originalName: file.originalname.slice(0, 255),
            storageKey: stored.key,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            version: (latest?.version ?? 0) + 1,
            isCurrent: true,
            uploadedBy: userId,
          }),
        );
      });
    } catch (error) {
      await this.storage.remove(stored.key);
      throw error;
    }

    return this.getOverview(companyId, year);
  }

  async downloadEvidence(
    companyId: string,
    evidenceId: string,
  ): Promise<{ evidence: PayrollEvidence; content: Buffer }> {
    const evidence = await this.evidenceRepository.findOne({
      where: { id: evidenceId, companyId },
    });
    if (!evidence) {
      throw new NotFoundException([
        { field: 'evidence_id', message: 'La evidencia no fue encontrada.' },
      ]);
    }
    return { evidence, content: await this.storage.read(evidence.storageKey) };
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
    const contractor = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: { workCenter: true },
    });
    if (
      !contractor ||
      contractor.workCenter.companyId !== companyId ||
      contractor.workerType !== WorkerType.CONTRACTOR ||
      !this.wasActiveDuringPeriod(contractor, year, month)
    ) {
      throw new ValidationException([
        {
          field: 'employee_id',
          message: 'El contratista no pertenece a este periodo o empresa.',
        },
      ]);
    }
    return contractor.id;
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

  private toEvidenceView(evidence: PayrollEvidence): PayrollEvidenceView {
    return {
      id: evidence.id,
      evidence_type: evidence.evidenceType,
      employee_id: evidence.employeeId,
      original_name: evidence.originalName,
      mime_type: evidence.mimeType,
      size_bytes: evidence.sizeBytes,
      version: evidence.version,
      uploaded_at: evidence.createdAt,
    };
  }

  private extensionFor(mimeType: string): string {
    return (
      { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }[
        mimeType
      ] ?? 'bin'
    );
  }
}
