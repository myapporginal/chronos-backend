import { ARTICLE_NINE_STANDARDS } from './article-nine-standards.catalog';

describe('Article 9 standards catalog', () => {
  it('defines the complete ordered set with stable unique codes', () => {
    expect(ARTICLE_NINE_STANDARDS).toHaveLength(21);
    expect(ARTICLE_NINE_STANDARDS.map((standard) => standard.number)).toEqual(
      Array.from({ length: 21 }, (_, index) => index + 1),
    );
    expect(
      new Set(ARTICLE_NINE_STANDARDS.map((standard) => standard.code)).size,
    ).toBe(21);
    expect(ARTICLE_NINE_STANDARDS[0].code).toBe('ART9-01');
    expect(ARTICLE_NINE_STANDARDS[20].code).toBe('ART9-21');
  });

  it('maps the seven Article 3 standards without treating both regimes as cumulative', () => {
    const inheritedStandards = ARTICLE_NINE_STANDARDS.filter(
      (standard) => standard.article3StandardNumbers.length > 0,
    );

    expect(inheritedStandards.map((standard) => standard.number)).toEqual([
      1, 3, 6, 8, 12, 16,
    ]);
    expect(
      inheritedStandards.flatMap(
        (standard) => standard.article3StandardNumbers,
      ),
    ).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('uses one events module for reporting and investigation', () => {
    expect(ARTICLE_NINE_STANDARDS[13].moduleKey).toBe('incidents');
    expect(ARTICLE_NINE_STANDARDS[14].moduleKey).toBe('incidents');
    expect(
      new Set(ARTICLE_NINE_STANDARDS.map((standard) => standard.moduleKey))
        .size,
    ).toBe(20);
  });

  it('provides criterion and verification text for every standard', () => {
    ARTICLE_NINE_STANDARDS.forEach((standard) => {
      expect(standard.name.trim()).not.toBe('');
      expect(standard.criterion.trim()).not.toBe('');
      expect(standard.verification.trim()).not.toBe('');
    });
  });
});
