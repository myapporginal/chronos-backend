import { DesignationSnapshot } from '../entities/designation-acceptance.entity';
import { DesignationSnapshotService } from './designation-snapshot.service';

describe('DesignationSnapshotService', () => {
  const service = new DesignationSnapshotService();
  const snapshot: DesignationSnapshot = {
    company: {
      name: 'Empresa Segura SAS',
      nit: '900123456-7',
      city: 'Bogotá',
      department: 'Cundinamarca',
    },
    responsible: {
      full_name: 'Ana Torres',
      document_type: 'CC',
      document_number: '1012345678',
      designation_date: '2026-12-02',
    },
    representative: {
      full_name: 'Laura Gómez',
      document_type: 'CC',
      document_number: '1098765432',
      job_title: 'Representante legal',
    },
  };

  it('produces the same hash for the same immutable letter data', () => {
    expect(service.hash(snapshot)).toBe(
      service.hash(structuredClone(snapshot)),
    );
  });

  it('invalidates acceptance when relevant profile data changes', () => {
    const changed = structuredClone(snapshot);
    changed.responsible.designation_date = '2026-12-03';

    expect(service.hash(changed)).not.toBe(service.hash(snapshot));
  });
});
