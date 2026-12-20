import { PERMISSIONS_KEY } from '@common/decorators/require-permissions.decorator';
import { ComplianceCycleController } from './cycles/compliance-cycle.controller';
import { ComplianceDashboardController } from './dashboard/compliance-dashboard.controller';

describe('Compliance access contract', () => {
  it('keeps read operations under the own-company view permission', () => {
    expect(requiredBy(ComplianceDashboardController.prototype.current)).toEqual(
      ['view:compliance:own-company'],
    );
    expect(
      requiredBy(ComplianceCycleController.prototype.synchronizeCurrent),
    ).toEqual(['view:compliance:own-company']);
    expect(requiredBy(ComplianceCycleController.prototype.exportFile)).toEqual([
      'view:compliance:own-company',
    ]);
  });

  it('keeps assignments and assessment changes under the own-company save permission', () => {
    expect(
      requiredBy(ComplianceCycleController.prototype.responsibilityOptions),
    ).toEqual(['save:compliance:own-company']);
    expect(
      requiredBy(ComplianceCycleController.prototype.updateResponsibility),
    ).toEqual(['save:compliance:own-company']);
    expect(
      requiredBy(ComplianceCycleController.prototype.updateAssessment),
    ).toEqual(['save:compliance:own-company']);
  });
});

function requiredBy(
  handler: (...args: never[]) => unknown,
): string[] | undefined {
  return Reflect.getMetadata(PERMISSIONS_KEY, handler) as string[] | undefined;
}
