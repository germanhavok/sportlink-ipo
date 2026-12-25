import { Page, PageRequest } from "../common/pagination";
import { UserRole } from "./user-role.enum";
import { User } from "./user.entity";

export interface NewUser {
  login: string;
  name: string;
  passwordHash: string;
  role: UserRole;
}

export interface UserPatch {
  login?: string;
  name?: string;
}

export interface UserListFilter extends PageRequest {
  search?: string;
  role?: UserRole;
}

/**
 * Хранилище аккаунтов. Логины передаются уже нормализованными (нижний
 * регистр); поиск по логину не зависит от регистра, чтобы находить и
 * аккаунты, созданные до введения нормализации.
 */
export interface UsersRepository {
  findById(id: number): Promise<User | null>;
  findByLogin(login: string): Promise<User | null>;
  /** @throws LoginAlreadyTakenError при нарушении уникальности логина */
  create(data: NewUser): Promise<User>;
  /**
   * Меняет переданные поля; `null`, если аккаунта нет.
   * @throws LoginAlreadyTakenError при нарушении уникальности логина
   */
  update(id: number, patch: UserPatch): Promise<User | null>;
  list(filter: UserListFilter): Promise<Page<User>>;
}

export const USERS_REPOSITORY = Symbol("USERS_REPOSITORY");

/**
 * Логин уже занят — в том числе когда параллельная регистрация успела
 * вставить строку раньше (нарушение уникального индекса).
 */
export class LoginAlreadyTakenError extends Error {
  constructor(login: string) {
    super(`Логин "${login}" уже занят`);
    this.name = "LoginAlreadyTakenError";
  }
}
