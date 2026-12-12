import {
  EmployeeEducationLevel,
  ReportedSex,
} from '@modules/organization-structure/employees/employee-demographics';

const MINIMUM_GROUP_SIZE = 5;

export interface DemographicWorker {
  id: string;
  birthDate: string | null;
  reportedSex: ReportedSex | null;
  educationLevel: EmployeeEducationLevel | null;
  entryDate: string;
  exitDate: string | null;
  workerType: 'employee' | 'contractor';
  positionName: string | null;
  workCenterName: string;
}

export type SuppressionKind = 'none' | 'primary' | 'complementary';

export interface ProtectedBucket {
  key: string;
  label: string;
  count: number | null;
  percentage: number | null;
  suppression: SuppressionKind;
}

export interface DemographicDimension {
  key: string;
  label: string;
  coverage: {
    complete: boolean;
    percentage: number | null;
    missingCount: number | null;
    suppression: 'none' | 'primary';
  };
  buckets: ProtectedBucket[];
}

export interface DemographicProfile {
  cutoffDate: string;
  populationTotal: number;
  population: { employee: number; contractor: number };
  dimensions: DemographicDimension[];
}

interface BucketDefinition {
  key: string;
  label: string;
}

const SEX_BUCKETS: BucketDefinition[] = [
  { key: 'female', label: 'Femenino' },
  { key: 'male', label: 'Masculino' },
  { key: 'intersex', label: 'Intersexual' },
  { key: 'prefer-not-to-answer', label: 'Prefiere no responder' },
];

const EDUCATION_BUCKETS: BucketDefinition[] = [
  { key: 'none', label: 'Sin escolaridad' },
  { key: 'primary', label: 'Primaria' },
  { key: 'secondary', label: 'Secundaria' },
  { key: 'technical', label: 'Técnica' },
  { key: 'technological', label: 'Tecnológica' },
  { key: 'university', label: 'Universitaria' },
  { key: 'postgraduate', label: 'Posgrado' },
  {
    key: 'prefer-not-to-answer',
    label: 'Prefiere no responder',
  },
];

const AGE_BUCKETS: BucketDefinition[] = [
  { key: 'under-18', label: 'Menor de 18' },
  { key: '18-25', label: '18 a 25 años' },
  { key: '26-35', label: '26 a 35 años' },
  { key: '36-45', label: '36 a 45 años' },
  { key: '46-55', label: '46 a 55 años' },
  { key: '56-65', label: '56 a 65 años' },
  { key: '66-plus', label: '66 años o más' },
];

const TENURE_BUCKETS: BucketDefinition[] = [
  { key: 'less-than-1', label: 'Menos de 1 año' },
  { key: '1-3', label: '1 a 3 años' },
  { key: '4-5', label: '4 a 5 años' },
  { key: '6-10', label: '6 a 10 años' },
  { key: 'more-than-10', label: 'Más de 10 años' },
];

const AGE_RANGES = [
  { maximum: 17, key: 'under-18' },
  { maximum: 25, key: '18-25' },
  { maximum: 35, key: '26-35' },
  { maximum: 45, key: '36-45' },
  { maximum: 55, key: '46-55' },
  { maximum: 65, key: '56-65' },
  { maximum: Number.POSITIVE_INFINITY, key: '66-plus' },
] as const;

const TENURE_RANGES = [
  { maximum: 0, key: 'less-than-1' },
  { maximum: 3, key: '1-3' },
  { maximum: 5, key: '4-5' },
  { maximum: 10, key: '6-10' },
  { maximum: Number.POSITIVE_INFINITY, key: 'more-than-10' },
] as const;

export function buildDemographicProfile(
  workers: DemographicWorker[],
  cutoffDate: string,
): DemographicProfile {
  const active = workers.filter(
    (worker) =>
      worker.entryDate <= cutoffDate &&
      (!worker.exitDate || worker.exitDate >= cutoffDate),
  );
  const total = active.length;

  return {
    cutoffDate,
    populationTotal: total,
    population: {
      employee: active.filter((worker) => worker.workerType === 'employee')
        .length,
      contractor: active.filter((worker) => worker.workerType === 'contractor')
        .length,
    },
    dimensions: [
      dimension('age', 'Rango de edad', active, AGE_BUCKETS, (worker) =>
        worker.birthDate
          ? ageBucket(yearsBetween(worker.birthDate, cutoffDate))
          : null,
      ),
      dimension(
        'reported-sex',
        'Sexo reportado',
        active,
        SEX_BUCKETS,
        (worker) => protectedEnumKey(worker.reportedSex),
      ),
      dimension(
        'position',
        'Cargo',
        active,
        dynamicBuckets(active, 'positionName'),
        (worker) => (worker.positionName ? slug(worker.positionName) : null),
      ),
      dimension('tenure', 'Antigüedad', active, TENURE_BUCKETS, (worker) =>
        tenureBucket(yearsBetween(worker.entryDate, cutoffDate)),
      ),
      dimension(
        'education',
        'Escolaridad',
        active,
        EDUCATION_BUCKETS,
        (worker) => protectedEnumKey(worker.educationLevel),
      ),
      dimension(
        'work-center',
        'Centro de trabajo',
        active,
        dynamicBuckets(active, 'workCenterName'),
        (worker) => slug(worker.workCenterName),
      ),
      dimension(
        'worker-type',
        'Tipo de vinculación',
        active,
        [
          { key: 'employee', label: 'Empleado' },
          { key: 'contractor', label: 'Contratista' },
        ],
        (worker) => worker.workerType,
      ),
    ],
  };
}

function dimension(
  key: string,
  label: string,
  workers: DemographicWorker[],
  definitions: BucketDefinition[],
  select: (worker: DemographicWorker) => string | null,
): DemographicDimension {
  const selected = workers.map(select);
  const missingCount = selected.filter((value) => value === null).length;
  const counts = definitions.map((definition) => ({
    ...definition,
    count: selected.filter((value) => value === definition.key).length,
  }));

  return {
    key,
    label,
    coverage: protectCoverage(workers.length, missingCount),
    buckets: protectBuckets(counts, workers.length),
  };
}

function protectCoverage(
  total: number,
  missing: number,
): DemographicDimension['coverage'] {
  if (missing > 0 && missing < MINIMUM_GROUP_SIZE) {
    return {
      complete: false,
      percentage: null,
      missingCount: null,
      suppression: 'primary',
    };
  }
  return {
    complete: missing === 0,
    percentage:
      total === 0 ? 0 : Math.round(((total - missing) / total) * 1000) / 10,
    missingCount: missing,
    suppression: 'none',
  };
}

function protectBuckets(
  buckets: Array<BucketDefinition & { count: number }>,
  total: number,
): ProtectedBucket[] {
  const primary = new Set(
    buckets
      .filter((bucket) => bucket.count > 0 && bucket.count < MINIMUM_GROUP_SIZE)
      .map((bucket) => bucket.key),
  );
  const complementaryKey = complementarySuppressionKey(buckets, primary);

  return buckets
    .filter((bucket) => bucket.count > 0)
    .map((bucket) => protectBucket(bucket, total, primary, complementaryKey));
}

function complementarySuppressionKey(
  buckets: Array<BucketDefinition & { count: number }>,
  primary: Set<string>,
): string | null {
  if (primary.size === 0) return null;
  const candidates = buckets.filter(
    (bucket) => bucket.count >= MINIMUM_GROUP_SIZE,
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((smallest, candidate) =>
    candidate.count < smallest.count ? candidate : smallest,
  ).key;
}

function protectBucket(
  bucket: BucketDefinition & { count: number },
  total: number,
  primary: Set<string>,
  complementaryKey: string | null,
): ProtectedBucket {
  const suppression = suppressionFor(bucket.key, primary, complementaryKey);
  const visible = suppression === 'none';
  return {
    key: bucket.key,
    label: bucket.label,
    count: visible ? bucket.count : null,
    percentage: visible ? Math.round((bucket.count / total) * 1000) / 10 : null,
    suppression,
  };
}

function suppressionFor(
  key: string,
  primary: Set<string>,
  complementaryKey: string | null,
): SuppressionKind {
  if (primary.has(key)) return 'primary';
  if (key === complementaryKey) return 'complementary';
  return 'none';
}

function dynamicBuckets(
  workers: DemographicWorker[],
  property: 'positionName' | 'workCenterName',
): BucketDefinition[] {
  return [
    ...new Set(
      workers.map((worker) => worker[property]).filter(Boolean) as string[],
    ),
  ]
    .sort((left, right) => left.localeCompare(right, 'es'))
    .map((value) => ({ key: slug(value), label: value }));
}

function protectedEnumKey(value: string | null): string | null {
  if (value === null) return null;
  return value.replaceAll('_', '-');
}

function yearsBetween(start: string, end: string): number {
  const [startYear, startMonth, startDay] = start.split('-').map(Number);
  const [endYear, endMonth, endDay] = end.split('-').map(Number);
  let years = endYear - startYear;
  if (endMonth < startMonth || (endMonth === startMonth && endDay < startDay))
    years -= 1;
  return years;
}

function ageBucket(age: number): string {
  return bucketFor(age, AGE_RANGES);
}

function tenureBucket(years: number): string {
  return bucketFor(years, TENURE_RANGES);
}

function bucketFor(
  value: number,
  ranges: ReadonlyArray<{ maximum: number; key: string }>,
): string {
  return ranges.find((range) => value <= range.maximum)!.key;
}

function slug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
