import { UpdateUserDto } from '../dto/update-user.dto';
import { User } from '../entities/user.entity';

const PROFILE_FIELDS = [
  'dniNumber',
  'name',
  'lastname',
  'birthdate',
  'phone',
  'gender',
  'photo',
  'email',
  'activeBranchId',
] as const satisfies readonly (keyof UpdateUserDto & keyof User)[];

export function toUserProfile(userRequest: UpdateUserDto): Partial<User> {
  return Object.fromEntries(
    PROFILE_FIELDS.filter((field) => userRequest[field] !== undefined).map(
      (field) => [field, userRequest[field]],
    ),
  );
}
