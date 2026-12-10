import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AccessScopeService } from './access-scope.service';
import { ExportService } from './export.service';
import { SchemaBootstrapService } from './schema-bootstrap.service';

@Module({ imports: [PrismaModule], providers: [AccessScopeService, ExportService, SchemaBootstrapService], exports: [AccessScopeService, ExportService] })
export class CommonModule {}
