import { SetMetadata } from '@nestjs/common';

export const ALLOW_PLATFORM_ACCESS_KEY = 'allow-platform-access';
export const AllowPlatformAccess = () =>
  SetMetadata(ALLOW_PLATFORM_ACCESS_KEY, true);
