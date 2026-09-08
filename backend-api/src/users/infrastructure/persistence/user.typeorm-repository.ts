import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { User } from '../../entities/user.entity';
import {
  PaginatedUsers,
  UserRepositoryPort,
} from '../../domain/ports/user.repository.port';
import { UserStatus } from 'src/common/constants/status.enum';

@Injectable()
export class UserTypeOrmRepository implements UserRepositoryPort {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  create(user: Partial<User>): User {
    return this.userRepository.create(user);
  }

  save(user: User): Promise<User> {
    return this.userRepository.save(user);
  }

  findAll(status?: UserStatus): Promise<User[]> {
    if (status) {
      return this.userRepository.find({ where: { status } });
    }

    return this.userRepository.find();
  }

  async findPaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
  ): Promise<PaginatedUsers> {
    const skip = (page - 1) * limit;

    const where: any[] = [];
    const baseWhere = status ? { status } : {};

    if (search) {
      where.push({ ...baseWhere, name: ILike(`%${search}%`) });
      where.push({ ...baseWhere, lastname: ILike(`%${search}%`) });
      where.push({ ...baseWhere, dniNumber: ILike(`%${search}%`) });
      where.push({ ...baseWhere, email: ILike(`%${search}%`) });
    } else if (status) {
      where.push(baseWhere);
    }

    const [users, total] = await this.userRepository.findAndCount({
      where: where.length > 0 ? where : undefined,
      skip,
      take: limit,
      order: { name: 'ASC', id: 'ASC' },
    });

    return { users, total, page, limit, pages: Math.ceil(total / limit) };
  }

  findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email: ILike(email.trim()) },
    });
  }

  findByPhone(phone: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { phone } });
  }

  async updateById(id: string, changes: Partial<User>): Promise<void> {
    await this.userRepository.update(id, changes);
  }

  async deleteById(id: string): Promise<void> {
    await this.userRepository.softDelete({ id });
  }
}
