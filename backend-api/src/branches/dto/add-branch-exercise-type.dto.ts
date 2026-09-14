import { IsNotEmpty, IsUUID } from 'class-validator';

export class AddBranchExerciseTypeDto {
  @IsNotEmpty()
  @IsUUID()
  exerciseTypeId: string;
}
