import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import { CreateOrUpdateRiskAssessmentDto } from './dtos/create-or-update.dto';
import {
  RiskAssessmentCatalogApiResponseDto,
  RiskAssessmentListApiResponseDto,
  RiskAssessmentSavedApiResponseDto,
} from './dtos/risk-assessment-response.dto';
import {
  ApproveRiskMatrixDto,
  RiskMatrixWorkflowApiResponseDto,
} from './dtos/risk-matrix-workflow.dto';

describe('risk assessment OpenAPI schemas', () => {
  it('documents the unified matrix contract without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(CreateOrUpdateRiskAssessmentDto, schemas);
      factory.exploreModelSchema(RiskAssessmentListApiResponseDto, schemas);
      factory.exploreModelSchema(RiskAssessmentSavedApiResponseDto, schemas);
      factory.exploreModelSchema(RiskAssessmentCatalogApiResponseDto, schemas);
      factory.exploreModelSchema(ApproveRiskMatrixDto, schemas);
      factory.exploreModelSchema(RiskMatrixWorkflowApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['RiskAssessmentResponseDto']?.properties).toEqual(
      expect.objectContaining({
        intervention_level: expect.any(Object),
        acceptability: expect.any(Object),
        review_overdue: expect.any(Object),
      }),
    );
    expect(schemas['RiskMatrixWorkflowDto']?.properties).toEqual(
      expect.objectContaining({
        current_version: expect.any(Object),
        can_approve: expect.any(Object),
        versions: expect.any(Object),
      }),
    );
  });
});
