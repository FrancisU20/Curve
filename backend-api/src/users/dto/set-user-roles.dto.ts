import { ArrayUnique, IsArray, IsString } from 'class-validator';

export class SetUserRolesDto {
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  roles: string[];
}
