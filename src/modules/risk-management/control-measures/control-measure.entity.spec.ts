import { getMetadataArgsStorage } from 'typeorm';
import { ControlMeasure } from './control-measure.entity';

describe('ControlMeasure entity', () => {
  it('maps the nullable responsible name to a PostgreSQL-supported string type', () => {
    const column = getMetadataArgsStorage().columns.find(
      ({ target, propertyName }) =>
        target === ControlMeasure && propertyName === 'responsibleName',
    );

    expect(column?.options.type).toBe('varchar');
    expect(column?.options.nullable).toBe(true);
    expect(column?.options.length).toBe(180);
  });
});
