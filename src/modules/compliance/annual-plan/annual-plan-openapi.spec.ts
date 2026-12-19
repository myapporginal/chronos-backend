import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import {
  IncorporateSuggestionDto,
  UpsertAnnualPlanDto,
  UpsertPlanActivityDto,
  UpsertStandardImprovementDto,
} from './dtos/annual-plan.dto';
import { AnnualPlanOverviewApiResponseDto } from './dtos/annual-plan-response.dto';

describe('Annual plan OpenAPI schemas', () => {
  it('documents the hybrid plan without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};
    expect(() =>
      [
        UpsertAnnualPlanDto,
        UpsertPlanActivityDto,
        IncorporateSuggestionDto,
        UpsertStandardImprovementDto,
        AnnualPlanOverviewApiResponseDto,
      ].forEach((model) => factory.exploreModelSchema(model, schemas)),
    ).not.toThrow();
    expect(schemas['AnnualPlanOverviewDto']?.properties).toEqual(
      expect.objectContaining({
        plan: expect.any(Object),
        suggestions: expect.any(Object),
        acceptance: expect.any(Object),
      }),
    );
  });
});
