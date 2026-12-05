import { PrivateStorageModule } from '@modules/compliance/storage/private-storage.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditEvent } from './entities/audit-event.entity';
import { EvidenceDocument } from './entities/evidence-document.entity';
import { EvidenceLink } from './entities/evidence-link.entity';
import { EvidenceVersion } from './entities/evidence-version.entity';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EvidenceDocument,
      EvidenceVersion,
      EvidenceLink,
      AuditEvent,
    ]),
    PrivateStorageModule,
  ],
  controllers: [EvidenceController],
  providers: [EvidenceService],
  exports: [EvidenceService, TypeOrmModule],
})
export class EvidenceModule {}
