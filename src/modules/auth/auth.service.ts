import { UsersService } from '@modules/access-control/users/users.service';
import { Injectable } from '@nestjs/common';
import { UnauthorizedException } from '@common/exceptions/unauthorized.exception';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { MeDto } from '@modules/access-control/users/dtos/me.dto';
import { plainToInstance } from 'class-transformer';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { User } from '@modules/access-control/users/user.entity';
import { RoleEnum } from '@modules/access-control/roles/role.entity';
import { DataSource } from 'typeorm';
import { ComplianceCycleService } from '@modules/compliance/cycles/compliance-cycle.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly complianceCycleService: ComplianceCycleService,
  ) {}

  async signIn(email: string, password: string) {
    const user = await this.usersService.findOneByEmail(email);
    if (!user) throw new UnauthorizedException();
    if (!user.isActive) throw new UnauthorizedException();

    const { password: hashedPassword, ...result } = user;
    const isMatch = await bcrypt.compare(password, hashedPassword);
    if (!isMatch) throw new UnauthorizedException();

    const scopes =
      user.role?.rolePermissions
        ?.filter((rp) => rp.enabled && rp.permission?.isActive)
        ?.map((rp) => rp.permission?.name)
        .filter(Boolean) || [];

    const payload = {
      sub: result.id,
      tenant_id: result.companyId,
      scopes,
    };
    return {
      access_token: await this.jwtService.signAsync(payload),
    };
  }

  async register(company: Company, user: User): Promise<User> {
    const savedUser = await this.dataSource.transaction(async (manager) => {
      const savedCompany = await manager.save(Company, company);

      user.companyId = savedCompany.id;
      user.roleId = RoleEnum.ADMIN;
      user.password = await bcrypt.hash(user.password, 10);

      return await manager.save(User, user);
    });

    await this.complianceCycleService.synchronizeCurrent(
      savedUser.companyId!,
      savedUser.id,
    );
    return savedUser;
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.usersService.findOneById(userId);
    if (!user) throw new UnauthorizedException();

    return plainToInstance(
      MeDto,
      {
        ...user,
        role: {
          id: user.role.id,
          name: user.role.name,
        },
        scopes:
          user.role?.rolePermissions
            ?.filter((rp) => rp.enabled && rp.permission?.isActive)
            ?.map((rp) => rp.permission?.name)
            .filter(Boolean) || [],
      },
      { excludeExtraneousValues: true, ignoreDecorators: true },
    );
  }
}
