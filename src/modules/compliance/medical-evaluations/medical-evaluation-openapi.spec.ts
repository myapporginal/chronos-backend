import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import {
  MedicalEvaluationHistoryApiResponseDto,
  MedicalEvaluationOverviewApiResponseDto,
} from './dtos/medical-evaluation-response.dto';
import { UpsertMedicalEvaluationDto } from './dtos/upsert-medical-evaluation.dto';

describe('Medical evaluation OpenAPI schemas', () => {
  it('documents restricted and individual views without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};
    expect(() =>
      [
        UpsertMedicalEvaluationDto,
        MedicalEvaluationOverviewApiResponseDto,
        MedicalEvaluationHistoryApiResponseDto,
      ].forEach((model) => factory.exploreModelSchema(model, schemas)),
    ).not.toThrow();
    expect(schemas['MedicalEvaluationOverviewDto']?.properties).toEqual(
      expect.objectContaining({
        access_level: expect.any(Object),
        summary: expect.any(Object),
        workers: expect.any(Object),
        evaluations: expect.any(Object),
        privacy_notice: expect.any(Object),
      }),
    );
  });
});
