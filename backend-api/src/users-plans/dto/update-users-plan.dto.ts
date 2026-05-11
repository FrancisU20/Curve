import { PartialType } from '@nestjs/mapped-types';
import { CreateUsersPlanDto } from './create-users-plan.dto';

export class UpdateUsersPlanDto extends PartialType(CreateUsersPlanDto) {}
