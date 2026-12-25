import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { normalizeLogin } from "../users/login";
import { UserRole } from "../users/user-role.enum";
import {
  LoginAlreadyTakenError,
  USERS_REPOSITORY,
  UsersRepository,
} from "../users/users.repository";
import { hashPassword } from "./crypto";
import { LOGIN_PATTERN } from "./dto/account-fields";

const DEFAULT_ADMIN_NAME = "Администратор";

export type AdminBootstrapResult =
  "skipped" | "invalid" | "created" | "exists" | "conflict" | "failed";

/**
 * Создаёт аккаунт администратора при старте сервиса из `ADMIN_LOGIN`,
 * `ADMIN_PASSWORD` и `ADMIN_NAME` (по умолчанию «Администратор»).
 *
 * Без логина или пароля шаг пропускается. Существующий аккаунт с этим
 * логином не меняется: если он не админ, в лог пишется предупреждение и
 * права не повышаются. Ошибки БД (например, ещё не применены миграции)
 * логируются и не останавливают сервис.
 */
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    private readonly config: ConfigService,
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureAdmin();
  }

  /**
   * Выполняет создание администратора и сообщает итог. Никогда не бросает
   * исключений.
   */
  async ensureAdmin(): Promise<AdminBootstrapResult> {
    const rawLogin = this.config.get<string>("ADMIN_LOGIN")?.trim();
    const password = this.config.get<string>("ADMIN_PASSWORD");
    if (!rawLogin || !password) {
      this.logger.log(
        "ADMIN_LOGIN/ADMIN_PASSWORD не заданы — создание администратора пропущено",
      );
      return "skipped";
    }
    const login = normalizeLogin(rawLogin);
    if (login.length < 3 || login.length > 64 || !LOGIN_PATTERN.test(login)) {
      this.logger.error(
        "ADMIN_LOGIN не соответствует правилам логина — администратор не создан",
      );
      return "invalid";
    }
    if (password.length < 8 || password.length > 128) {
      this.logger.error(
        "ADMIN_PASSWORD должен быть длиной 8..128 символов — администратор не создан",
      );
      return "invalid";
    }
    const name =
      this.config.get<string>("ADMIN_NAME")?.trim().slice(0, 100) ||
      DEFAULT_ADMIN_NAME;

    try {
      const existing = await this.users.findByLogin(login);
      if (existing) {
        return this.reportExisting(existing.role, login);
      }
      await this.users.create({
        login,
        name,
        passwordHash: await hashPassword(password),
        role: UserRole.Admin,
      });
      this.logger.log(`Создан администратор "${login}"`);
      return "created";
    } catch (error) {
      if (error instanceof LoginAlreadyTakenError) {
        const existing = await this.users.findByLogin(login).catch(() => null);
        return existing ? this.reportExisting(existing.role, login) : "failed";
      }
      this.logger.error(
        `Не удалось создать администратора: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
      return "failed";
    }
  }

  private reportExisting(role: UserRole, login: string): AdminBootstrapResult {
    if (role === UserRole.Admin) {
      this.logger.log(`Администратор "${login}" уже существует`);
      return "exists";
    }
    this.logger.warn(
      `Логин "${login}" из ADMIN_LOGIN занят аккаунтом с ролью "${role}"; права не повышаются`,
    );
    return "conflict";
  }
}
