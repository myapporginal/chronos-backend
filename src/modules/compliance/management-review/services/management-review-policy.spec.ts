import {
  MANAGEMENT_REVIEW_TOPICS,
  ManagementReviewStatus,
  ManagementReviewTopicStatus,
  evaluateManagementReview,
  validateManagementReviewForClosure,
} from '../management-review.types';

describe('management review policy', () => {
  it('keeps the 24 statutory topics unique and ordered', () => {
    expect(MANAGEMENT_REVIEW_TOPICS).toHaveLength(24);
    expect(
      new Set(MANAGEMENT_REVIEW_TOPICS.map((topic) => topic.key)).size,
    ).toBe(24);
    expect(MANAGEMENT_REVIEW_TOPICS.map((topic) => topic.order)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 1),
    );
    expect(MANAGEMENT_REVIEW_TOPICS.map((topic) => topic.group)).toEqual([
      ...Array(6).fill('Dirección y estrategia'),
      ...Array(4).fill('Desempeño y resultados'),
      ...Array(4).fill('Participación y mejora'),
      ...Array(5).fill('Ejecución y condiciones de trabajo'),
      ...Array(5).fill('Eventos, pérdidas y salud'),
    ]);
  });

  it('requires every topic to have an explicit conclusion before closure', () => {
    const topics = MANAGEMENT_REVIEW_TOPICS.slice(0, 23).map((topic) => ({
      topicKey: topic.key,
      status: ManagementReviewTopicStatus.REVIEWED,
      conclusion:
        'La alta dirección revisó este asunto con la información disponible.',
    }));

    const issues = validateManagementReviewForClosure(topics, []);

    expect(issues).toContain(
      'Completa los 24 temas antes de cerrar la revisión.',
    );
  });

  it('accepts a documented information gap without presenting it as compliance', () => {
    const topics = MANAGEMENT_REVIEW_TOPICS.map((topic, index) => ({
      topicKey: topic.key,
      status:
        index === 0
          ? ManagementReviewTopicStatus.INFORMATION_GAP
          : ManagementReviewTopicStatus.REVIEWED,
      conclusion:
        index === 0
          ? 'No existe un indicador consolidado; se requiere construirlo para la siguiente revisión.'
          : 'La alta dirección revisó este asunto con la información disponible.',
    }));

    expect(validateManagementReviewForClosure(topics, [])).toEqual([]);
  });

  it('rejects a duplicated topic even when the array still contains 24 rows', () => {
    const topics = completeTopics();
    topics[23] = { ...topics[23], topicKey: topics[0].topicKey };

    expect(validateManagementReviewForClosure(topics, [])).toContain(
      'Completa los 24 temas antes de cerrar la revisión.',
    );
  });

  it('rejects an extra non-statutory topic even when all 24 required topics exist', () => {
    const topics = [
      ...completeTopics(),
      {
        topicKey: 'custom_topic',
        status: ManagementReviewTopicStatus.REVIEWED,
        conclusion: 'Este asunto adicional no forma parte de la agenda legal.',
      },
    ];

    expect(validateManagementReviewForClosure(topics, [])).toContain(
      'Completa los 24 temas antes de cerrar la revisión.',
    );
  });

  it('accepts a ten-character conclusion and rejects shorter text', () => {
    const exact = completeTopics().map((topic) => ({
      ...topic,
      conclusion: '1234567890',
    }));
    expect(validateManagementReviewForClosure(exact, [])).toEqual([]);

    exact[0].conclusion = '123456789';
    expect(validateManagementReviewForClosure(exact, [])).toContain(
      'Cada tema debe conservar una conclusión comprensible.',
    );
  });

  it.each([
    { responsibleName: 'Ana', targetDate: '2027-03-31' },
    { title: 'Decisión', targetDate: '2027-03-31' },
    { title: 'Decisión', responsibleName: 'Ana' },
    { title: ' ', responsibleName: 'Ana', targetDate: '2027-03-31' },
    { title: 'Decisión', responsibleName: ' ', targetDate: '2027-03-31' },
  ])('rejects an incomplete decision: %o', (decision) => {
    expect(
      validateManagementReviewForClosure(completeTopics(), [decision]),
    ).toContain('Completa responsable y plazo de todas las decisiones.');
  });

  it('accepts a decision with title, responsible and due date', () => {
    expect(
      validateManagementReviewForClosure(completeTopics(), [
        { title: 'Decisión', responsibleName: 'Ana', targetDate: '2027-03-31' },
      ]),
    ).toEqual([]);
  });

  it('only completes a closed review when both required audiences were communicated', () => {
    const base = {
      topicCount: 24,
      decisionCount: 1,
      projectedDecisionCount: 0,
    };

    expect(
      evaluateManagementReview({
        ...base,
        status: ManagementReviewStatus.CLOSED_PENDING_COMMUNICATION,
        communications: [
          { coversCommittee: true, coversSstResponsible: false },
        ],
      }).nextAction,
    ).toBe('communicate_results');

    expect(
      evaluateManagementReview({
        ...base,
        status: ManagementReviewStatus.COMPLETED,
        communications: [{ coversCommittee: true, coversSstResponsible: true }],
      }).nextAction,
    ).toBe('review_history');
  });

  it('does not complete when only one audience was informed', () => {
    const evaluation = evaluateManagementReview({
      status: ManagementReviewStatus.COMPLETED,
      topicCount: 24,
      decisionCount: 0,
      projectedDecisionCount: 0,
      communications: [{ coversCommittee: true, coversSstResponsible: false }],
    });

    expect(evaluation.nextAction).toBe('close_review');
    expect(evaluation.committeeCommunicated).toBe(true);
    expect(evaluation.sstResponsibleCommunicated).toBe(false);
  });

  it('does not treat audience coverage as completion while the review is a draft', () => {
    expect(
      evaluateManagementReview({
        status: ManagementReviewStatus.DRAFT,
        topicCount: 24,
        decisionCount: 0,
        projectedDecisionCount: 0,
        communications: [{ coversCommittee: true, coversSstResponsible: true }],
      }).nextAction,
    ).toBe('close_review');
  });

  it('distinguishes a new review, an incomplete agenda and all 24 topics', () => {
    const input = {
      status: ManagementReviewStatus.DRAFT,
      decisionCount: 0,
      projectedDecisionCount: 0,
      communications: [],
    };

    expect(
      evaluateManagementReview({ ...input, topicCount: 0 }).nextAction,
    ).toBe('start_review');
    expect(
      evaluateManagementReview({ ...input, topicCount: 23 }).nextAction,
    ).toBe('continue_review');
    expect(
      evaluateManagementReview({ ...input, topicCount: 24 }).nextAction,
    ).toBe('close_review');
  });
});

function completeTopics() {
  return MANAGEMENT_REVIEW_TOPICS.map((topic) => ({
    topicKey: topic.key,
    status: ManagementReviewTopicStatus.REVIEWED,
    conclusion:
      'La alta dirección revisó este asunto con la información disponible.',
  }));
}
