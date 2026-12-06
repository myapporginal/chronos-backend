import { Permission } from '@modules/access-control/permissions/permission.entity';
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';

export class DefaultsPermissions1776550801422 implements Seeder {
  track = true;

  public async run(dataSource: DataSource): Promise<void> {
    const permissions: Partial<Permission>[] = [
      {
        id: 'a6675003-70bf-43d1-892e-f6862c60afcc',
        name: 'show:users:global',
        description: 'Ver usuarios de toda la aplicación',
      },
      {
        id: '4ed0b348-f6f5-433f-8ef9-63dd3b818958',
        name: 'save:users:global',
        description: 'Administrar usuarios de toda la aplicación',
      },
      {
        id: '9adce3a8-7314-4f21-a76e-b093e2fa5e03',
        name: 'show:users:own-company',
        description: 'Ver usuarios de la empresa',
      },
      {
        id: '9adce3a8-7314-4f21-a76e-b093e2fa5e04',
        name: 'save:users:own-company',
        description: 'Administrar usuarios de la empresa',
      },
      {
        id: '9adce3a8-7314-4f21-a76e-b093e2fa5e01',
        name: 'view:roles:global',
        description: 'Ver roles globales de la aplicación',
      },
      {
        id: '9adce3a8-7314-4f21-a76e-b093e2fa5e02',
        name: 'save:roles:global',
        description: 'Administrar roles globales de la aplicación',
      },
      {
        id: '7b7399a0-5943-4eed-a080-1969cd2fa350',
        name: 'view:roles:own-company',
        description: 'Ver roles y permisos de la empresa',
      },
      {
        id: '4688a5e9-4f9b-481d-b8c1-bc6a346bcf3c',
        name: 'save:roles:own-company',
        description: 'Guardar roles y permisos de la empresa',
      },

      {
        id: 'f2e45e7b-0d41-47d2-8d5e-c9b1a072002e',
        name: 'show:companies',
        description: 'Ver empresas',
      },
      {
        id: 'c04f6a21-8b3b-497e-8462-706b8707d02f',
        name: 'save:companies',
        description: 'Guardar empresas',
      },
      {
        id: '260c1274-b925-400c-ba5c-32cd5db19771',
        name: 'save:positions:own-company',
        description: 'Guardar cargos de la empresa',
      },
      {
        id: 'e6c8f5d1-2c4e-4b0a-9f3d-1e7c6b8d4a5f',
        name: 'view:positions:own-company',
        description: 'Ver cargos de la empresa',
      },
      {
        id: 'f63f8158-4a7d-46ed-9bb0-9dbe70a80e99',
        name: 'view:work-centers:own-company',
        description: 'Ver centros de trabajo de la empresa',
      },
      {
        id: 'ef60a4c8-3dd8-4c55-ab8e-f2260ecacc65',
        name: 'save:work-centers:own-company',
        description: 'Guardar centros de trabajo de la empresa',
      },
      {
        id: 'a096c1b2-0247-49d0-b294-3cfc1a224e9d',
        name: 'save:employees:own-company',
        description: 'Guardar empleados de la empresa',
      },
      {
        id: 'c5ed8297-992e-4c17-9d8f-530aa29e40b4',
        name: 'view:employees:own-company',
        description: 'Ver empleados de la empresa',
      },
      {
        id: '05d7d0d5-54de-4f40-82b5-a7d79e9c0286',
        name: 'show:hazard-families',
        description: 'Ver familias de peligros',
      },
      {
        id: '12f049b6-e2f0-467d-a328-f4605d4aa7b4',
        name: 'view:hazards:own-company',
        description: 'Ver peligros de la empresa',
      },
      {
        id: '1f313c44-2c98-4f06-997e-e5b76d2248f8',
        name: 'save:hazards:own-company',
        description: 'Guardar peligros de la empresa',
      },
      {
        id: 'd41fd8de-cfe7-41e3-8a4c-fb7413477a01',
        name: 'view:risk-assessment:own-company',
        description: 'Ver la matriz de peligros de la empresa',
      },
      {
        id: 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02',
        name: 'save:risk-assessment:own-company',
        description: 'Guardar valoraciones en la matriz de peligros',
      },
      {
        id: 'c82ef239-8d96-47fa-864f-9851209b4301',
        name: 'view:compliance:own-company',
        description: 'Ver la gestión de estándares y evidencias de la empresa',
      },
      {
        id: 'c82ef239-8d96-47fa-864f-9851209b4302',
        name: 'save:compliance:own-company',
        description:
          'Guardar la gestión de estándares y evidencias de la empresa',
      },
      {
        id: 'a65d0b61-d848-49f5-96fb-2ed3ec5c3ba7',
        name: 'accept:sst-designation:own-company',
        description:
          'Aceptar la designación del responsable SST como representante legal',
      },
      {
        id: '4c65e913-7a75-4c61-a8e7-b3fe9d233bc2',
        name: 'accept:annual-plan:own-company',
        description:
          'Aceptar el Plan Anual de Trabajo como representante legal',
      },
      {
        id: 'ab62ea1d-eac7-48d0-b243-22cd654d2301',
        name: 'accept:compliance-documents:own-company',
        description:
          'Aceptar documentos de cumplimiento en nombre del empleador',
      },
      {
        id: '6da7d310-5636-4974-844e-3caa904f1501',
        name: 'view:events:own-company',
        description: 'Ver eventos de trabajo y sus soportes privados',
      },
      {
        id: '6da7d310-5636-4974-844e-3caa904f1502',
        name: 'save:events:own-company',
        description:
          'Registrar eventos, radicaciones, soportes y horarios operativos',
      },
      {
        id: '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a01',
        name: 'view:confidential-committees:own-company',
        description: 'Ver información confidencial de comités de la empresa',
      },
      {
        id: '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a02',
        name: 'save:confidential-committees:own-company',
        description:
          'Gestionar información confidencial de comités de la empresa',
      },
    ];

    for (const permission of permissions) {
      const repository = dataSource.getRepository(Permission);
      const existing = await repository.findOne({
        where: { id: permission.id },
      });
      if (!existing) {
        await repository.save(permission);
      }
    }
  }
}
