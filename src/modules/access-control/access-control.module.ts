import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Permission } from './permissions/permission.entity';
import { RolePermission } from './role-permissions/role-permission.entity';
import { Role } from './roles/role.entity';
import { RolesController } from './roles/roles.controller';
import { RolesService } from './roles/roles.service';
import { User } from './users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { PlatformAccessController } from './platform-access.controller';
import { PlatformUsersService } from './users/platform-users.service';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([Role, Permission, RolePermission, User, Company]),
  ],
  controllers: [RolesController, PlatformAccessController],
  providers: [RolesService, PlatformUsersService],
})
export class AccessControlModule {}
