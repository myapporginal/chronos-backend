export enum EvidenceSensitivity {
  INTERNAL = 'internal',
  RESTRICTED = 'restricted',
  MEDICAL = 'medical',
}

export enum EvidenceTargetType {
  RESPONSIBLE_SST = 'responsible_sst',
  SOCIAL_SECURITY_PAYROLL = 'social_security_payroll',
  ANNUAL_PLAN_ACTIVITY = 'annual_plan_activity',
  MEDICAL_EVALUATION = 'medical_evaluation',
  MEDICAL_RESTRICTION = 'medical_restriction',
  RISK_MATRIX_ARL = 'risk_matrix_arl',
  CONTROL_MEASURE = 'control_measure',
  STANDARD = 'standard',
  WORK_EVENT_REPORT = 'work_event_report',
  INVESTIGATION_ACTION = 'investigation_action',
  COPASST_PERIOD = 'copasst_period',
  COPASST_COMMITMENT = 'copasst_commitment',
  COEXISTENCE_PERIOD = 'coexistence_period',
  SST_POLICY_VERSION = 'sst_policy_version',
  SST_POLICY_DISSEMINATION = 'sst_policy_dissemination',
  HEALTH_DIAGNOSIS_REPORT = 'health_diagnosis_report',
  OCCUPATIONAL_MEDICINE_ACTIVITY = 'occupational_medicine_activity',
  MAINTENANCE_EXECUTION = 'maintenance_execution',
  PPE_DELIVERY = 'ppe_delivery',
  EMERGENCY_PLAN_VERSION = 'emergency_plan_version',
  EMERGENCY_PLAN_DISSEMINATION = 'emergency_plan_dissemination',
  EMERGENCY_BRIGADE_VERSION = 'emergency_brigade_version',
}

export interface EvidenceFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface EvidenceTarget {
  type: EvidenceTargetType;
  id: string;
  contextKey?: string;
}

export interface EvidenceVersionView {
  id: string;
  documentId: string;
  companyId: string;
  classification: string;
  sensitivity: EvidenceSensitivity;
  validityYear: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  contentHash: string;
  version: number;
  isCurrent: boolean;
  uploadedBy: string;
  uploadedAt: Date;
  metadata: Record<string, unknown>;
  targetType: EvidenceTargetType;
  targetId: string;
  contextKey: string | null;
  standardCodes: string[];
  uploadedByName?: string;
  validFrom: string | null;
  validUntil: string | null;
  reviewDueOn: string | null;
  validitySource: string | null;
  warningDays: number;
  vigency: {
    state: string;
    kind: string | null;
    dueOn: string | null;
    daysRemaining: number | null;
  };
}
