import {
  evaluateMedicalSurveillance,
  MedicalEvaluationDueStatus,
} from './medical-evaluation-evaluator';
import { MedicalAptitude } from '../types/medical-evaluation.types';

describe('evaluateMedicalSurveillance', () => {
  const today = new Date('2026-12-02T12:00:00.000Z');

  it('classifies the latest evaluation for every active worker', () => {
    const result = evaluateMedicalSurveillance(
      ['worker-1', 'worker-2', 'worker-3', 'worker-4', 'worker-5'],
      [
        {
          id: 'old-worker-1',
          employeeId: 'worker-1',
          evaluationDate: '2025-01-10',
          nextEvaluationDate: '2026-01-10',
          aptitude: MedicalAptitude.FIT,
        },
        {
          id: 'latest-worker-1',
          employeeId: 'worker-1',
          evaluationDate: '2026-01-10',
          nextEvaluationDate: '2027-01-10',
          aptitude: MedicalAptitude.FIT,
        },
        {
          id: 'worker-2-evaluation',
          employeeId: 'worker-2',
          evaluationDate: '2026-11-20',
          nextEvaluationDate: '2026-12-20',
          aptitude: MedicalAptitude.FIT_WITH_RESTRICTIONS,
        },
        {
          id: 'worker-3-evaluation',
          employeeId: 'worker-3',
          evaluationDate: '2025-11-01',
          nextEvaluationDate: '2026-11-01',
          aptitude: MedicalAptitude.FIT,
        },
        {
          id: 'worker-4-evaluation',
          employeeId: 'worker-4',
          evaluationDate: '2026-11-15',
          nextEvaluationDate: null,
          aptitude: MedicalAptitude.UNFIT,
        },
      ],
      today,
    );

    expect(result.summary).toEqual({
      active_worker_count: 5,
      evaluated_worker_count: 4,
      current_count: 1,
      due_soon_count: 1,
      overdue_count: 1,
      without_next_date_count: 1,
      without_evaluation_count: 1,
      follow_up_count: 2,
    });
    expect(result.latestByEmployee.get('worker-1')?.id).toBe('latest-worker-1');
    expect(result.statusByEmployee.get('worker-1')).toBe(
      MedicalEvaluationDueStatus.CURRENT,
    );
    expect(result.statusByEmployee.get('worker-2')).toBe(
      MedicalEvaluationDueStatus.DUE_SOON,
    );
    expect(result.statusByEmployee.get('worker-3')).toBe(
      MedicalEvaluationDueStatus.OVERDUE,
    );
    expect(result.statusByEmployee.get('worker-4')).toBe(
      MedicalEvaluationDueStatus.WITHOUT_NEXT_DATE,
    );
    expect(result.statusByEmployee.get('worker-5')).toBe(
      MedicalEvaluationDueStatus.WITHOUT_EVALUATION,
    );
  });

  it('treats the 30-day boundary as due soon', () => {
    const result = evaluateMedicalSurveillance(
      ['worker-1'],
      [
        {
          id: 'evaluation-1',
          employeeId: 'worker-1',
          evaluationDate: '2026-11-01',
          nextEvaluationDate: '2027-01-01',
          aptitude: MedicalAptitude.FIT,
        },
      ],
      today,
    );

    expect(result.statusByEmployee.get('worker-1')).toBe(
      MedicalEvaluationDueStatus.DUE_SOON,
    );
  });
});
