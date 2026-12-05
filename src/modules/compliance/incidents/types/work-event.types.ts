export enum WorkEventType {
  INCIDENT = 'incident',
  WORK_ACCIDENT = 'work_accident',
  OCCUPATIONAL_DISEASE = 'occupational_disease',
}

export enum AccidentSeverity {
  NON_SERIOUS = 'non_serious',
  SERIOUS = 'serious',
  FATAL = 'fatal',
}

export enum ReportRecipient {
  ARL = 'arl',
  EPS = 'eps',
  TERRITORIAL_OFFICE = 'territorial_office',
}

export enum ReportEvidenceType {
  REPORT_FORM = 'report_form',
  SUBMISSION_RECEIPT = 'submission_receipt',
}

export enum HolidayPolicy {
  COLOMBIA_LAW_51_1983 = 'colombia_law_51_1983',
}

export interface FieldIssue {
  field: string;
  message: string;
}
