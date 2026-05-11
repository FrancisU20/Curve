import { PartialType } from '@nestjs/mapped-types';
import { CreateUsersClassDto } from './create-users-class.dto';

export class UpdateUsersClassDto extends PartialType(CreateUsersClassDto) {}
