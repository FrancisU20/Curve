import { UpdateUserDto } from '../dto/update-user.dto';
import { toUserProfile } from './user-profile.mapper';

describe('toUserProfile', () => {
  it('toUserProfile_ForeignFields_KeepsOnlyTheProfile', () => {
    const profile = {
      dniNumber: '0000000000',
      name: 'Ana',
      lastname: 'Test',
      birthdate: new Date('1990-01-01'),
      phone: '0999999999',
      gender: 'F',
      photo: 's3://bucket/photo.jpg',
      email: 'ana@test.dev',
      activeBranchId: 'branch-1',
    };
    const request = {
      ...profile,
      id: 'another-user',
      status: 'I',
      deletedAt: null,
      password: 'secret',
    } as UpdateUserDto;

    expect(toUserProfile(request)).toEqual(profile);
  });
});
