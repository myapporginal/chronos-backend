import { StandardsController } from './standards.controller';

describe('StandardsController', () => {
  it('returns the canonical Article 9 catalog using the API contract shape', () => {
    const response = new StandardsController().findArticleNineStandards();

    expect(response.detail).toBe(
      'Estándares del Artículo 9 obtenidos correctamente.',
    );
    expect(response.data).toHaveLength(21);
    expect(response.data[0]).toEqual(
      expect.objectContaining({
        code: 'ART9-01',
        number: 1,
        module_key: 'responsible-sst',
        article_3_standard_numbers: [1],
      }),
    );
  });
});
