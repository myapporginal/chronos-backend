import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Permission } from './permissions/permission.entity';
import { RolePermission } from './role-permissions/role-permission.entity';
import { Role } from './roles/role.entity';
import { RolesController } from './roles/roles.controller';
import { RolesService } from './roles/roles.service';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([Role, Permission, RolePermission]),
  ],
  controllers: [RolesController],
  providers: [RolesService],
})
export class AccessControlModule {}
