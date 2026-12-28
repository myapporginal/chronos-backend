# HU-EMP-IMPORT-6 — Importación masiva de empleados

La ruta de la interfaz es `/clients/employees/imports`, disponible desde **Trabajadores → Importar empleados**. La operación crea personas y sus dependencias; nunca actualiza empleados existentes.

## Puesta en marcha

1. Instalar las dependencias con `pnpm install` y ejecutar `pnpm run build`.
2. Aplicar `pnpm run migration:run` antes de iniciar la nueva versión de la API. En producción se utiliza `pnpm run migration:run:prod`.
3. Reiniciar la API y renovar la sesión para obtener los permisos actualizados. La migración otorga `import:employees:own-company` únicamente al administrador de empresa; los roles personalizados deben recibirlo explícitamente.

La migración agrega tablas de trabajos y filas, identidad empresarial de empleados, índices únicos normalizados y un disparador que protege las escrituras de empleados. Si ya existen documentos duplicados en una empresa, centros con el mismo nombre normalizado o cargos repetidos en un centro, la migración se detiene con un error genérico. Se deben resolver esos datos explícitamente antes de aplicarla. No se fusionan ni eliminan registros existentes.

La categoría proviene de `companies.employee_count` y `risk_class`, igual que el perfil de empresa actual. Importar personas no cambia esos valores ni la categoría. El cupo se calcula con las filas reales de empleados activos, incluyendo contratistas del registro de trabajadores. La categoría configurada y el cupo se vuelven a comprobar en cada fila; los cambios explícitos del perfil durante una importación se respetan.

## Contrato del archivo

CSV con separador coma, UTF-8, BOM opcional, campos entre comillas y saltos de línea compatibles con CSV. XLSX procesa únicamente la primera hoja. Límites: 5 MB, 10.000 filas de datos y 50 columnas; el XLSX además tiene límites de entradas y bytes descomprimidos. No se admiten macros, objetos incrustados ni enlaces externos de libro. Las fórmulas de celdas se rechazan por fila sin evaluarlas.

Encabezados obligatorios exactos:

```text
first_name,last_name,type_document,number_document,date_birth,sex,schooling,type_vinculation,work_center,position,hire_date
```

Opcionales: `withdrawal_date`, `email`, `phone`, `eps_name`, `afp_name`, `arl_name`, `affiliation_checked_at`. Las demás columnas se conservan en el reporte, pero no modifican entidades ni el ámbito empresarial.

Los valores admitidos coinciden con el catálogo actual:

- `type_document`: `CC`, `CE`, `PA`, `TI`, `RC`, `NU`.
- `number_document`: texto con entre 7 y 20 dígitos; mantener ceros iniciales.
- `sex`: `female`, `male`, `intersex`, `prefer_not_to_answer`.
- `schooling`: `none`, `primary`, `secondary`, `technical`, `technological`, `university`, `postgraduate`, `prefer_not_to_answer`.
- `type_vinculation`: `employee`, `contractor`.
- Fechas: `YYYY-MM-DD`; las celdas de fecha XLSX se convierten a ese formato. Nacimiento anterior al ingreso y no futuro; retiro igual o posterior al ingreso.
- Nombres y apellidos: entre 3 y 100 caracteres. Centros y cargos: entre 1 y 200 caracteres.

Una `withdrawal_date` válida determina `is_active=false`, sin consumir cupo. Los campos opcionales vacíos se guardan como nulos. Los datos de afiliación utilizan la misma validación del registro existente.

Los duplicados se identifican por empresa, tipo y número de documento, incluyendo empleados inactivos y eliminados lógicamente. La primera aparición de una identidad en el archivo reserva ese documento incluso si la fila es inválida. Centros: empresa + nombre normalizado; cargos: centro + nombre normalizado. La normalización ignora mayúsculas y espacios repetidos; no elimina acentos.

## API

Todos los endpoints están bajo `/api/v1/organization-structure/employees/imports`, requieren autenticación y `import:employees:own-company`.

| Método | Ruta | Resultado |
|---|---|---|
| GET | `/capacity` | Categoría, límite, activos reales y cupos disponibles |
| POST | `/validate` | Multipart `file`: validación general sin persistencia ni creación |
| POST | `/` | Multipart `file`: valida nuevamente y encola el trabajo confirmado |
| GET | `/` | Últimos 100 trabajos vigentes de la empresa y sus resúmenes |
| GET | `/:id` | Estado, progreso, fechas, iniciador y contadores |
| GET | `/:id/report` | CSV UTF-8 por fila; solo al finalizar |
| GET | `/notifications` | Resultados sin leer del usuario iniciador |
| POST | `/:id/read` | Marca una notificación propia como leída |

El reporte conserva el número original de fila, todas las columnas de entrada y agrega estado, resultado, motivo y acciones `created`/`reused` de centro/cargo. Los campos capaces de iniciar fórmulas en una hoja de cálculo se neutralizan al exportar. Para corregir errores, conservar las columnas de entrada y volver a cargar únicamente las filas rechazadas.

Los contadores de centros/cargos existentes son cantidades de dependencias distintas que ya existían antes de ese trabajo, no cantidad de filas. La reutilización posterior de una dependencia creada por el mismo trabajo consta en el reporte, sin contarla nuevamente como una dependencia preexistente.

## Ejecución, reintentos y notificaciones

El ejecutor se inicia dentro del proceso Nest y consulta PostgreSQL cada 2 segundos. No requiere Redis ni un proceso externo. Una instancia procesa trabajos secuencialmente; varias instancias pueden compartir la cola. Un bloqueo asesor de sesión impide procesar el mismo trabajo simultáneamente y se libera al cerrar la conexión o terminar el proceso.

Cada fila utiliza una transacción independiente: bloquea la empresa, verifica identidad y cupo, resuelve centro/cargo y crea el empleado junto con el resultado de la fila. La transacción revierte dependencias nuevas si falla cualquier paso. El disparador de empleados toma el mismo bloqueo, de modo que las creaciones manuales también respetan el límite.

Las filas confirmadas no se repiten tras un reinicio. Hay tres intentos técnicos por fila; errores persistentes quedan como `technical_error` y el trabajo continúa. Una ejecución interrumpida retoma filas pendientes. Después de cinco ejecuciones interrumpidas, el trabajo termina `failed` y reporta las filas pendientes como errores técnicos. Los estados finales son `completed`, `completed_with_errors` o `failed`.

Las notificaciones son persistentes dentro de la aplicación y pertenecen al usuario que inició el trabajo. La barra global las consulta cada 10 segundos; el seguimiento actualiza su progreso cada 4 segundos. También aparecen después de volver a iniciar sesión.

## Datos y retención

El archivo original solo se mantiene en memoria durante su lectura y se descarta inmediatamente. No se almacena en rutas públicas ni se ejecuta. Su nombre se sanea; las filas originales y resultados quedan en PostgreSQL asociados al trabajo y la empresa. El reporte se genera en memoria tras autorizar su descarga y se entrega con `Cache-Control: no-store`.

`EMPLOYEE_IMPORT_RETENTION_DAYS` establece la vigencia de los datos y reportes (30 días por defecto; rango 1–3650). Al vencer, dejan de ser consultables. El ejecutor elimina trabajos finalizados vencidos y sus filas en cascada, revisando al iniciar y cada hora. Esa eliminación no afecta empleados ni dependencias creadas. PostgreSQL y sus copias de seguridad deben seguir la política operativa de acceso y retención del despliegue.

Las consultas SQL con parámetros personales no se registran; los mensajes del ejecutor solo identifican trabajos y estados. Los fallos al persistir un archivo se convierten en errores HTTP genéricos para no exponer parámetros del archivo en logs.

## Verificación

```bash
pnpm run build
pnpm exec jest --runInBand
pnpm exec eslint src/modules/organization-structure/employees/imports/*.ts

# Base aislada, nombre obligatorio con prefijo chronos_import_test.
EMPLOYEE_IMPORT_TEST_URL=postgres://usuario:clave@localhost:5432/chronos_import_test pnpm exec jest employee-import.integration.spec --runInBand
```

La suite de integración aplica todas las migraciones, verifica reversión/reaplicación de esta migración y crea/elimina únicamente empresas de prueba en la base aislada. Sin esa variable, queda omitida de la ejecución unitaria habitual. Cubre categorías, orden, procesamiento parcial, duplicados, dependencias, concurrencia entre importaciones y creaciones manuales, idempotencia, aislamiento, notificación de fallos y retención.

## Registro de implementación

- Se revisaron contratos de empleados, permisos y aplicabilidad para reutilizar las validaciones existentes.
- Se escribieron pruebas de archivo antes del parser para verificar formatos, fechas, filas originales y exportación segura.
- Se agregó una cola persistida en PostgreSQL para recuperar trabajos sin introducir infraestructura externa.
- Se protegieron identidad y cupos en la base para cubrir importaciones y creaciones manuales concurrentes.
- Se integraron validación, confirmación, seguimiento, reporte y notificaciones usando el sistema visual existente.
- Se verificaron compilaciones, análisis estático, contratos visuales, pruebas unitarias y pruebas con PostgreSQL temporal.

## Estado de calidad y entrega

La ejecución de `dryer`, `crapper` y `mutator` del 28 de diciembre de 2026 encontró pendientes; la entrega en Git no representa una aprobación de todos los criterios de `ub-mode`:

- `dryer --changed --threshold 0.8`: tres parejas candidatas entre ambos repositorios. La pareja `up`/`down` corresponde a operaciones inversas de migración y requiere revisión semántica.
- `crapper --changed --threshold 10`: once funciones nuevas del backend y cuatro del frontend superaron CRAP 10.
- `mutator --changed --use-existing-coverage`: en los archivos nuevos se registraron 97 sobrevivientes y seis sitios sin cobertura en backend, y 17 sobrevivientes y 17 sitios sin cobertura en frontend. Los sobrevivientes no se han clasificado como equivalentes o carencias de las pruebas.

Esta medición precede al ajuste final de la campana y los textos generales de notificaciones. Ese ajuste añadió cuatro pruebas; no se repitió la medición de mutaciones después de incorporarlas. Los informes detallados permanecen localmente en `.metrics/` de cada repositorio, fuera de Git.

Verificaciones realizadas durante el desarrollo: 450 pruebas backend, incluidas once de integración contra PostgreSQL desechable; 178 pruebas frontend después del ajuste de notificaciones; compilaciones de ambas aplicaciones y contratos visuales del frontend correctos.

Registro de preparación de entrega:

1. Se revisaron los cambios de ambos repositorios y las ramas de destino para incluir únicamente esta historia y el ajuste de notificaciones.
2. Se verificó el formato de los cambios con `git diff --check` y se volvieron a ejecutar compilación y pruebas backend sin conexión a la base de datos de la aplicación: 439 pruebas correctas y once de integración omitidas por no habilitar PostgreSQL temporal en esta pasada.
3. Se consultaron las ramas remotas antes de preparar commits separados por aplicación y documentación.
4. Por confirmación del usuario, el destino de los commits es la rama `6-cargar-los-empleados-desde-un-archivo-xlsx-o-csv` de cada repositorio, sin fusión a `main`.
