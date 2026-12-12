import type { DemographicProfile } from './services/demographic-profile.service';
import type { HealthDiagnosisComponentKey } from './services/health-diagnosis-closure';

export enum HealthDiagnosisStatus {
  DRAFT = 'draft',
  CLOSED = 'closed',
}

export interface HealthDiagnosisPriority {
  id: string;
  title: string;
  recommendation: string;
}

export interface HealthDiagnosisResponsibleSnapshot {
  id: string;
  name: string;
  licenseNumber: string;
}

export interface HealthDiagnosisSnapshot {
  year: number;
  revision: number;
  cutoffDate: string;
  profile: DemographicProfile;
  report: {
    providerName: string;
    professionalName: string;
    professionalLicense: string | null;
    issuedOn: string;
    periodStart: string;
    periodEnd: string;
    evaluatedCount: number;
    receiverName: string;
    completedComponents: HealthDiagnosisComponentKey[];
    conclusion: string;
    priorities: HealthDiagnosisPriority[];
    evidenceDocumentId: string;
    evidenceContentHash: string;
  };
  responsible: HealthDiagnosisResponsibleSnapshot;
  closedBy: string;
  closedAt: string;
}
