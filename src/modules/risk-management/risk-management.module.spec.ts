import { MODULE_METADATA } from '@nestjs/common/constants';
import { RouterModule } from '@nestjs/core';
import { ControlMeasureModule } from './control-measures/control-measure.module';
import { RiskManagementModule } from './risk-management.module';

interface RouteDefinition {
  path: string;
  module?: unknown;
  children?: RouteDefinition[];
}

interface RouterImport {
  module: typeof RouterModule;
  providers: Array<{ useValue?: RouteDefinition[] }>;
}

describe('RiskManagementModule routes', () => {
  it('mounts control measures under the risk-management prefix', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      RiskManagementModule,
    ) as unknown[];
    const routerImport = imports.find(
      (entry): entry is RouterImport =>
        typeof entry === 'object' &&
        entry !== null &&
        'module' in entry &&
        entry.module === RouterModule,
    );
    const routes = routerImport?.providers.find(
      (provider) => provider.useValue,
    )?.useValue;
    const riskManagementRoute = routes?.find(
      (route) => route.path === 'risk-management',
    );

    expect(riskManagementRoute?.children).toContainEqual({
      path: '',
      module: ControlMeasureModule,
    });
  });
});
