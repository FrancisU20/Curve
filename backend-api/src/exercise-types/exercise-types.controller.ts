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
import { ExerciseTypesService } from './exercise-types.service';
import { CreateExerciseTypeDto } from './dto/create-exercise-type.dto';
import { UpdateExerciseTypeDto } from './dto/update-exercise-type.dto';

// Catálogo de administración pura — mismo criterio que BranchesController.
@Controller('exercise-types')
@Roles('admin')
@UseGuards(RolesGuard)
export class ExerciseTypesController {
  constructor(private readonly exerciseTypesService: ExerciseTypesService) {}

  @Post()
  create(@Body() createExerciseTypeDto: CreateExerciseTypeDto) {
    return this.exerciseTypesService.create(createExerciseTypeDto);
  }

  @Get()
  findAll(@Query('tenantId') tenantId?: string) {
    return this.exerciseTypesService.findAll(tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.exerciseTypesService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateExerciseTypeDto: UpdateExerciseTypeDto,
  ) {
    return this.exerciseTypesService.update(id, updateExerciseTypeDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.exerciseTypesService.remove(id);
  }
}
