import 'reflect-metadata';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { CreateOrUpdateEmployeeDto } from './dtos/create-or-update.dto';
import {
  EmployeeListApiResponseDto,
  EmployeeSavedApiResponseDto,
} from './dtos/employee-response.dto';

describe('Worker registry OpenAPI schemas', () => {
  it('generates request and response schemas without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(CreateOrUpdateEmployeeDto, schemas);
      factory.exploreModelSchema(EmployeeListApiResponseDto, schemas);
      factory.exploreModelSchema(EmployeeSavedApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['EmployeeResponseDto']?.properties).toEqual(
      expect.objectContaining({
        worker_type: expect.any(Object),
        affiliation_status: expect.any(Object),
      }),
    );
  });
});
