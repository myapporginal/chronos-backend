import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ARTICLE_NINE_STANDARDS } from './article-nine-standards.catalog';
import { ArticleNineStandardsApiResponseDto } from './dtos/standard-response.dto';

@Controller({ path: 'compliance/standards', version: '1' })
@ApiTags('Cumplimiento - Estándares mínimos')
@ApiBearerAuth()
export class StandardsController {
  @Get('article-nine')
  @RequirePermissions('view:compliance:own-company')
  @ApiOperation({
    summary:
      'Consultar el catálogo canónico de los 21 estándares del Artículo 9',
  })
  @ApiOkResponse({ type: ArticleNineStandardsApiResponseDto })
  findArticleNineStandards() {
    return {
      detail: 'Estándares del Artículo 9 obtenidos correctamente.',
      data: ARTICLE_NINE_STANDARDS.map((standard) => ({
        code: standard.code,
        number: standard.number,
        name: standard.name,
        criterion: standard.criterion,
        verification: standard.verification,
        group: standard.group,
        module_key: standard.moduleKey,
        article_3_standard_numbers: [...standard.article3StandardNumbers],
      })),
    };
  }
}
