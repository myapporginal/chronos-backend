import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { ClassSerializerInterceptor, VersioningType } from '@nestjs/common';
import { ExceptionHandlerFilter } from '@common/filters/exception-handler.filter';
import { useContainer } from 'class-validator';
import { ValidationPipe } from '@common/pipes/validation.pipe';
import { ResponseInterceptor } from '@common/interceptors/response.interceptor';
import { AppConfigService } from './config/app.config';
import { TenantPermissionsGuard } from '@common/guards/tenant-permissions.guard';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { UsersService } from '@modules/access-control/users/users.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(AppConfigService);

  // Allow class-validator to resolve NestJS providers (e.g. IsUniqueConstraint)
  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  app.setGlobalPrefix('api');

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.enableCors({ origin: config.corsOrigin() });

  const openApiConfig = new DocumentBuilder()
    .setTitle('Chronos SG-SST API')
    .setDescription(
      'API para gestionar el SG-SST y la autoevaluación de estándares mínimos. El sistema apoya la gestión documental; no certifica por sí mismo el cumplimiento normativo.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const openApiDocument = SwaggerModule.createDocument(app, openApiConfig);
  SwaggerModule.setup('api/docs', app, openApiDocument, {
    jsonDocumentUrl: 'api/docs/openapi.json',
  });

  app.useGlobalGuards(
    new TenantPermissionsGuard(
      app.get(Reflector),
      app.get(JwtService),
      app.get(UsersService),
    ),
  );

  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
    new ResponseInterceptor(),
  );

  app.useGlobalPipes(new ValidationPipe());

  app.useGlobalFilters(new ExceptionHandlerFilter());

  await app.listen(config.port());
}

void bootstrap();
