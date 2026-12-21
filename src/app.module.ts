import { MiddlewareConsumer, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomConfigModule } from './config/config.module';
import { DatabaseConfigService } from './config/database.config';
import { OrganizationStructureModule } from '@modules/organization-structure/organization-structure.module';
import { IsUniqueConstraint } from '@common/decorators/is-unique.decorator';
import { AuthModule } from './modules/auth/auth.module';
import { AccessControlModule } from './modules/access-control/access-control.module';
import { RequestContextService } from '@common/utils/services/request-context.service';
import { RequestContextMiddleware } from '@common/middlewares/request-context.middleware';
import { RiskManagementModule } from './modules/risk-management/risk-management.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { HealthController } from '@common/health.controller';

@Module({
  imports: [
    CustomConfigModule,

    TypeOrmModule.forRootAsync({
      imports: [CustomConfigModule],
      inject: [DatabaseConfigService],
      useFactory: (dbConfig: DatabaseConfigService) =>
        dbConfig.getTypeOrmConfig(),
    }),

    // Feature modules
    OrganizationStructureModule,
    AuthModule,
    AccessControlModule,
    RiskManagementModule,
    ComplianceModule,
  ],
  controllers: [HealthController],
  providers: [IsUniqueConstraint, RequestContextService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('/v1');
  }
}
