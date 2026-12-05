import {
  AccidentSeverity,
  InvestigationParticipantRole,
  WorkEventType,
} from '../types/work-event.types';
import { evaluateInvestigationTeam } from './investigation-team-policy';

describe('Investigation team policy', () => {
  const baseTeam = [
    {
      role: InvestigationParticipantRole.AREA_RESPONSIBLE,
      licenseNumber: null,
    },
    {
      role: InvestigationParticipantRole.COPASST_OR_VIGIA,
      licenseNumber: null,
    },
    { role: InvestigationParticipantRole.SST_RESPONSIBLE, licenseNumber: null },
  ];

  it('requires the three minimum roles for every investigation', () => {
    const result = evaluateInvestigationTeam(
      WorkEventType.INCIDENT,
      null,
      baseTeam.slice(0, 1),
    );

    expect(result.readyForClosure).toBe(false);
    expect(result.issues.map((issue) => issue.role)).toEqual([
      InvestigationParticipantRole.COPASST_OR_VIGIA,
      InvestigationParticipantRole.SST_RESPONSIBLE,
    ]);
  });

  it('accepts the minimum team for an incident or non-serious accident', () => {
    expect(
      evaluateInvestigationTeam(WorkEventType.INCIDENT, null, baseTeam)
        .readyForClosure,
    ).toBe(true);
    expect(
      evaluateInvestigationTeam(
        WorkEventType.WORK_ACCIDENT,
        AccidentSeverity.NON_SERIOUS,
        baseTeam,
      ).readyForClosure,
    ).toBe(true);
  });

  it('requires a licensed SST professional for serious and fatal accidents', () => {
    const missing = evaluateInvestigationTeam(
      WorkEventType.WORK_ACCIDENT,
      AccidentSeverity.SERIOUS,
      baseTeam,
    );
    const withoutLicense = evaluateInvestigationTeam(
      WorkEventType.WORK_ACCIDENT,
      AccidentSeverity.FATAL,
      [
        ...baseTeam,
        {
          role: InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL,
          licenseNumber: null,
        },
      ],
    );

    expect(missing.readyForClosure).toBe(false);
    expect(missing.issues[0].role).toBe(
      InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL,
    );
    expect(withoutLicense.issues[0].field).toBe('license_number');
  });

  it('accepts a serious accident team when the professional license is recorded', () => {
    const result = evaluateInvestigationTeam(
      WorkEventType.WORK_ACCIDENT,
      AccidentSeverity.SERIOUS,
      [
        ...baseTeam,
        {
          role: InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL,
          licenseNumber: 'SST-12345',
        },
      ],
    );

    expect(result).toEqual({ readyForClosure: true, issues: [] });
  });
});
