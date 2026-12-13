export enum MaintenanceAssetCategory {
  INSTALLATION = 'installation',
  EQUIPMENT = 'equipment',
  MACHINE = 'machine',
  TOOL = 'tool',
}

export enum MaintenanceAssetCriticality {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export enum MaintenanceAssetStatus {
  ACTIVE = 'active',
  OUT_OF_SERVICE = 'out_of_service',
  RETIRED = 'retired',
}

export enum MaintenanceTriggerMode {
  CALENDAR = 'calendar',
  METER = 'meter',
  WHICHEVER_FIRST = 'whichever_first',
}

export enum MaintenanceCalendarUnit {
  DAYS = 'days',
  WEEKS = 'weeks',
  MONTHS = 'months',
  YEARS = 'years',
}

export enum MaintenanceSourceType {
  MANUAL = 'manual',
  TECHNICAL_SHEET = 'technical_sheet',
  MANUFACTURER = 'manufacturer',
  LEGAL = 'legal',
  OTHER = 'other',
}

export enum MaintenancePlanState {
  CURRENT = 'current',
  DUE_SOON = 'due_soon',
  OVERDUE = 'overdue',
  INACTIVE = 'inactive',
}

export enum MaintenanceNextAction {
  REGISTER_ASSET = 'register_asset',
  PLAN_MAINTENANCE = 'plan_maintenance',
  RECORD_OVERDUE = 'record_overdue',
  FOLLOW_UP = 'follow_up',
  CURRENT = 'current',
}

export interface MaintenancePlanSchedule {
  triggerMode: MaintenanceTriggerMode;
  calendarIntervalValue: number | null;
  calendarIntervalUnit: MaintenanceCalendarUnit | null;
  meterInterval: number | null;
  meterUnit: string | null;
  nextDueOn: string | null;
  nextDueMeter: number | null;
}

export interface MaintenancePlanProjection extends MaintenancePlanSchedule {
  isActive: boolean;
  assetCurrentMeter: number | null;
}

export interface MaintenanceWorkflowInput {
  activeAssetCount: number;
  plans: MaintenancePlanProjection[];
  today: string;
}

export interface MaintenanceWorkflowResult {
  nextAction: MaintenanceNextAction;
  totalPlans: number;
  currentPlans: number;
  dueSoonPlans: number;
  overduePlans: number;
}
