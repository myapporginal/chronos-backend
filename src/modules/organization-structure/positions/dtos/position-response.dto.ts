import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class PositionWorkCenterReferenceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Sede principal' })
  name!: string;
}

export class PositionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  work_center_id!: string;

  @ApiProperty({ example: 'Operario de producción' })
  name!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  description!: string | null;

  @ApiPropertyOptional({ nullable: true, type: Number, minimum: 1, maximum: 5 })
  risk_level!: number | null;

  @ApiProperty()
  is_active!: boolean;

  @ApiProperty({ type: PositionWorkCenterReferenceDto })
  work_center!: PositionWorkCenterReferenceDto;
}

class PositionResponseEnvelopeDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: object | null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}

export class PositionListApiResponseDto extends PositionResponseEnvelopeDto {
  @ApiProperty({ type: [PositionResponseDto] })
  data!: PositionResponseDto[];
}

export class PositionSavedApiResponseDto extends PositionResponseEnvelopeDto {
  @ApiProperty({ type: PositionResponseDto })
  data!: PositionResponseDto;
}
