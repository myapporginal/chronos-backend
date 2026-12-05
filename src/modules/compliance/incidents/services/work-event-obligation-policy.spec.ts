import {
  buildWorkEventObligations,
  validateWorkEventShape,
} from './work-event-obligation-policy';
import {
  AccidentSeverity,
  ReportRecipient,
  WorkEventType,
} from '../types/work-event.types';

describe('Work event obligation policy', () => {
  it('investigates an incident without creating external report obligations', () => {
    const result = buildWorkEventObligations({
      type: WorkEventType.INCIDENT,
      occurredOn: '2026-12-04',
      diagnosisReceivedOn: null,
      accidentSeverity: null,
    });

    expect(result.reportRecipients).toEqual([]);
    expect(result.reportDueOn).toBeNull();
    expect(result.investigationDueOn).toBe('2026-12-19');
  });

  it('reports a non-serious accident to ARL and EPS', () => {
    const result = buildWorkEventObligations({
      type: WorkEventType.WORK_ACCIDENT,
      occurredOn: '2026-12-04',
      diagnosisReceivedOn: null,
      accidentSeverity: AccidentSeverity.NON_SERIOUS,
    });

    expect(result.reportRecipients).toEqual([
      ReportRecipient.ARL,
      ReportRecipient.EPS,
    ]);
    expect(result.reportDueOn).toBe('2026-12-09');
  });

  it('adds the territorial office for serious and fatal accidents', () => {
    const result = buildWorkEventObligations({
      type: WorkEventType.WORK_ACCIDENT,
      occurredOn: '2026-12-04',
      diagnosisReceivedOn: null,
      accidentSeverity: AccidentSeverity.SERIOUS,
    });

    expect(result.reportRecipients).toEqual([
      ReportRecipient.ARL,
      ReportRecipient.EPS,
      ReportRecipient.TERRITORIAL_OFFICE,
    ]);
  });

  it('uses diagnosis receipt as the anchor for occupational disease', () => {
    const result = buildWorkEventObligations({
      type: WorkEventType.OCCUPATIONAL_DISEASE,
      occurredOn: null,
      diagnosisReceivedOn: '2026-12-04',
      accidentSeverity: null,
    });

    expect(result.reportRecipients).toEqual([
      ReportRecipient.ARL,
      ReportRecipient.EPS,
      ReportRecipient.TERRITORIAL_OFFICE,
    ]);
    expect(result.reportDueOn).toBe('2026-12-09');
    expect(result.investigationDueOn).toBe('2026-12-19');
  });

  it('uses the weekdays frozen in the legal calendar version', () => {
    const result = buildWorkEventObligations(
      {
        type: WorkEventType.WORK_ACCIDENT,
        occurredOn: '2026-12-04',
        diagnosisReceivedOn: null,
        accidentSeverity: AccidentSeverity.NON_SERIOUS,
      },
      [1, 2, 3, 4, 5, 6],
    );

    expect(result.reportDueOn).toBe('2026-12-07');
  });

  it('rejects clinical and contradictory event shapes at the domain boundary', () => {
    expect(
      validateWorkEventShape({
        type: WorkEventType.WORK_ACCIDENT,
        occurredOn: '2026-12-04',
        diagnosisReceivedOn: '2026-12-05',
        accidentSeverity: null,
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'accident_severity' }),
        expect.objectContaining({ field: 'diagnosis_received_on' }),
      ]),
    );
  });
});
