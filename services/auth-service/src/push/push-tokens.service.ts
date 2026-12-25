import { Inject, Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { isUniqueViolation } from "../persistence/pg-errors";
import {
  TRANSACTION_RUNNER,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { PushTokenStatusDto, RegisterPushTokenDto } from "./push.dto";
import {
  PUSH_TOKENS_REPOSITORY,
  PushTokensRepository,
} from "./push-tokens.repository";

export const PUSH_TOKEN_CONFLICT_MESSAGE =
  "Токен одновременно регистрируется другой сессией, повторите запрос";

/** Управляет пуш-токеном текущей сессии входа. */
@Injectable()
export class PushTokensService {
  constructor(
    @Inject(PUSH_TOKENS_REPOSITORY)
    private readonly tokens: PushTokensRepository,
    @Inject(TRANSACTION_RUNNER)
    private readonly transactions: TransactionRunner,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(user: AuthenticatedUser): Promise<PushTokenStatusDto> {
    const found = await this.tokens.findBySession(user.sessionId);
    return { token: found?.token ?? null };
  }

  /**
   * Привязывает токен к текущей сессии. Тот же токен у другой сессии
   * (прежний вход в этом браузере) отвязывается.
   *
   * @throws ApiException 409, если тот же токен параллельно регистрирует другая сессия
   */
  async register(
    user: AuthenticatedUser,
    dto: RegisterPushTokenDto,
  ): Promise<void> {
    try {
      await this.transactions.run((tx) =>
        tx.pushTokens.upsert(
          { sessionId: user.sessionId, userId: user.id, token: dto.token },
          this.clock.now(),
        ),
      );
    } catch (error) {
      if (isUniqueViolation(error))
        throw ApiException.conflict(PUSH_TOKEN_CONFLICT_MESSAGE);
      throw error;
    }
  }

  /** Отключает пуши для текущей сессии; без токена ничего не делает. */
  remove(user: AuthenticatedUser): Promise<void> {
    return this.tokens.deleteBySession(user.sessionId);
  }
}
