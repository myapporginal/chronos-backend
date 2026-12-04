import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Request,
} from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { CreateOrUpdateCompanyDto } from './dtos/create-or-update.dto';
import { Company } from './companies.entity';
import { plainToInstance } from 'class-transformer';
import { ParamsIdDto } from '@common/dtos/params-id.dto';
import { FilterDto, PaginationQueryDto } from '@common/dtos';
import { ParseFilterPipe } from '@common/pipes/parse-filter.pipe';
import { PaginatedResponse } from '@common/dtos/paginated-response.dto';
import { ServicePayload } from '@common/interfaces/api-response.interface';
import { RequirePermissions } from '@common/decorators/require-permissions.decorator';
import * as tenantPermissionsGuard from '@common/guards/tenant-permissions.guard';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import { UpdateCompanyProfileDto } from './dtos/update-company-profile.dto';
import {
  CompanyProfileApiResponseDto,
  CompanyProfileResponseDto,
} from './dtos/company-profile-response.dto';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

@Controller({
  path: 'companies',
  version: '1',
})
@ApiTags('Perfil de empresa')
@ApiBearerAuth()
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get('current')
  @ApiOperation({
    summary: 'Consultar el perfil y la aplicabilidad de la empresa autenticada',
  })
  @ApiOkResponse({ type: CompanyProfileApiResponseDto })
  async findCurrent(
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<CompanyProfileResponseDto>> {
    if (!req.tenantId) throw new UnauthorizedException();

    return {
      detail: 'Perfil de empresa obtenido correctamente.',
      data: await this.companiesService.findCurrentProfile(req.tenantId),
    };
  }

  @Put('current')
  @RequirePermissions('save:companies')
  @ApiOperation({
    summary: 'Actualizar el perfil de la empresa autenticada',
    description:
      'Recalcula la cantidad de estándares aplicables cuando cambia el número de trabajadores o la clase de riesgo.',
  })
  @ApiOkResponse({ type: CompanyProfileApiResponseDto })
  async updateCurrent(
    @Body() dto: UpdateCompanyProfileDto,
    @Request() req: tenantPermissionsGuard.RequestWithUser,
  ): Promise<ServicePayload<CompanyProfileResponseDto>> {
    if (!req.tenantId) throw new UnauthorizedException();

    return {
      detail: 'Perfil de empresa actualizado correctamente.',
      data: await this.companiesService.updateCurrentProfile(
        req.tenantId,
        req.user.sub,
        dto,
      ),
    };
  }

  @Get()
  @RequirePermissions('show:companies')
  async findAll(
    @Query() query: PaginationQueryDto,
    @Query('filters', ParseFilterPipe) parsedFilters: FilterDto[],
  ): Promise<PaginatedResponse<Company>> {
    return this.companiesService.findAll({
      ...query,
      parsedFilters,
    });
  }

  @Put(':id')
  @RequirePermissions('save:companies')
  async save(
    @Param() params: ParamsIdDto,
    @Body() dto: CreateOrUpdateCompanyDto,
  ): Promise<ServicePayload<Company>> {
    const company = plainToInstance(Company, dto, {
      ignoreDecorators: true,
    });
    company.id = params.id;

    return {
      detail: 'Empresa guardada correctamente.',
      data: await this.companiesService.save(company),
    };
  }
}
