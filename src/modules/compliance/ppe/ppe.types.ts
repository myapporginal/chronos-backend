export enum PpeCategory {
  HEAD = 'head',
  EYE_FACE = 'eye_face',
  HEARING = 'hearing',
  RESPIRATORY = 'respiratory',
  HANDS_ARMS = 'hands_arms',
  BODY = 'body',
  FEET_LEGS = 'feet_legs',
  FALL_PROTECTION = 'fall_protection',
  OTHER = 'other',
}

export enum PpeDeliveryItemStatus {
  ACTIVE = 'active',
  REPLACED = 'replaced',
  DAMAGED = 'damaged',
  LOST = 'lost',
  RETIRED = 'retired',
}

export enum PpeReplacementReason {
  MANUFACTURER = 'manufacturer',
  INSPECTION = 'inspection',
  DAMAGE = 'damage',
  LOSS = 'loss',
  CONDITION_CHANGE = 'condition_change',
}

export enum PpeNextAction {
  REGISTER_ITEM = 'register_item',
  DEFINE_MATRIX = 'define_matrix',
  MANAGE_REPLACEMENT = 'manage_replacement',
  DELIVER_PPE = 'deliver_ppe',
  CURRENT = 'current',
}

export interface PpeReplacementRule {
  manufacturerIntervalDays: number | null;
  inspectionIntervalDays: number | null;
  replaceOnDamage: boolean;
  replaceOnLoss: boolean;
  replaceOnConditionChange: boolean;
}

export interface PpeWorkflowInput {
  activeItemCount: number;
  activeMatrixEntryCount: number;
  overdueReplacementCount: number;
  uncoveredWorkerCount: number;
}
