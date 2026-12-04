import { ApiProperty } from '@nestjs/swagger';
import type { ArticleNineStandardGroup } from '../article-nine-standards.catalog';

export class ArticleNineStandardDto {
  @ApiProperty({ example: 'ART9-01' })
  code!: string;

  @ApiProperty({ minimum: 1, maximum: 21, example: 1 })
  number!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  criterion!: string;

  @ApiProperty()
  verification!: string;

  @ApiProperty({ enum: ['organization', 'health', 'risk', 'emergency'] })
  group!: ArticleNineStandardGroup;

  @ApiProperty({ example: 'responsible-sst' })
  module_key!: string;

  @ApiProperty({ type: [Number], example: [1] })
  article_3_standard_numbers!: number[];
}

export class ArticleNineStandardsApiResponseDto {
  @ApiProperty({ example: 200 })
  status!: number;

  @ApiProperty()
  detail!: string;

  @ApiProperty({ type: [ArticleNineStandardDto] })
  data!: ArticleNineStandardDto[];

  @ApiProperty({ type: Object, nullable: true, example: null })
  metadata!: null;

  @ApiProperty({ type: Object, nullable: true, example: null })
  errors!: null;
}
