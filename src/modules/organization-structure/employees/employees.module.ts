import { Module } from '@nestjs/common';
import { EmployeesService } from './employees.service';
import { EmployeesController } from './employees.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from './employee.entity';
import { WorkCenter } from '../work-centers/work-center.entity';
import { Position } from '../positions/position.entity';
import { EmployeeImportController } from './imports/employee-import.controller';
import { EmployeeImportService } from './imports/employee-import.service';
import { EmployeeImportFile } from './imports/employee-import-file';
import { EmployeeImportWorker } from './imports/employee-import.worker';

@Module({
  imports: [TypeOrmModule.forFeature([Employee, WorkCenter, Position])],
  providers: [
    EmployeesService,
    EmployeeImportService,
    EmployeeImportFile,
    EmployeeImportWorker,
  ],
  controllers: [EmployeeImportController, EmployeesController],
})
export class EmployeesModule {}
