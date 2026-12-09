export enum ManagementReviewStatus {
  DRAFT = 'draft',
  CLOSED_PENDING_COMMUNICATION = 'closed_pending_communication',
  COMPLETED = 'completed',
}

export enum ManagementReviewTopicStatus {
  REVIEWED = 'reviewed',
  INFORMATION_GAP = 'information_gap',
  NOT_RELEVANT = 'not_relevant_with_justification',
}

export enum ManagementReviewDecisionType {
  PREVENTIVE = 'preventive',
  CORRECTIVE = 'corrective',
  IMPROVEMENT = 'improvement',
  STRATEGIC = 'strategic',
}

export interface ManagementReviewTopicDefinition {
  key: string;
  order: number;
  group: string;
  title: string;
  prompt: string;
  suggestedSources: string[];
}

export const MANAGEMENT_REVIEW_TOPICS: readonly ManagementReviewTopicDefinition[] =
  [
    topic(
      1,
      'strategies',
      'Estrategias y resultados',
      'Revisar si las estrategias alcanzaron los objetivos, metas y resultados esperados.',
      ['Objetivos del SG-SST', 'Indicadores'],
    ),
    topic(
      2,
      'annual_plan',
      'Plan anual y cronograma',
      'Revisar el cumplimiento del Plan Anual de Trabajo y su cronograma.',
      ['Plan Anual'],
    ),
    topic(
      3,
      'resources',
      'Suficiencia de recursos',
      'Analizar si los recursos asignados fueron suficientes para los resultados esperados.',
      ['Asignación de recursos'],
    ),
    topic(
      4,
      'system_capacity',
      'Capacidad del sistema',
      'Revisar si el SG-SST satisface las necesidades globales de la empresa.',
      ['Ciclo de cumplimiento', 'Estructura organizacional'],
    ),
    topic(
      5,
      'changes',
      'Cambios en el sistema',
      'Analizar cambios requeridos en el SG-SST, incluida la política y sus objetivos.',
      ['Política SST', 'Gestión del cambio'],
    ),
    topic(
      6,
      'previous_follow_up',
      'Seguimiento de revisiones anteriores',
      'Evaluar la eficacia de las medidas definidas en revisiones anteriores.',
      ['Revisión anterior', 'Plan Anual'],
    ),
    topic(
      7,
      'indicators_audits',
      'Indicadores y auditorías',
      'Analizar resultados de indicadores y auditorías anteriores del SG-SST.',
      ['Indicadores', 'Auditorías'],
    ),
    topic(
      8,
      'strategic_priorities',
      'Prioridades estratégicas',
      'Aportar prioridades y objetivos estratégicos para la planificación y mejora continua.',
      ['Dirección estratégica'],
    ),
    topic(
      9,
      'controls_effectiveness',
      'Eficacia de controles',
      'Determinar si las medidas de prevención y control se aplican y son eficaces.',
      ['Matriz de peligros', 'Medidas de control'],
    ),
    topic(
      10,
      'worker_information',
      'Información a trabajadores',
      'Revisar el intercambio de información con los trabajadores sobre resultados y desempeño.',
      ['Comunicaciones', 'Capacitaciones'],
    ),
    topic(
      11,
      'risk_decisions',
      'Decisiones sobre peligros y riesgos',
      'Adoptar decisiones que mejoren la identificación de peligros y el control de riesgos.',
      ['Matriz de peligros', 'Medidas de control'],
    ),
    topic(
      12,
      'worker_participation',
      'Participación de trabajadores',
      'Determinar si el SG-SST promueve la participación de los trabajadores.',
      ['COPASST o Vigía', 'Capacitaciones'],
    ),
    topic(
      13,
      'legal_compliance',
      'Cumplimiento normativo',
      'Revisar la normativa aplicable y los estándares mínimos que correspondan.',
      ['Ciclo de cumplimiento', 'Matriz legal'],
    ),
    topic(
      14,
      'continuous_improvement',
      'Mejora continua',
      'Establecer acciones para la mejora continua en seguridad y salud en el trabajo.',
      ['Hallazgos', 'Planes de mejora'],
    ),
    topic(
      15,
      'specific_plans',
      'Planes, metas y objetivos',
      'Establecer el cumplimiento de planes específicos, metas y objetivos propuestos.',
      ['Plan Anual', 'Indicadores'],
    ),
    topic(
      16,
      'workplace_inspections',
      'Inspecciones de instalaciones',
      'Revisar la inspección sistemática de puestos, máquinas, equipos e instalaciones.',
      ['Inspecciones', 'Mantenimiento'],
    ),
    topic(
      17,
      'work_environment',
      'Ambientes de trabajo',
      'Vigilar las condiciones presentes en los ambientes de trabajo.',
      ['Mediciones ambientales', 'Matriz de peligros'],
    ),
    topic(
      18,
      'worker_health',
      'Condiciones de salud',
      'Vigilar las condiciones de salud mediante información agregada y no clínica.',
      ['Diagnóstico de salud agregado', 'Evaluaciones médicas'],
    ),
    topic(
      19,
      'hazard_identification',
      'Identificación de peligros',
      'Verificar la actualización de la identificación, evaluación y valoración de riesgos.',
      ['Matriz de peligros'],
    ),
    topic(
      20,
      'events_investigation',
      'Eventos e investigaciones',
      'Revisar la notificación e investigación de incidentes, accidentes y enfermedades laborales.',
      ['Incidentes e investigaciones'],
    ),
    topic(
      21,
      'sst_absenteeism',
      'Ausentismo asociado a SST',
      'Identificar tendencias agregadas de ausentismo relacionado con seguridad y salud.',
      ['Ausentismo agregado'],
    ),
    topic(
      22,
      'property_losses',
      'Pérdidas y daños',
      'Identificar pérdidas o daños a propiedad, máquinas y equipos relacionados con SST.',
      ['Reportes de daños', 'Mantenimiento'],
    ),
    topic(
      23,
      'management_gaps',
      'Deficiencias de gestión',
      'Identificar deficiencias en la gestión de seguridad y salud en el trabajo.',
      ['Hallazgos', 'Auditorías'],
    ),
    topic(
      24,
      'rehabilitation',
      'Programas de rehabilitación',
      'Identificar la efectividad de los programas de rehabilitación sin exponer datos clínicos.',
      ['Resultados agregados de rehabilitación'],
    ),
  ];

export interface ManagementReviewSnapshot {
  reviewId: string;
  companyId: string;
  year: number;
  version: number;
  reviewDate: string;
  capturedAt: string;
  participants: Array<{ name: string; role: string }>;
  authority: {
    userId: string;
    name: string;
    role: string;
    type: 'legal_representative' | 'delegated';
    designationEvidenceDocumentId: string | null;
  };
  topics: Array<{
    topicKey: string;
    status: ManagementReviewTopicStatus;
    conclusion: string;
    sourceReferences: string[];
  }>;
  decisions: Array<{
    id: string;
    type: ManagementReviewDecisionType;
    title: string;
    description: string;
    responsibleName: string;
    targetDate: string;
    resources: string;
  }>;
  sourceSnapshot: Record<string, unknown>;
}

export const MANAGEMENT_REVIEW_DECLARATION_VERSION = 'management-review-v1';
export const MANAGEMENT_REVIEW_DECLARATION_TEXT =
  'Confirmo que la alta dirección revisó los resultados del SG-SST consignados en esta versión y acepto que su contenido quede protegido mediante la fotografía y el hash mostrados.';

interface ReviewEvaluationInput {
  status: ManagementReviewStatus;
  topicCount: number;
  decisionCount: number;
  projectedDecisionCount: number;
  communications: Array<{
    coversCommittee: boolean;
    coversSstResponsible: boolean;
  }>;
}

export function evaluateManagementReview(input: ReviewEvaluationInput) {
  const committeeCommunicated = input.communications.some(
    (item) => item.coversCommittee,
  );
  const sstResponsibleCommunicated = input.communications.some(
    (item) => item.coversSstResponsible,
  );
  const communicationComplete =
    committeeCommunicated && sstResponsibleCommunicated;

  if (
    input.status === ManagementReviewStatus.COMPLETED &&
    communicationComplete
  ) {
    return {
      preparation: 'completed',
      nextAction: 'review_history',
      committeeCommunicated,
      sstResponsibleCommunicated,
    } as const;
  }
  if (input.status === ManagementReviewStatus.CLOSED_PENDING_COMMUNICATION) {
    return {
      preparation: 'closed_pending_communication',
      nextAction: 'communicate_results',
      committeeCommunicated,
      sstResponsibleCommunicated,
    } as const;
  }
  if (input.topicCount === 0) {
    return {
      preparation: 'not_started',
      nextAction: 'start_review',
      committeeCommunicated,
      sstResponsibleCommunicated,
    } as const;
  }
  if (input.topicCount < MANAGEMENT_REVIEW_TOPICS.length) {
    return {
      preparation: 'in_progress',
      nextAction: 'continue_review',
      committeeCommunicated,
      sstResponsibleCommunicated,
    } as const;
  }
  return {
    preparation: 'ready_to_close',
    nextAction: 'close_review',
    committeeCommunicated,
    sstResponsibleCommunicated,
  } as const;
}

export function validateManagementReviewForClosure(
  topics: ReadonlyArray<{
    topicKey: string;
    status: ManagementReviewTopicStatus;
    conclusion: string;
  }>,
  decisions: ReadonlyArray<{
    title?: string;
    responsibleName?: string;
    targetDate?: string;
  }>,
): string[] {
  const topicKeys = new Set(topics.map((item) => item.topicKey));
  if (
    topicKeys.size !== MANAGEMENT_REVIEW_TOPICS.length ||
    MANAGEMENT_REVIEW_TOPICS.some((topic) => !topicKeys.has(topic.key))
  ) {
    return ['Completa los 24 temas antes de cerrar la revisión.'];
  }
  if (topics.some((topic) => topic.conclusion.trim().length < 10)) {
    return ['Cada tema debe conservar una conclusión comprensible.'];
  }
  if (
    decisions.some(
      (decision) =>
        !decision.title?.trim() ||
        !decision.responsibleName?.trim() ||
        !decision.targetDate,
    )
  ) {
    return ['Completa responsable y plazo de todas las decisiones.'];
  }
  return [];
}

function topic(
  order: number,
  key: string,
  title: string,
  prompt: string,
  suggestedSources: string[],
): ManagementReviewTopicDefinition {
  return {
    order,
    key,
    group:
      order <= 6
        ? 'Dirección y estrategia'
        : order <= 10
          ? 'Desempeño y resultados'
          : order <= 14
            ? 'Participación y mejora'
            : order <= 19
              ? 'Ejecución y condiciones de trabajo'
              : 'Eventos, pérdidas y salud',
    title,
    prompt,
    suggestedSources,
  };
}
