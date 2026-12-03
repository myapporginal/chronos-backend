import { SetMetadata } from '@nestjs/common';

export const PLATFORM_ONLY_KEY = 'platform-only';
export const PlatformOnly = () => SetMetadata(PLATFORM_ONLY_KEY, true);
