export type ImportStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'completed_with_errors'
  | 'failed';
export type RowOutcome =
  | 'pending'
  | 'created'
  | 'duplicate'
  | 'invalid'
  | 'limit'
  | 'technical_error';
export interface ImportRow {
  import_id: string;
  row_number: number;
  original: Record<string, string>;
  document_key: string | null;
  outcome: RowOutcome;
  reason: string | null;
  employee_id: string | null;
  is_active: boolean | null;
  work_center_id: string | null;
  work_center_action: 'created' | 'reused' | null;
  position_id: string | null;
  position_action: 'created' | 'reused' | null;
}
export interface ImportJob {
  id: string;
  company_id: string;
  initiated_by: string;
  initiated_by_name: string;
  file_name: string;
  status: ImportStatus;
  total_rows: number;
  standard_count: number;
  active_limit: number | null;
  created_at: Date;
  started_at: Date | null;
  finished_at: Date | null;
  expires_at: Date;
  notification_read_at: Date | null;
  failure_reason: string | null;
  execution_attempts: number;
}
export interface ImportSummary {
  processed_rows: number;
  created_employees: number;
  active_created: number;
  inactive_created: number;
  duplicates: number;
  invalid: number;
  rejected_by_limit: number;
  work_centers_created: number;
  existing_work_centers_used: number;
  positions_created: number;
  existing_positions_used: number;
  technical_errors: number;
}
export interface ImportDetail extends ImportJob {
  summary: ImportSummary;
  progress: number;
}
