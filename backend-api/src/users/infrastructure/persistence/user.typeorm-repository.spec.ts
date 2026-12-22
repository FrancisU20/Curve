import { DataSource, FindOneOptions, FindOperator, Repository } from 'typeorm';
import { UserOtpChallenge } from '../../entities/user-otp-challenge.entity';
import { User } from '../../entities/user.entity';
import { UserTypeOrmRepository } from './user.typeorm-repository';

describe('UserTypeOrmRepository', () => {
  it('findByEmail_WildcardCharacters_ComparesTheExactEmail', async () => {
    const findOne = jest.fn<Promise<User>, [FindOneOptions<User>]>();
    const users = Object.assign({} as Repository<User>, { findOne });
    const repository = new UserTypeOrmRepository(
      users,
      {} as Repository<UserOtpChallenge>,
      {} as DataSource,
    );

    await repository.findByEmail(' A_b%@test.dev ');

    const [{ where }] = findOne.mock.calls[0];
    const condition = (where as { email: FindOperator<string> }).email;
    expect(condition.getSql('email')).toBe('LOWER(email) = LOWER(:email)');
    expect(condition.objectLiteralParameters).toEqual({
      email: 'A_b%@test.dev',
    });
  });
});
