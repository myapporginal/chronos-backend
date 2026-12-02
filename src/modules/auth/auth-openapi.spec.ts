import 'reflect-metadata';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  LoginApiResponseDto,
  MeApiResponseDto,
} from './dtos/auth-response.dto';

describe('Authentication OpenAPI response schemas', () => {
  it('generates login and current-user response schemas', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(LoginApiResponseDto, schemas);
      factory.exploreModelSchema(MeApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['LoginDataDto']?.properties).toEqual(
      expect.objectContaining({ access_token: expect.any(Object) }),
    );
  });
});
