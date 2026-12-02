import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from '@config/app.config';
import { CompaniesModule } from '@modules/organization-structure/companies/companies.module';
import { ResponsibleEvidence } from './responsible-sst/entities/responsible-evidence.entity';
import { SstResponsible } from './responsible-sst/entities/sst-responsible.entity';
import { ResponsibleSstController } from './responsible-sst/responsible-sst.controller';
import { ResponsibleSstService } from './responsible-sst/responsible-sst.service';
import { ResponsibleProfileEvaluatorService } from './responsible-sst/services/responsible-profile-evaluator.service';
import { LocalPrivateStorageService } from './storage/local-private-storage.service';
import { PrivateStoragePort } from './storage/private-storage.port';
import { PRIVATE_STORAGE_ROOT } from './storage/storage.constants';

@Module({
  imports: [
    TypeOrmModule.forFeature([SstResponsible, ResponsibleEvidence]),
    CompaniesModule,
  ],
  controllers: [ResponsibleSstController],
  providers: [
    ResponsibleSstService,
    ResponsibleProfileEvaluatorService,
    {
      provide: PRIVATE_STORAGE_ROOT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => config.privateStoragePath(),
    },
    {
      provide: PrivateStoragePort,
      useClass: LocalPrivateStorageService,
    },
  ],
})
export class ComplianceModule {}
