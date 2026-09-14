import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { AddBranchExerciseTypeDto } from './dto/add-branch-exercise-type.dto';

// Catálogo de administración pura: hoy ningún flujo de clienta llama estas
// rutas directamente (el listado de clases ya trae branch/exerciseType
// embebidos). Se restringe todo el controlador a admin del tenant.
@Controller('branches')
@Roles('admin')
@UseGuards(RolesGuard)
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Post()
  create(@Body() createBranchDto: CreateBranchDto) {
    return this.branchesService.create(createBranchDto);
  }

  @Get()
  findAll(@Query('tenantId') tenantId?: string) {
    return this.branchesService.findAll(tenantId);
  }

  // Lectura abierta para cualquier clienta autenticada: necesita ver
  // sucursales/tipos activos para elegir dónde reservar, no es un dato
  // administrativo. @Roles() sin argumentos sobreescribe el @Roles('admin')
  // de la clase (RolesGuard trata un array vacío como "sin rol requerido").
  // Debe declararse ANTES de @Get(':id') — Express matchea rutas en el
  // orden en que se registran, y ':id' capturaría "for-client" si fuera
  // primero.
  @Get('for-client')
  @Roles()
  findForClient(@Query('tenantId') tenantId: string) {
    return this.branchesService.findForClient(tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.branchesService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBranchDto: UpdateBranchDto) {
    return this.branchesService.update(id, updateBranchDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.branchesService.remove(id);
  }

  @Get(':id/exercise-types')
  findExerciseTypes(@Param('id') id: string) {
    return this.branchesService.findExerciseTypes(id);
  }

  @Post(':id/exercise-types')
  addExerciseType(
    @Param('id') id: string,
    @Body() dto: AddBranchExerciseTypeDto,
  ) {
    return this.branchesService.addExerciseType(id, dto.exerciseTypeId);
  }

  @Delete(':id/exercise-types/:exerciseTypeId')
  removeExerciseType(
    @Param('id') id: string,
    @Param('exerciseTypeId') exerciseTypeId: string,
  ) {
    return this.branchesService.removeExerciseType(id, exerciseTypeId);
  }
}
