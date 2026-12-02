import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import { CreateOrUpdatePositionDto } from './dtos/create-or-update.dto';
import {
  PositionListApiResponseDto,
  PositionSavedApiResponseDto,
} from './dtos/position-response.dto';

describe('SST positions OpenAPI schemas', () => {
  it('documents the SST-specific position contract without role permissions', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(CreateOrUpdatePositionDto, schemas);
      factory.exploreModelSchema(PositionListApiResponseDto, schemas);
      factory.exploreModelSchema(PositionSavedApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['PositionResponseDto']?.properties).toEqual(
      expect.objectContaining({
        work_center_id: expect.any(Object),
        risk_level: expect.any(Object),
        work_center: expect.any(Object),
      }),
    );
    expect(schemas['PositionResponseDto']?.properties).not.toHaveProperty(
      'permissions',
    );
  });
});
