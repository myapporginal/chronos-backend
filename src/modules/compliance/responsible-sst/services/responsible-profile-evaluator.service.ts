import {
  EducationLevel,
  EvidenceType,
  ResponsibleEvaluation,
  ResponsibleProfileSnapshot,
} from '../types/responsible-sst.types';

const REQUIRED_FIELDS: Array<keyof ResponsibleProfileSnapshot> = [
  'fullName',
  'documentType',
  'documentNumber',
  'educationLevel',
  'licenseNumber',
  'licenseExpiresAt',
  'course50HoursCompletedAt',
  'experienceMonths',
  'designationDate',
];

const API_FIELD_NAMES: Record<keyof ResponsibleProfileSnapshot, string> = {
  fullName: 'full_name',
  documentType: 'document_type',
  documentNumber: 'document_number',
  educationLevel: 'education_level',
  licenseNumber: 'license_number',
  licenseExpiresAt: 'license_expires_at',
  course50HoursCompletedAt: 'course_50_hours_completed_at',
  experienceMonths: 'experience_months',
  designationDate: 'designation_date',
};

const REQUIRED_EVIDENCE = Object.values(EvidenceType);
const LICENSE_WARNING_DAYS = 30;

export class ResponsibleProfileEvaluatorService {
  evaluate(
    profile: ResponsibleProfileSnapshot | null,
    evidenceTypes: EvidenceType[],
    applicableArticle: number,
    today = new Date(),
  ): ResponsibleEvaluation {
    const missingFields = profile
      ? REQUIRED_FIELDS.filter((field) => !this.hasValue(profile[field])).map(
          (field) => API_FIELD_NAMES[field],
        )
      : REQUIRED_FIELDS.map((field) => API_FIELD_NAMES[field]);
    const missingEvidenceTypes = REQUIRED_EVIDENCE.filter(
      (type) => !evidenceTypes.includes(type),
    );
    const alerts: ResponsibleEvaluation['alerts'] = [];
    const validationScope =
      applicableArticle === 3
        ? ('article_3' as const)
        : applicableArticle === 9
          ? ('article_9' as const)
          : ('article_16' as const);

    let canDesignCurrentScope = false;
    if (profile && missingFields.length === 0) {
      const expiresAt = this.asUtcDate(profile.licenseExpiresAt);
      const currentDate = Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate(),
      );
      const remainingDays = Math.ceil(
        (expiresAt.getTime() - currentDate) / 86_400_000,
      );
      const minimumExperience =
        applicableArticle === 3 &&
        profile.educationLevel === EducationLevel.TECHNICIAN
          ? 12
          : applicableArticle === 9 &&
              profile.educationLevel === EducationLevel.TECHNOLOGIST
            ? 24
            : 0;
      const educationAllowed =
        applicableArticle === 3 ||
        (applicableArticle === 9 &&
          profile.educationLevel !== EducationLevel.TECHNICIAN) ||
        (applicableArticle === 16 &&
          [EducationLevel.PROFESSIONAL, EducationLevel.POSTGRADUATE].includes(
            profile.educationLevel,
          ));
      const hasRequiredExperience =
        profile.experienceMonths >= minimumExperience;

      if (!educationAllowed) {
        alerts.push({
          code: 'EDUCATION_LEVEL_NOT_ALLOWED',
          level: 'critical',
          message:
            applicableArticle === 9
              ? 'El Artículo 9 exige formación tecnológica, profesional o de posgrado en SST.'
              : 'La formación registrada no corresponde al alcance aplicable.',
        });
      }

      if (!hasRequiredExperience) {
        alerts.push({
          code: 'INSUFFICIENT_EXPERIENCE',
          level: 'critical',
          message: `El perfil requiere al menos ${minimumExperience} meses de experiencia certificada para el Artículo ${applicableArticle}.`,
        });
      }

      if (remainingDays < 0) {
        alerts.push({
          code: 'LICENSE_EXPIRED',
          level: 'critical',
          message: 'La licencia SST está vencida.',
        });
      } else if (remainingDays <= LICENSE_WARNING_DAYS) {
        alerts.push({
          code: 'LICENSE_EXPIRING',
          level: 'warning',
          message: `La licencia SST vence en ${remainingDays} días.`,
        });
      }

      canDesignCurrentScope =
        educationAllowed && hasRequiredExperience && remainingDays >= 0;
    }

    const completedRequirements =
      REQUIRED_FIELDS.length +
      REQUIRED_EVIDENCE.length -
      missingFields.length -
      missingEvidenceTypes.length;
    const totalRequirements = REQUIRED_FIELDS.length + REQUIRED_EVIDENCE.length;
    const completionPercentage = Math.round(
      (completedRequirements / totalRequirements) * 100,
    );
    const hasCriticalAlert = alerts.some((alert) => alert.level === 'critical');
    const status =
      completionPercentage === 100 && !hasCriticalAlert
        ? ('ready_for_review' as const)
        : ('incomplete' as const);

    return {
      status,
      completionPercentage,
      missingFields,
      missingEvidenceTypes,
      alerts,
      canDesignCurrentScope,
      validationScope,
    };
  }

  private hasValue(value: unknown): boolean {
    return value !== null && value !== undefined && value !== '';
  }

  private asUtcDate(value: string): Date {
    return new Date(`${value}T00:00:00.000Z`);
  }
}
