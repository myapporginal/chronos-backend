import { EvidenceTargetType } from '../types/evidence.types';

const GENERAL_COMPLIANCE_TYPES: readonly EvidenceTargetType[] = [
  EvidenceTargetType.STANDARD,
  EvidenceTargetType.RESPONSIBLE_SST,
  EvidenceTargetType.SOCIAL_SECURITY_PAYROLL,
  EvidenceTargetType.ANNUAL_PLAN_ACTIVITY,
  EvidenceTargetType.COPASST_PERIOD,
  EvidenceTargetType.COPASST_COMMITMENT,
  EvidenceTargetType.SST_POLICY_VERSION,
  EvidenceTargetType.SST_POLICY_DISSEMINATION,
  EvidenceTargetType.HEALTH_DIAGNOSIS_REPORT,
  EvidenceTargetType.OCCUPATIONAL_MEDICINE_ACTIVITY,
  EvidenceTargetType.MAINTENANCE_EXECUTION,
  EvidenceTargetType.PPE_DELIVERY,
  EvidenceTargetType.EMERGENCY_PLAN_VERSION,
  EvidenceTargetType.EMERGENCY_PLAN_DISSEMINATION,
  EvidenceTargetType.EMERGENCY_BRIGADE_VERSION,
];

export function allowedEvidenceTargetTypes(
  scopes: readonly string[] = [],
): EvidenceTargetType[] {
  const allowed = [...GENERAL_COMPLIANCE_TYPES];
  if (scopes.includes('view:risk-assessment:own-company')) {
    allowed.push(
      EvidenceTargetType.RISK_MATRIX_ARL,
      EvidenceTargetType.CONTROL_MEASURE,
    );
  }
  if (scopes.includes('view:events:own-company')) {
    allowed.push(
      EvidenceTargetType.WORK_EVENT_REPORT,
      EvidenceTargetType.INVESTIGATION_ACTION,
    );
  }
  if (scopes.includes('view:confidential-committees:own-company')) {
    allowed.push(EvidenceTargetType.COEXISTENCE_PERIOD);
  }
  return allowed;
}
