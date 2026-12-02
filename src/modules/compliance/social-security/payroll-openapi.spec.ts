import 'reflect-metadata';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { ModelPropertiesAccessor } from '@nestjs/swagger/dist/services/model-properties-accessor';
import { SchemaObjectFactory } from '@nestjs/swagger/dist/services/schema-object-factory';
import { SwaggerTypesMapper } from '@nestjs/swagger/dist/services/swagger-types-mapper';
import { PayrollOverviewApiResponseDto } from './dtos/payroll-response.dto';
import { UploadPayrollEvidenceDto } from './dtos/upload-payroll-evidence.dto';

describe('Social security payroll OpenAPI schemas', () => {
  it('documents monthly hybrid evidence without circular references', () => {
    const factory = new SchemaObjectFactory(
      new ModelPropertiesAccessor(),
      new SwaggerTypesMapper(),
    );
    const schemas: Record<string, SchemaObject> = {};

    expect(() => {
      factory.exploreModelSchema(UploadPayrollEvidenceDto, schemas);
      factory.exploreModelSchema(PayrollOverviewApiResponseDto, schemas);
    }).not.toThrow();

    expect(schemas['PayrollPeriodDto']?.properties).toEqual(
      expect.objectContaining({
        company_evidence: expect.any(Object),
        contractors: expect.any(Object),
        status: expect.any(Object),
      }),
    );
  });
});
