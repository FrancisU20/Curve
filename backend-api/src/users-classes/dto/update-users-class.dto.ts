import { PickType } from '@nestjs/mapped-types';
import { CreateUsersClassDto } from './create-users-class.dto';

export class UpdateUsersClassDto extends PickType(CreateUsersClassDto, [
  'status',
] as const) {}
