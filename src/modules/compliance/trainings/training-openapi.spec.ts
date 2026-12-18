import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import {
  ConfirmPublicAttendanceDto,
  RegisterManualAttendanceDto,
  RegisterTrainingEvaluationDto,
} from './dtos/attendance.dto';
import {
  AttendanceLinkApiResponseDto,
  PublicAttendanceResultApiResponseDto,
  PublicTrainingPreviewApiResponseDto,
  TrainingOverviewApiResponseDto,
} from './dtos/training-response.dto';
import { UpsertTrainingDto } from './dtos/upsert-training.dto';

describe('SST training OpenAPI schemas', () => {
  it('documents scheduling and both attendance paths without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};
    const models = [
      UpsertTrainingDto,
      RegisterManualAttendanceDto,
      RegisterTrainingEvaluationDto,
      ConfirmPublicAttendanceDto,
      TrainingOverviewApiResponseDto,
      AttendanceLinkApiResponseDto,
      PublicTrainingPreviewApiResponseDto,
      PublicAttendanceResultApiResponseDto,
    ];

    expect(() =>
      models.forEach((model) => factory.exploreModelSchema(model, schemas)),
    ).not.toThrow();
    expect(schemas['TrainingDto']?.properties).toEqual(
      expect.objectContaining({
        participants: expect.any(Object),
        coverage: expect.any(Object),
      }),
    );
  });
});
