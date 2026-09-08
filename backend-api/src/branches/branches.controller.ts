import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { AddBranchExerciseTypeDto } from './dto/add-branch-exercise-type.dto';

@Controller('branches')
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
