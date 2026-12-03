import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import {
  CompleteControlMeasureDto,
  UpsertControlMeasureDto,
} from './dtos/control-measure.dto';
import { ControlMeasureOverviewApiResponseDto } from './dtos/control-measure-response.dto';

describe('control measure OpenAPI schemas', () => {
  it('documents the prevention and control contract without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(UpsertControlMeasureDto, schemas);
      factory.exploreModelSchema(CompleteControlMeasureDto, schemas);
      factory.exploreModelSchema(ControlMeasureOverviewApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['ControlMeasureOverviewDto']?.properties).toEqual(
      expect.objectContaining({
        risks: expect.any(Object),
        measures: expect.any(Object),
        workers: expect.any(Object),
        summary: expect.any(Object),
      }),
    );
  });
});
