import { ConflictException } from '@common/exceptions/conflict.exception';
import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Role, RoleEnum } from '../roles/role.entity';
import { SavePlatformUserDto } from './dtos/save-platform-user.dto';
import { User } from './user.entity';

export interface PlatformCompanyResponse {
  id: string;
  name: string;
  nit: string;
}

export interface PlatformRoleOptionResponse {
  id: string;
  name: string;
  company_id: string | null;
}

export interface PlatformUserResponse {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  company: PlatformCompanyResponse | null;
  role: PlatformRoleOptionResponse;
  is_active: boolean;
  last_login_at: string | null;
}

export interface PlatformUserOptionsResponse {
  companies: PlatformCompanyResponse[];
  roles: PlatformRoleOptionResponse[];
}

@Injectable()
export class PlatformUsersService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Role) private readonly roleRepository: Repository<Role>,
    @InjectRepository(Company)
    private readonly companyRepository: Repository<Company>,
  ) {}

  async list(): Promise<PlatformUserResponse[]> {
    const users = await this.userRepository.find({
      relations: { company: true, role: true },
      order: { firstName: 'ASC', lastName: 'ASC' },
    });
    return users.map((user) => this.toResponse(user));
  }

  async options(): Promise<PlatformUserOptionsResponse> {
    const [companies, roles] = await Promise.all([
      this.companyRepository.find({
        where: { isActive: true },
        order: { name: 'ASC' },
      }),
      this.roleRepository.find({
        where: { isActive: true },
        order: { name: 'ASC' },
      }),
    ]);
    return {
      companies: companies.map((company) => this.toCompanyResponse(company)),
      roles: roles.map((role) => this.toRoleResponse(role)),
    };
  }

  async save(
    id: string,
    dto: SavePlatformUserDto,
    actorId: string,
  ): Promise<PlatformUserResponse> {
    const existing = await this.userRepository.findOne({ where: { id } });
    if (!existing && !dto.password) {
      throw new ValidationException([
        {
          field: 'password',
          message: 'La contraseña es obligatoria para un usuario nuevo.',
        },
      ]);
    }

    const duplicate = await this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .where('LOWER(user.email) = LOWER(:email)', { email: dto.email })
      .andWhere('user.id != :id', { id })
      .getOne();
    if (duplicate) {
      throw new ConflictException(undefined, [
        { field: 'email', message: 'El correo electrónico ya existe.' },
      ]);
    }

    const companyId = dto.company_id ?? null;
    if (companyId) {
      const company = await this.companyRepository.findOne({
        where: { id: companyId, isActive: true },
      });
      if (!company) {
        throw new ValidationException([
          { field: 'company_id', message: 'La empresa no está disponible.' },
        ]);
      }
    }

    const role = await this.roleRepository.findOne({
      where: { id: dto.role_id, isActive: true },
    });
    if (!role || (role.companyId && role.companyId !== companyId)) {
      throw new ValidationException([
        {
          field: 'role_id',
          message: 'El rol no está disponible para la empresa seleccionada.',
        },
      ]);
    }
    if (role.id === RoleEnum.SUPER_ADMIN && companyId) {
      throw new ValidationException([
        {
          field: 'company_id',
          message:
            'El rol Super Admin solo puede usarse en cuentas de plataforma.',
        },
      ]);
    }
    if (!companyId && role.id !== RoleEnum.SUPER_ADMIN) {
      throw new ValidationException([
        {
          field: 'company_id',
          message:
            'Las cuentas sin empresa solo pueden usar el rol de superadministrador de plataforma.',
        },
      ]);
    }

    if (actorId === id) {
      const preservesPlatformAccess =
        dto.is_active && !companyId && dto.role_id === RoleEnum.SUPER_ADMIN;
      if (!preservesPlatformAccess) {
        throw new ForbiddenException(
          'No puedes desactivar tu cuenta ni retirar tu propio acceso de plataforma.',
        );
      }
    }

    const user = this.userRepository.create({
      ...(existing ?? {}),
      id,
      email: dto.email,
      firstName: dto.first_name,
      lastName: dto.last_name,
      companyId,
      roleId: dto.role_id,
      isActive: dto.is_active,
      password: dto.password
        ? await bcrypt.hash(dto.password, 10)
        : existing!.password,
    });
    await this.userRepository.save(user);
    return this.findResponse(id);
  }

  async delete(id: string, actorId: string): Promise<void> {
    if (id === actorId) {
      throw new ForbiddenException('No puedes eliminar tu propia cuenta.');
    }
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException();
    await this.userRepository.softDelete(id);
  }

  private async findResponse(id: string): Promise<PlatformUserResponse> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: { company: true, role: true },
    });
    if (!user) throw new NotFoundException();
    return this.toResponse(user);
  }

  private toResponse(user: User): PlatformUserResponse {
    return {
      id: user.id,
      email: user.email,
      first_name: user.firstName,
      last_name: user.lastName,
      company: user.company ? this.toCompanyResponse(user.company) : null,
      role: this.toRoleResponse(user.role),
      is_active: user.isActive,
      last_login_at: user.lastLoginAt,
    };
  }

  private toCompanyResponse(company: Company): PlatformCompanyResponse {
    return { id: company.id, name: company.name, nit: company.nit };
  }

  private toRoleResponse(role: Role): PlatformRoleOptionResponse {
    return { id: role.id, name: role.name, company_id: role.companyId };
  }
}
