import { AppConfigService } from '@config/app.config';
import { Module } from '@nestjs/common';
import { LocalPrivateStorageService } from './local-private-storage.service';
import { PrivateStoragePort } from './private-storage.port';
import { PRIVATE_STORAGE_ROOT } from './storage.constants';

@Module({
  providers: [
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
  exports: [PrivateStoragePort],
})
export class PrivateStorageModule {}
