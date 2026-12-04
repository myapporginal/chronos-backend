export type ArticleNineStandardGroup =
  | 'organization'
  | 'health'
  | 'risk'
  | 'emergency';

export interface ArticleNineStandardDefinition {
  code: `ART9-${string}`;
  number: number;
  name: string;
  criterion: string;
  verification: string;
  group: ArticleNineStandardGroup;
  moduleKey: string;
  article3StandardNumbers: readonly number[];
}

export const ARTICLE_NINE_STANDARDS = [
  {
    code: 'ART9-01',
    number: 1,
    name: 'Asignación de una persona que diseñe el Sistema de Gestión de SST',
    criterion:
      'Asignar una persona con el perfil exigido para diseñar el Sistema de Gestión de Seguridad y Salud en el Trabajo.',
    verification:
      'Solicitar el documento de asignación y constatar la hoja de vida con los soportes de la persona asignada.',
    group: 'organization',
    moduleKey: 'responsible-sst',
    article3StandardNumbers: [1],
  },
  {
    code: 'ART9-02',
    number: 2,
    name: 'Asignación de recursos para el Sistema de Gestión de SST',
    criterion:
      'Asignar recursos económicos para desarrollar acciones de promoción de la salud y prevención de riesgos laborales.',
    verification:
      'Solicitar el documento que soporte la asignación de recursos.',
    group: 'organization',
    moduleKey: 'resources',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-03',
    number: 3,
    name: 'Afiliación al Sistema de Seguridad Social Integral',
    criterion:
      'Mantener la afiliación a salud, pensión y riesgos laborales y realizar el pago de pensión de trabajadores de alto riesgo cuando corresponda.',
    verification:
      'Solicitar los soportes de afiliación y de los pagos correspondientes.',
    group: 'organization',
    moduleKey: 'social-security',
    article3StandardNumbers: [2],
  },
  {
    code: 'ART9-04',
    number: 4,
    name: 'Conformación y funcionamiento del COPASST',
    criterion:
      'Conformar, capacitar y verificar el cumplimiento de las responsabilidades del COPASST.',
    verification:
      'Solicitar actas de conformación, actas de reuniones e informes del comité.',
    group: 'organization',
    moduleKey: 'copasst',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-05',
    number: 5,
    name: 'Conformación y funcionamiento del Comité de Convivencia Laboral',
    criterion:
      'Conformar, capacitar y verificar el cumplimiento de las responsabilidades del Comité de Convivencia Laboral.',
    verification: 'Solicitar actas de reuniones e informes del comité.',
    group: 'organization',
    moduleKey: 'workplace-coexistence',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-06',
    number: 6,
    name: 'Programa de capacitación',
    criterion:
      'Elaborar y ejecutar el programa de capacitación en promoción y prevención para todos los niveles de la organización, incluidos los riesgos prioritarios y sus controles.',
    verification:
      'Solicitar el programa y los soportes de ejecución y participación.',
    group: 'organization',
    moduleKey: 'trainings',
    article3StandardNumbers: [3],
  },
  {
    code: 'ART9-07',
    number: 7,
    name: 'Política de Seguridad y Salud en el Trabajo',
    criterion:
      'Elaborar una política de SST escrita, firmada, fechada y comunicada al COPASST y a todos los trabajadores.',
    verification:
      'Solicitar la política escrita y los soportes de su divulgación.',
    group: 'organization',
    moduleKey: 'sst-policy',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-08',
    number: 8,
    name: 'Plan Anual de Trabajo',
    criterion:
      'Elaborar el plan anual firmado por el empleador o contratante, con objetivos, metas, responsabilidades, recursos y cronograma.',
    verification:
      'Solicitar el documento que contiene el plan anual de trabajo.',
    group: 'organization',
    moduleKey: 'annual-plan',
    article3StandardNumbers: [4],
  },
  {
    code: 'ART9-09',
    number: 9,
    name: 'Archivo y retención documental del Sistema de Gestión de SST',
    criterion:
      'Mantener el archivo de los documentos del SG-SST durante el término establecido en la normativa vigente.',
    verification: 'Revisar el archivo con los documentos soporte exigidos.',
    group: 'organization',
    moduleKey: 'documentary-archive',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-10',
    number: 10,
    name: 'Descripción sociodemográfica y diagnóstico de condiciones de salud',
    criterion:
      'Identificar las características de la población trabajadora y recopilar, analizar e interpretar información agregada sobre sus condiciones de salud.',
    verification:
      'Solicitar el documento con el perfil sociodemográfico y el diagnóstico de condiciones de salud.',
    group: 'health',
    moduleKey: 'health-diagnosis',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-11',
    number: 11,
    name: 'Actividades de medicina del trabajo y de prevención y promoción de la salud',
    criterion:
      'Desarrollar actividades de acuerdo con las prioridades del diagnóstico de salud y los peligros o riesgos prioritarios.',
    verification:
      'Solicitar evidencias de la definición y ejecución de las actividades priorizadas.',
    group: 'health',
    moduleKey: 'occupational-medicine',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-12',
    number: 12,
    name: 'Evaluaciones médicas ocupacionales',
    criterion:
      'Realizar evaluaciones médicas ocupacionales de acuerdo con la normativa y los riesgos de cada trabajador.',
    verification:
      'Solicitar los conceptos emitidos por el médico evaluador con recomendaciones y restricciones laborales.',
    group: 'health',
    moduleKey: 'medical-evaluations',
    article3StandardNumbers: [5],
  },
  {
    code: 'ART9-13',
    number: 13,
    name: 'Restricciones y recomendaciones médicas laborales',
    criterion:
      'Cumplir las recomendaciones y restricciones emitidas y entregar los documentos que correspondan en procesos de calificación.',
    verification:
      'Solicitar las recomendaciones y los soportes de las actuaciones realizadas por la empresa.',
    group: 'health',
    moduleKey: 'medical-restrictions',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-14',
    number: 14,
    name: 'Reporte de accidentes de trabajo y enfermedades laborales',
    criterion:
      'Reportar los eventos a la ARL y EPS y, cuando corresponda, a la Dirección Territorial dentro de los dos días hábiles siguientes.',
    verification:
      'Revisar los reportes y constatar que fueron realizados dentro del plazo aplicable.',
    group: 'risk',
    moduleKey: 'incidents',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-15',
    number: 15,
    name: 'Investigación de incidentes, accidentes de trabajo y enfermedades laborales',
    criterion:
      'Investigar los eventos con participación del COPASST y definir acciones para prevenir su recurrencia.',
    verification:
      'Verificar mediante muestreo las investigaciones y la participación del COPASST.',
    group: 'risk',
    moduleKey: 'incidents',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-16',
    number: 16,
    name: 'Identificación de peligros y evaluación y valoración de riesgos',
    criterion:
      'Identificar peligros, evaluar y valorar los riesgos y establecer controles que prevengan efectos adversos en la salud.',
    verification:
      'Solicitar la matriz de riesgos y las evidencias de las medidas de control implementadas.',
    group: 'risk',
    moduleKey: 'risk-matrix',
    article3StandardNumbers: [6, 7],
  },
  {
    code: 'ART9-17',
    number: 17,
    name: 'Mantenimiento periódico de instalaciones, equipos, máquinas y herramientas',
    criterion:
      'Realizar mantenimientos periódicos de acuerdo con los manuales o fichas técnicas correspondientes.',
    verification: 'Solicitar los reportes de los mantenimientos realizados.',
    group: 'risk',
    moduleKey: 'maintenance',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-18',
    number: 18,
    name: 'Entrega de elementos de protección personal y capacitación en su uso',
    criterion:
      'Entregar los EPP según el oficio u ocupación y capacitar a los trabajadores sobre su uso adecuado.',
    verification:
      'Solicitar evidencias de entrega de EPP y de las capacitaciones realizadas.',
    group: 'risk',
    moduleKey: 'ppe',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-19',
    number: 19,
    name: 'Plan de prevención, preparación y respuesta ante emergencias',
    criterion:
      'Elaborar el plan de prevención, preparación y respuesta ante emergencias.',
    verification:
      'Solicitar el plan vigente y constatar evidencias de su divulgación.',
    group: 'emergency',
    moduleKey: 'emergency-plan',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-20',
    number: 20,
    name: 'Brigada de prevención, preparación y respuesta ante emergencias',
    criterion:
      'Conformar, capacitar y dotar la brigada de prevención, preparación y respuesta ante emergencias.',
    verification:
      'Solicitar el documento de conformación y verificar los soportes de capacitación y dotación.',
    group: 'emergency',
    moduleKey: 'emergency-brigade',
    article3StandardNumbers: [],
  },
  {
    code: 'ART9-21',
    number: 21,
    name: 'Revisión por la alta dirección',
    criterion:
      'Revisar por la alta dirección, como mínimo una vez al año, los resultados del Sistema de Gestión de SST.',
    verification:
      'Solicitar los soportes de la revisión realizada por la alta dirección.',
    group: 'emergency',
    moduleKey: 'management-review',
    article3StandardNumbers: [],
  },
] as const satisfies readonly ArticleNineStandardDefinition[];
