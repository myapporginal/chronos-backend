import { ApiProperty } from '@nestjs/swagger';

export enum ApplicabilityTier {
  PHASE_ONE = 'phase_1',
  PHASE_TWO = 'phase_2',
  PHASE_THREE = 'phase_3',
}

export enum PhaseOneCoverageStatus {
  FULL = 'full_phase_one_scope',
  PARTIAL = 'partial_phase_one_scope',
}

export class ApplicabilityDto {
  @ApiProperty({ enum: ApplicabilityTier, example: ApplicabilityTier.PHASE_TWO })
  tier!: ApplicabilityTier;

  @ApiProperty({
    example: 9,
    description: 'Artículo aplicable de la Resolución 0312 de 2019.',
  })
  article!: number;

  @ApiProperty({ example: 21 })
  applicable_standard_count!: number;

  @ApiProperty({
    example: 7,
    description: 'Cantidad de estándares incluidos en el núcleo de la Fase 1.',
  })
  phase_one_standard_count!: number;

  @ApiProperty({
    example: 14,
    description:
      'Estándares aplicables que no pertenecen al alcance de la Fase 1.',
  })
  additional_standard_count!: number;

  @ApiProperty({ enum: PhaseOneCoverageStatus })
  coverage_status!: PhaseOneCoverageStatus;

  @ApiProperty({
    example:
      'A tu empresa le aplican 21 estándares. La Fase 1 cubre los 7 estándares base y faltan 14 módulos adicionales.',
  })
  summary!: string;
}
