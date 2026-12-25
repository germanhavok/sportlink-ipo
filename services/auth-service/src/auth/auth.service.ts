import { Inject, Injectable } from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import { ApiException } from "../common/api-exception";
import { Clock, CLOCK } from "../common/clock";
import { emptyToNull } from "../common/optional-text";
import { AUTH_CONFIG, AuthConfig } from "../config/auth.config";
import { OrganizationDto } from "../organizations/dto/organization.dto";
import { notifyOrganizationApplication } from "../organizations/notify-organization-application";
import {
  ORGANIZATIONS_REPOSITORY,
  OrganizationsRepository,
} from "../organizations/organizations.repository";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { resolveSportSelection } from "../sports/sport-selection";
import { normalizeLogin } from "../users/login";
import { UserRole } from "../users/user-role.enum";
import { User } from "../users/user.entity";
import {
  LoginAlreadyTakenError,
  USERS_REPOSITORY,
  UserPatch,
  UsersRepository,
} from "../users/users.repository";
import { AuthenticatedUser } from "./authenticated-user";
import { hashPassword, verifyPassword } from "./crypto";
import {
  LoginDto,
  MeDto,
  RegisterOrganizationDto,
  RegisterUserDto,
  TokenPairDto,
  UpdateMeDto,
} from "./dto/auth.dto";
import { JwtClaims, signJwt, verifyJwt } from "./jwt";
import { SESSIONS_REPOSITORY, SessionsRepository } from "./sessions.repository";

export const LOGIN_TAKEN_MESSAGE = "Логин уже занят";
export const INVALID_CREDENTIALS_MESSAGE = "Неверный логин или пароль";
export const INVALID_ACCESS_TOKEN_MESSAGE =
  "Недействительный или истёкший access-токен";
export const INVALID_REFRESH_TOKEN_MESSAGE =
  "Недействительный или истёкший refresh-токен";
export const SESSION_ENDED_MESSAGE = "Сессия завершена, войдите снова";

/**
 * Регистрация, вход, сессии и токены.
 *
 * Каждая регистрация и вход создают сессию в `auth_sessions`; оба токена
 * несут её id в `sid`. Обновление выдаёт новую пару в той же сессии и не
 * отзывает прежний refresh-токен, поэтому повторный и параллельный refresh
 * неистёкшим токеном допустимы. Выход отзывает сессию, после чего все её
 * токены дают 401.
 */
@Injectable()
export class AuthService {
  private dummyPasswordHash?: Promise<string>;

  constructor(
    @Inject(USERS_REPOSITORY) private readonly users: UsersRepository,
    @Inject(SESSIONS_REPOSITORY) private readonly sessions: SessionsRepository,
    @Inject(ORGANIZATIONS_REPOSITORY)
    private readonly organizations: OrganizationsRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Регистрирует пользователя с ролью `user` и открывает сессию.
   *
   * @throws ApiException 409, если логин занят (в том числе параллельной регистрацией)
   */
  async registerUser(dto: RegisterUserDto): Promise<TokenPairDto> {
    const login = normalizeLogin(dto.login);
    const passwordHash = await hashPassword(dto.password);
    return this.translateLoginConflict(() =>
      this.transactions.run(async (repositories) => {
        await this.assertLoginFree(repositories.users, login);
        const user = await repositories.users.create({
          login,
          name: dto.name,
          passwordHash,
          role: UserRole.User,
        });
        return this.startSession(repositories.sessions, user);
      }),
    );
  }

  /**
   * Регистрирует аккаунт организации и профиль-заявку в статусе `pending`
   * одной транзакцией: аккаунт, виды спорта (с созданием новых из
   * `newSportNames`), профиль, сессия и уведомления администраторам создаются вместе или не создаются вовсе.
   *
   * @throws ApiException 409, если логин занят; 400, если вид спорта не найден или их не 1..20
   */
  async registerOrganization(
    dto: RegisterOrganizationDto,
  ): Promise<TokenPairDto> {
    const login = normalizeLogin(dto.login);
    const passwordHash = await hashPassword(dto.password);
    const profile = dto.organization;
    return this.translateLoginConflict(() =>
      this.transactions.run(async (repositories) => {
        await this.assertLoginFree(repositories.users, login);
        const user = await repositories.users.create({
          login,
          name: dto.name,
          passwordHash,
          role: UserRole.Organization,
        });
        const sportIds = await resolveSportSelection(
          repositories.sports,
          {
            sportIds: profile.sportIds ?? [],
            newSportNames: profile.newSportNames ?? [],
          },
          user.id,
        );
        const organization = await repositories.organizations.create({
          accountId: user.id,
          name: profile.name,
          description: profile.description,
          city: emptyToNull(profile.city),
          contactEmail: emptyToNull(profile.contactEmail),
          contactPhone: emptyToNull(profile.contactPhone),
          website: emptyToNull(profile.website),
          sportIds,
        });
        await notifyOrganizationApplication(
          repositories,
          organization,
          this.clock.now(),
        );
        return this.startSession(repositories.sessions, user);
      }),
    );
  }

  /**
   * Проверяет логин и пароль и открывает новую сессию. Для неизвестного
   * логина пароль всё равно хешируется, чтобы время ответа не выдавало,
   * существует ли аккаунт.
   *
   * @throws ApiException 401 при неверном логине или пароле
   */
  async login(dto: LoginDto): Promise<TokenPairDto> {
    const user = await this.users.findByLogin(normalizeLogin(dto.login));
    const passwordMatches = user
      ? await verifyPassword(dto.password, user.passwordHash)
      : await verifyPassword(
          dto.password,
          await this.getDummyPasswordHash(),
        ).then(() => false);
    if (!user || !passwordMatches) {
      throw ApiException.unauthorized(INVALID_CREDENTIALS_MESSAGE);
    }
    return this.startSession(this.sessions, user);
  }

  /**
   * Выдаёт новую пару токенов в той же сессии и продлевает её срок до
   * срока нового refresh-токена.
   *
   * @throws ApiException 401, если токен недействителен, сессия отозвана или истекла, аккаунт удалён
   */
  async refresh(refreshToken: string): Promise<TokenPairDto> {
    const now = this.clock.now();
    const claims = verifyJwt(
      this.config.jwtSecret,
      refreshToken,
      "refresh",
      now,
    );
    if (!claims) {
      throw ApiException.unauthorized(INVALID_REFRESH_TOKEN_MESSAGE);
    }
    const user = await this.loadSessionUser(claims, now);
    const tokens = this.issueTokens(user, claims.sid, now);
    await this.sessions.markUsed(claims.sid, now, this.sessionExpiry(now));
    return tokens;
  }

  /**
   * Проверяет access-токен: подпись, тип, срок, активность сессии и
   * существование аккаунта. Роль берётся из БД, а не из токена.
   *
   * @throws ApiException 401, если токен или сессия недействительны
   */
  async authenticateAccess(accessToken: string): Promise<AuthenticatedUser> {
    const now = this.clock.now();
    const claims = verifyJwt(this.config.jwtSecret, accessToken, "access", now);
    if (!claims) {
      throw ApiException.unauthorized(INVALID_ACCESS_TOKEN_MESSAGE);
    }
    const user = await this.loadSessionUser(claims, now);
    return { id: user.id, role: user.role, sessionId: claims.sid };
  }

  /**
   * Отзывает сессию текущего access-токена и в той же транзакции отключает
   * её пуш-токен, чтобы браузер перестал получать пуши аккаунта.
   */
  async logout(user: AuthenticatedUser): Promise<void> {
    const now = this.clock.now();
    await this.transactions.run(async (tx) => {
      await tx.sessions.revoke(user.sessionId, now);
      await tx.pushTokens.deleteBySession(user.sessionId);
    });
  }

  /**
   * Возвращает текущий аккаунт; для роли `organization` — вместе с профилем
   * организации.
   *
   * @throws ApiException 401, если аккаунт уже удалён
   */
  async me(user: AuthenticatedUser): Promise<MeDto> {
    const account = await this.users.findById(user.id);
    if (!account) {
      throw ApiException.unauthorized(SESSION_ENDED_MESSAGE);
    }
    const organization =
      account.role === UserRole.Organization
        ? await this.organizations.findByAccountId(account.id)
        : null;
    return {
      id: account.id,
      login: account.login,
      name: account.name,
      role: account.role,
      createdAt: account.createdAt.toISOString(),
      organization: organization
        ? OrganizationDto.fromEntity(organization)
        : null,
    };
  }

  /**
   * Меняет имя и/или логин своего аккаунта и возвращает его в виде `me`.
   *
   * @throws ApiException 409, если логин занят другим аккаунтом; 401, если аккаунт уже удалён
   */
  async updateMe(user: AuthenticatedUser, dto: UpdateMeDto): Promise<MeDto> {
    const patch: UserPatch = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.login !== undefined) {
      const login = normalizeLogin(dto.login);
      const owner = await this.users.findByLogin(login);
      if (owner && owner.id !== user.id) {
        throw ApiException.conflict(LOGIN_TAKEN_MESSAGE);
      }
      patch.login = login;
    }
    if (Object.keys(patch).length > 0) {
      const updated = await this.translateLoginConflict(() =>
        this.users.update(user.id, patch),
      );
      if (!updated) throw ApiException.unauthorized(SESSION_ENDED_MESSAGE);
    }
    return this.me(user);
  }

  private async translateLoginConflict<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof LoginAlreadyTakenError) {
        throw ApiException.conflict(LOGIN_TAKEN_MESSAGE);
      }
      throw error;
    }
  }

  private async assertLoginFree(
    users: UsersRepository,
    login: string,
  ): Promise<void> {
    if (await users.findByLogin(login)) {
      throw new LoginAlreadyTakenError(login);
    }
  }

  private async loadSessionUser(claims: JwtClaims, now: Date): Promise<User> {
    const userId = Number(claims.sub);
    const session = await this.sessions.findById(claims.sid);
    if (
      !session ||
      session.userId !== userId ||
      session.revokedAt ||
      session.expiresAt.getTime() <= now.getTime()
    ) {
      throw ApiException.unauthorized(SESSION_ENDED_MESSAGE);
    }
    const user = await this.users.findById(userId);
    if (!user) {
      throw ApiException.unauthorized(SESSION_ENDED_MESSAGE);
    }
    return user;
  }

  private async startSession(
    sessions: SessionsRepository,
    user: User,
  ): Promise<TokenPairDto> {
    const now = this.clock.now();
    const sessionId = randomUUID();
    await sessions.create({
      id: sessionId,
      userId: user.id,
      createdAt: now,
      expiresAt: this.sessionExpiry(now),
    });
    return this.issueTokens(user, sessionId, now);
  }

  private issueTokens(user: User, sessionId: string, now: Date): TokenPairDto {
    const subject = { sub: String(user.id), role: user.role, sid: sessionId };
    return {
      access_token: signJwt(
        this.config.jwtSecret,
        { ...subject, typ: "access" },
        this.config.accessTtlSeconds,
        now,
      ),
      refresh_token: signJwt(
        this.config.jwtSecret,
        { ...subject, typ: "refresh" },
        this.config.refreshTtlSeconds,
        now,
      ),
    };
  }

  private sessionExpiry(now: Date): Date {
    return new Date(now.getTime() + this.config.refreshTtlSeconds * 1000);
  }

  private getDummyPasswordHash(): Promise<string> {
    this.dummyPasswordHash ??= hashPassword(randomBytes(32).toString("hex"));
    return this.dummyPasswordHash;
  }
}
