import { EntityManager, Repository } from "typeorm";
import { Page, pageOffset } from "../common/pagination";
import { escapeLike } from "../common/search";
import { isUniqueViolation } from "../persistence/pg-errors";
import { User } from "./user.entity";
import {
  LoginAlreadyTakenError,
  NewUser,
  UserListFilter,
  UserPatch,
  UsersRepository,
} from "./users.repository";

/**
 * Реализация `UsersRepository` на TypeORM поверх переданного `EntityManager`
 * (общего или транзакционного).
 */
export class TypeOrmUsersRepository implements UsersRepository {
  constructor(private readonly manager: EntityManager) {}

  private get repository(): Repository<User> {
    return this.manager.getRepository(User);
  }

  findById(id: number): Promise<User | null> {
    return this.repository.findOneBy({ id });
  }

  async findByLogin(login: string): Promise<User | null> {
    const normalized = login.toLowerCase();
    const candidates = await this.repository
      .createQueryBuilder("u")
      .where("lower(u.login) = :login", { login: normalized })
      .orderBy("u.id", "ASC")
      .getMany();
    return (
      candidates.find((user) => user.login === normalized) ??
      candidates[0] ??
      null
    );
  }

  async create(data: NewUser): Promise<User> {
    try {
      return await this.repository.save(this.repository.create(data));
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new LoginAlreadyTakenError(data.login);
      }
      throw error;
    }
  }

  async update(id: number, patch: UserPatch): Promise<User | null> {
    const user = await this.repository.findOneBy({ id });
    if (!user) return null;
    Object.assign(user, patch);
    try {
      return await this.repository.save(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new LoginAlreadyTakenError(patch.login ?? user.login);
      }
      throw error;
    }
  }

  async list(filter: UserListFilter): Promise<Page<User>> {
    const query = this.repository.createQueryBuilder("u");
    if (filter.search) {
      query.andWhere("(u.login ILIKE :search OR u.name ILIKE :search)", {
        search: `%${escapeLike(filter.search)}%`,
      });
    }
    if (filter.role) {
      query.andWhere("u.role = :role", { role: filter.role });
    }
    const [items, total] = await query
      .orderBy("u.createdAt", "DESC")
      .addOrderBy("u.id", "DESC")
      .skip(pageOffset(filter))
      .take(filter.limit)
      .getManyAndCount();
    return { items, total };
  }
}
