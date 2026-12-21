import { Controller, Get } from '@nestjs/common';
import { PublicRoute } from './decorators/is-public-route.decorator';

@Controller('health')
export class HealthController {
  @Get()
  @PublicRoute()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
