import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { User } from 'src/users/entities/user.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { bookingAllowed } from 'src/common/time/booking-time';
import { AppLogger } from 'src/common/logging/app-logger';
import {
  UserClassStatus,
  UserPlanStatus,
} from 'src/common/constants/status.enum';
import { StandardResponse } from 'src/common/dto/standard-response/standard-response';
import { CreateUsersClassDto } from '../../dto/create-users-class.dto';
import { UserClass } from '../../entities/users-class.entity';
import {
  USERS_CLASS_REPOSITORY,
  UsersClassRepositoryPort,
} from '../../domain/ports/users-class.repository.port';
import { PlanCredits } from '../plan-credits';

@Injectable()
export class CreateUsersClassUseCase {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(USERS_CLASS_REPOSITORY)
    private readonly usersClassRepository: UsersClassRepositoryPort,
  ) {}

  async execute(
    dto: CreateUsersClassDto,
  ): Promise<StandardResponse<UserClass>> {
    const bookingId = await this.dataSource.transaction((manager) =>
      this.book(manager, dto).catch((error) => this.rejectBooking(error)),
    );

    return new StandardResponse(
      true,
      '¡Clase reservada con éxito! 🎉',
      await this.usersClassRepository.findByIdWithRelations(bookingId),
      201,
    );
  }

  private rejectBooking(error: unknown): never {
    if (error instanceof HttpException) throw error;
    AppLogger.error('Error al reservar la clase', error);
    throw new BadRequestException(
      'No se pudo reservar la clase. Intenta de nuevo.',
    );
  }

  private async book(
    manager: EntityManager,
    { userId, classId }: CreateUsersClassDto,
  ): Promise<string> {
    const { schedule } = await this.lockBookableClass(manager, classId);
    const plan = await this.lockActivePlan(
      manager,
      userId,
      schedule.branch.tenant.id,
    );
    const credits = await this.loadAvailableCredits(
      manager,
      plan.id,
      schedule.exerciseType.id,
    );
    await this.assertNotBooked(manager, userId, classId);

    const bookingRepo = manager.getRepository(UserClass);
    const booking = await bookingRepo.save(
      bookingRepo.create({
        user: { id: userId } as User,
        class: { id: classId } as Class,
        usersPlan: { id: plan.id } as UsersPlan,
        status: UserClassStatus.SCHEDULED,
      }),
    );
    await manager
      .getRepository(Class)
      .decrement({ id: classId }, 'availableClasses', 1);
    await this.consumeCredit(manager, plan.id, credits);

    return booking.id;
  }

  // Postgres no permite FOR UPDATE sobre el lado nullable de un outer
  // join: relations: [...] siempre genera LEFT JOIN (independientemente
  // de nullable: false en la relación), así que combinarlo con
  // lock: pessimistic_write revienta con "FOR UPDATE cannot be applied
  // to the nullable side of an outer join". Se bloquea la fila de Class
  // sola (sin joins) y las relaciones se leen aparte, sin lock — son
  // datos inmutables (a qué horario/sucursal/tenant pertenece la clase),
  // no hace falta protegerlos con el mismo candado que availableClasses.
  private async lockBookableClass(
    manager: EntityManager,
    classId: string,
  ): Promise<Class> {
    const classRepo = manager.getRepository(Class);
    const lockedClass = await classRepo.findOne({
      where: { id: classId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!lockedClass || lockedClass.availableClasses <= 0) {
      throw new BadRequestException(
        '¡No hay cupos disponibles para esta clase! 😓',
      );
    }

    const classToBook = await classRepo.findOne({
      where: { id: classId },
      relations: [
        'schedule',
        'schedule.branch',
        'schedule.branch.tenant',
        'schedule.exerciseType',
      ],
    });
    this.assertBookingNotice(classToBook);
    return classToBook;
  }

  private assertBookingNotice({ classDate, schedule }: Class): void {
    const { timezone } = schedule.branch.tenant;

    if (!bookingAllowed(classDate, schedule.startHour, new Date(), timezone)) {
      throw new BadRequestException(
        'Debes reservar con más de 2 horas de anticipación.',
      );
    }
  }

  // El plan activo se busca en el tenant de la clase, no "cualquier
  // plan activo" del usuario — una persona puede tener un plan activo
  // en Curve y otro en un tenant distinto a la vez.
  private async lockActivePlan(
    manager: EntityManager,
    userId: string,
    tenantId: string,
  ): Promise<UsersPlan> {
    const plan = await manager.getRepository(UsersPlan).findOne({
      where: {
        user: { id: userId },
        status: UserPlanStatus.ACTIVE,
        tenant: { id: tenantId },
      },
      lock: { mode: 'pessimistic_write' },
    });

    if (!plan) {
      throw new BadRequestException(
        '¡No tienes un plan activo en esta empresa! 😓',
      );
    }
    return plan;
  }

  private async loadAvailableCredits(
    manager: EntityManager,
    planId: string,
    exerciseTypeId: string,
  ): Promise<PlanCredits> {
    const credits = await PlanCredits.load(manager, planId, exerciseTypeId);

    if (!credits.coversType) {
      throw new BadRequestException('¡Tu plan no cubre este tipo de clase! 😓');
    }
    if (!credits.hasAvailable) {
      throw new BadRequestException(
        '¡Ya alcanzaste el límite de clases de este tipo en tu plan! 😥',
      );
    }
    return credits;
  }

  private async assertNotBooked(
    manager: EntityManager,
    userId: string,
    classId: string,
  ): Promise<void> {
    const existing = await manager.getRepository(UserClass).findOne({
      where: {
        user: { id: userId },
        class: { id: classId },
        status: UserClassStatus.SCHEDULED,
      },
    });

    if (existing) {
      throw new BadRequestException(
        '¡Ya tienes una reserva activa para esta clase! 😅',
      );
    }
  }

  // COMPLETED solo cuando TODOS los tipos del plan están agotados, no
  // solo el que se acaba de reservar.
  private async consumeCredit(
    manager: EntityManager,
    planId: string,
    credits: PlanCredits,
  ): Promise<void> {
    await credits.consume();

    if (credits.allExhausted) {
      await manager
        .getRepository(UsersPlan)
        .update(planId, { status: UserPlanStatus.COMPLETED });
    }
  }
}
