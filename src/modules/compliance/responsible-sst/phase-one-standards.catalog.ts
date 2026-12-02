export interface PhaseOneStandardDefinition {
  code: string;
  order: number;
  name: string;
  purpose: string;
  evidenceSummary: string;
}

export const PHASE_ONE_STANDARDS: PhaseOneStandardDefinition[] = [
  {
    code: 'ART3-01',
    order: 1,
    name: 'Asignación de la persona que diseña el SG-SST',
    purpose:
      'Registrar la designación y validar que el perfil tenga los soportes requeridos.',
    evidenceSummary:
      'Designación, licencia SST, curso de 50 horas y experiencia certificada.',
  },
  {
    code: 'ART3-02',
    order: 2,
    name: 'Afiliación al Sistema de Seguridad Social Integral',
    purpose: 'Controlar afiliaciones y aportes de las personas vinculadas.',
    evidenceSummary: 'Soportes de afiliación y planilla de pago del periodo.',
  },
  {
    code: 'ART3-03',
    order: 3,
    name: 'Capacitación en SST',
    purpose: 'Planificar y demostrar actividades de promoción y prevención.',
    evidenceSummary:
      'Planillas de asistencia firmadas y soportes de capacitación.',
  },
  {
    code: 'ART3-04',
    order: 4,
    name: 'Plan Anual de Trabajo',
    purpose:
      'Organizar objetivos, actividades, responsables, recursos y fechas.',
    evidenceSummary:
      'Plan anual aceptado por el empleador y evidencias de ejecución.',
  },
  {
    code: 'ART3-05',
    order: 5,
    name: 'Evaluaciones médicas ocupacionales',
    purpose:
      'Controlar conceptos de aptitud sin almacenar historias clínicas ni diagnósticos.',
    evidenceSummary:
      'Conceptos de aptitud, recomendaciones y restricciones laborales.',
  },
  {
    code: 'ART3-06',
    order: 6,
    name: 'Identificación de peligros y valoración de riesgos',
    purpose:
      'Mantener una matriz revisable con participación de los trabajadores.',
    evidenceSummary:
      'Matriz vigente y constancia o acta de acompañamiento de la ARL.',
  },
  {
    code: 'ART3-07',
    order: 7,
    name: 'Medidas de prevención y control',
    purpose:
      'Dar seguimiento a las medidas definidas desde los riesgos prioritarios.',
    evidenceSummary: 'Soportes de ejecución de las medidas de control.',
  },
];
