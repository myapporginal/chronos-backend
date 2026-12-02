export type TrainingEvidenceStatus =
  | 'no_participants'
  | 'no_attendance'
  | 'partial_attendance'
  | 'attendance_registered';

export interface TrainingCoverageEvaluation {
  invitedCount: number;
  attendedCount: number;
  coveragePercentage: number;
  missingParticipantIds: string[];
  evidenceStatus: TrainingEvidenceStatus;
}

export function evaluateTrainingCoverage(
  participantIds: string[],
  attendedParticipantIds: string[],
): TrainingCoverageEvaluation {
  const attended = new Set(attendedParticipantIds);
  const missingParticipantIds = participantIds.filter(
    (id) => !attended.has(id),
  );
  const invitedCount = participantIds.length;
  const attendedCount = invitedCount - missingParticipantIds.length;

  let evidenceStatus: TrainingEvidenceStatus = 'partial_attendance';
  if (invitedCount === 0) evidenceStatus = 'no_participants';
  else if (attendedCount === 0) evidenceStatus = 'no_attendance';
  else if (attendedCount === invitedCount)
    evidenceStatus = 'attendance_registered';

  return {
    invitedCount,
    attendedCount,
    coveragePercentage:
      invitedCount === 0 ? 0 : Math.round((attendedCount / invitedCount) * 100),
    missingParticipantIds,
    evidenceStatus,
  };
}
