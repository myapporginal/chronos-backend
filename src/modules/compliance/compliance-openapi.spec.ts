import 'reflect-metadata';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  PhaseOneStandardsApiResponseDto,
  ResponsibleOverviewApiResponseDto,
} from './responsible-sst/dtos/responsible-response.dto';
import {
  ActivationLinkApiResponseDto,
  ActivationPreviewApiResponseDto,
  DesignationLetterApiResponseDto,
  DesignationStateApiResponseDto,
  EmptyApiResponseDto,
  LegalRepresentativeSavedApiResponseDto,
} from './legal-representative/dtos/legal-representative-response.dto';
import { ArticleNineStandardsApiResponseDto } from './standards/dtos/standard-response.dto';
import { ComplianceCycleApiResponseDto } from './cycles/dtos/compliance-cycle-response.dto';

describe('Compliance OpenAPI response schemas', () => {
  it('generates schemas for every compliance response envelope', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};
    const responseDtos = [
      ResponsibleOverviewApiResponseDto,
      PhaseOneStandardsApiResponseDto,
      ActivationLinkApiResponseDto,
      LegalRepresentativeSavedApiResponseDto,
      ActivationPreviewApiResponseDto,
      DesignationLetterApiResponseDto,
      DesignationStateApiResponseDto,
      EmptyApiResponseDto,
      ArticleNineStandardsApiResponseDto,
      ComplianceCycleApiResponseDto,
    ];

    expect(() => {
      responseDtos.forEach((responseDto) =>
        factory.exploreModelSchema(responseDto, schemas),
      );
    }).not.toThrow();
  });
});
