import { DynamicModule } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { ComplianceModule } from './compliance.module';

describe('ComplianceModule repositories', () => {
  it('registers the position repository required by PpeService', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      ComplianceModule,
    ) as unknown[];
    const positionToken = getRepositoryToken(Position);

    const typeOrmImport = imports.find(
      (entry): entry is DynamicModule =>
        typeof entry === 'object' &&
        entry !== null &&
        'module' in entry &&
        entry.module === TypeOrmModule &&
        entry.providers?.some(
          (provider) =>
            typeof provider === 'object' &&
            provider !== null &&
            'provide' in provider &&
            provider.provide === positionToken,
        ) === true,
    );

    expect(typeOrmImport).toBeDefined();
  });
});
