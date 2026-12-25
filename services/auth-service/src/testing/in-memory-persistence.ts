import { EVENT_REMINDERS_REPOSITORY } from "../event-reminders/event-reminders.repository";
import { InMemoryEventRemindersRepository } from "./in-memory-event-reminders.repository";
import { SpecialGroup } from "../special-groups/special-group.entity";
import {
  SPECIAL_GROUPS_REPOSITORY,
  SpecialGroupsRepository,
} from "../special-groups/special-groups.repository";
import { InMemorySpecialGroupsRepository } from "./in-memory-special-groups.repository";
import { AuthorPost } from "../social/post.entity";
import { AuthorSubscription } from "../social/subscription.entity";
import {
  POSTS_REPOSITORY,
  SUBSCRIPTIONS_REPOSITORY,
  POST_MODERATION_REPOSITORY,
} from "../social/social.repository";
import { InMemoryPostsRepository } from "../posts/in-memory-posts.repository";
import { InMemorySubscriptionsRepository } from "../subscriptions/in-memory-subscriptions.repository";
import { InMemoryPostModerationRepository } from "../post-moderation/in-memory-post-moderation.repository";
import {
  AUTHORS_REPOSITORY,
  AuthorsRepository,
} from "../social/authors.repository";
import { InMemoryAuthorsRepository } from "../social/in-memory-authors.repository";
import { SportTerm } from "../sports/sport-term.entity";
import {
  SPORT_TERMS_REPOSITORY,
  SportTermsRepository,
} from "../sports/sport-terms.repository";
import {
  InMemoryNotificationsRepository,
  NotificationsStore,
} from "../notifications/in-memory-notifications.repository";
import { NOTIFICATIONS_REPOSITORY } from "../notifications/notifications.repository";
import {
  InMemoryInvitesRepository,
  InvitesStore,
} from "../invites/in-memory-invites.repository";
import { INVITES_REPOSITORY } from "../invites/invites.repository";
import { EventComment } from "../comments/event-comment.entity";
import {
  InMemoryParticipationsRepository,
  ParticipationStore,
} from "./in-memory-participations.repository";
import { PARTICIPATIONS_REPOSITORY } from "../participations/participations.repository";
import { ActivityFormat } from "../events/activity-format";
import { EventDuplication } from "../events/event-duplication.entity";
import { EVENTS_REPOSITORY } from "../events/events.repository";
import {
  InMemoryEventsRepository,
  StoredEvent,
} from "./in-memory-events.repository";
import {
  COMMENTS_REPOSITORY,
  CommentsRepository,
} from "../comments/comments.repository";
import { InMemoryCommentsRepository } from "../comments/in-memory-comments.repository";
import { InMemoryProfilesRepository } from "./in-memory-profiles.repository";
import { PROFILES_REPOSITORY } from "../profiles/profiles.repository";
import { UserProfile } from "../profiles/user-profile.entity";
import { UserSportInterest } from "../profiles/user-sport-interest.entity";
import { ApiException } from "../common/api-exception";
import { assertResourceVersion } from "../common/resource-version";
import { DynamicModule, Global, Module } from "@nestjs/common";
import { AuthSession } from "../auth/auth-session.entity";
import {
  NewAuthSession,
  SESSIONS_REPOSITORY,
  SessionsRepository,
} from "../auth/sessions.repository";
import { Clock } from "../common/clock";
import { Page, pageOffset } from "../common/pagination";
import { OrganizationStatus } from "../organizations/organization-status.enum";
import { Organization } from "../organizations/organization.entity";
import {
  AdminOrganizationFilter,
  NewOrganization,
  OrganizationChanges,
  ORGANIZATIONS_REPOSITORY,
  OrganizationsRepository,
  PublicOrganizationFilter,
} from "../organizations/organizations.repository";
import {
  runAfterCommit,
  TRANSACTION_RUNNER,
  TransactionalRepositories,
  TransactionRunner,
} from "../persistence/transaction-runner";
import { PushToken } from "../push/push-token.entity";
import { PUSH_TOKENS_REPOSITORY } from "../push/push-tokens.repository";
import { InMemoryPushTokensRepository } from "./in-memory-push-tokens.repository";
import { Sport } from "../sports/sport.entity";
import { cleanSportName, normalizeSportName } from "../sports/sport-name";
import {
  FindOrCreateSportResult,
  NewSport,
  SPORTS_REPOSITORY,
  SportsRepository,
  SportChanges,
  AdminCustomSportsFilter,
} from "../sports/sports.repository";
import { mergeSportTemplate } from "../sports/sport-template";
import { AdminCustomSportDto } from "../sports/dto/admin-custom-sport.dto";
import { User } from "../users/user.entity";
import {
  LoginAlreadyTakenError,
  NewUser,
  USERS_REPOSITORY,
  UserListFilter,
  UserPatch,
  UsersRepository,
} from "../users/users.repository";

import {
  EventBanStore,
  InMemoryEventBansRepository,
} from "./in-memory-event-bans.repository";
import { EventFeedback } from "../recommendations/event-feedback.entity";
import {
  FEEDBACK_REPOSITORY,
  FeedbackRepository,
} from "../recommendations/feedback.repository";
import { InMemoryFeedbackRepository } from "../recommendations/in-memory-feedback.repository";
import { InMemoryRecommendationsRepository } from "../recommendations/in-memory-recommendations.repository";
import {
  RECOMMENDATIONS_REPOSITORY,
  RecommendationsRepository,
} from "../recommendations/recommendations.repository";
import {
  CANDIDATES_REPOSITORY,
  CandidatesRepository,
} from "../recommendations/candidates.repository";
import { InMemoryCandidatesRepository } from "../recommendations/in-memory-candidates.repository";

interface StoredOrganization {
  id: number;
  accountId: number;
  name: string;
  description: string;
  city: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  status: OrganizationStatus;
  rejectionReason: string | null;
  reviewedByUserId: number | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  sportIds: number[];
}

interface StoreState
  extends ParticipationStore, NotificationsStore, InvitesStore, EventBanStore {
  specialGroups: SpecialGroup[];
  specialGroupsSequence: number;
  posts: AuthorPost[];
  postSequence: number;
  subscriptions: AuthorSubscription[];
  comments: EventComment[];
  commentSequence: number;
  users: User[];
  sports: Sport[];
  sportTerms: SportTerm[];
  sportTermSequence: number;
  organizations: StoredOrganization[];
  sessions: AuthSession[];
  events: StoredEvent[];
  eventDuplications: EventDuplication[];
  userProfiles: UserProfile[];
  userSportInterests: UserSportInterest[];
  eventFeedback: EventFeedback[];
  eventFeedbackSequence: number;
  pushTokens: PushToken[];
  sequences: {
    users: number;
    sports: number;
    organizations: number;
    events: number;
    teams: number;
    roleSlots: number;
  };
}

function emptyState(): StoreState {
  return {
    specialGroups: [],
    specialGroupsSequence: 0,
    posts: [],
    postSequence: 0,
    subscriptions: [],
    invites: [],
    inviteSequence: 0,
    eventBans: [],
    notifications: [],
    notificationSequence: 0,
    comments: [],
    commentSequence: 0,
    participations: [],
    participationSequence: 0,
    users: [],
    sports: [],
    sportTerms: [],
    sportTermSequence: 0,
    organizations: [],
    sessions: [],
    events: [],
    eventDuplications: [],
    userProfiles: [],
    userSportInterests: [],
    eventFeedback: [],
    eventFeedbackSequence: 0,
    pushTokens: [],
    sequences: {
      users: 0,
      sports: 0,
      organizations: 0,
      events: 0,
      teams: 0,
      roleSlots: 0,
    },
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function paginate<T>(
  items: T[],
  filter: { page: number; limit: number },
): Page<T> {
  const offset = pageOffset(filter);
  return {
    items: items.slice(offset, offset + filter.limit),
    total: items.length,
  };
}

function includesInsensitive(value: string, search: string): boolean {
  return value.toLowerCase().includes(search.toLowerCase());
}

/**
 * Хранилище в памяти для тестов: повторяет контракты репозиториев
 * (уникальность логина и нормализованного названия, сортировки, пагинацию,
 * откат транзакции), но без SQL и блокировок.
 */
export class InMemoryStore {
  state: StoreState = emptyState();
  simulateLoginRaceOnce = false;
  private pending: Promise<void> = Promise.resolve();

  /** Сериализует транзакции, чтобы их откат не затёр конкурентную запись. */
  async exclusive<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.pending;
    let release!: () => void;
    this.pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }

  constructor(readonly clock: Clock) {}

  snapshot(): StoreState {
    return clone(this.state);
  }

  restore(snapshot: StoreState): void {
    this.state = snapshot;
  }

  seedSports(names: readonly string[], isSystem = true): Sport[] {
    return names.map((name) => {
      const sport: Sport = {
        id: ++this.state.sequences.sports,
        name,
        normalizedName: normalizeSportName(name),
        isSystem,
        isAdminDefined: isSystem,
        isPopular: false,
        createdByUserId: null,
        defaultFormat: ActivityFormat.OpenGroup,
        version: 1,
        createdAt: this.clock.now(),
      };
      this.state.sports.push(sport);
      return clone(sport);
    });
  }
}

class InMemoryUsersRepository implements UsersRepository {
  constructor(private readonly store: InMemoryStore) {}

  async findById(id: number): Promise<User | null> {
    const user = this.store.state.users.find(
      (candidate) => candidate.id === id,
    );
    return user ? clone(user) : null;
  }

  async findByLogin(login: string): Promise<User | null> {
    const normalized = login.toLowerCase();
    const candidates = this.store.state.users.filter(
      (user) => user.login.toLowerCase() === normalized,
    );
    const user =
      candidates.find((candidate) => candidate.login === normalized) ??
      candidates[0];
    return user ? clone(user) : null;
  }

  async create(data: NewUser): Promise<User> {
    if (this.store.simulateLoginRaceOnce) {
      this.store.simulateLoginRaceOnce = false;
      throw new LoginAlreadyTakenError(data.login);
    }
    if (this.store.state.users.some((user) => user.login === data.login)) {
      throw new LoginAlreadyTakenError(data.login);
    }
    const now = this.store.clock.now();
    const user: User = {
      id: ++this.store.state.sequences.users,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    this.store.state.users.push(user);
    return clone(user);
  }

  async update(id: number, patch: UserPatch): Promise<User | null> {
    const user = this.store.state.users.find(
      (candidate) => candidate.id === id,
    );
    if (!user) return null;
    if (
      patch.login !== undefined &&
      this.store.state.users.some(
        (other) => other.id !== id && other.login === patch.login,
      )
    ) {
      throw new LoginAlreadyTakenError(patch.login);
    }
    Object.assign(user, patch, { updatedAt: this.store.clock.now() });
    return clone(user);
  }

  async list(filter: UserListFilter): Promise<Page<User>> {
    const items = this.store.state.users
      .filter((user) => !filter.role || user.role === filter.role)
      .filter(
        (user) =>
          !filter.search ||
          includesInsensitive(user.login, filter.search) ||
          includesInsensitive(user.name, filter.search),
      )
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      );
    return paginate(clone(items), filter);
  }
}

/** Повторяет разделение справочника и вариантов в транзакционном хранилище тестов. */
class InMemorySportsRepository implements SportsRepository {
  constructor(private readonly store: InMemoryStore) {}

  async listCatalog(normalizedSearch?: string): Promise<Sport[]> {
    return this.listByKind(true, normalizedSearch);
  }

  async listCustom(normalizedSearch?: string): Promise<Sport[]> {
    return this.listByKind(false, normalizedSearch);
  }

  private listByKind(
    isAdminDefined: boolean,
    normalizedSearch?: string,
  ): Sport[] {
    const items = this.store.state.sports
      .filter((s) => s.isAdminDefined === isAdminDefined)
      .filter(
        (sport) =>
          !normalizedSearch || sport.normalizedName.includes(normalizedSearch),
      )
      .sort(
        (a, b) =>
          Number(b.isSystem) - Number(a.isSystem) ||
          a.name.localeCompare(b.name, "ru") ||
          a.id - b.id,
      );
    return clone(items);
  }

  /** Возвращает только официальный вид, скрывая пользовательские варианты. */
  async findCatalogById(id: number): Promise<Sport | null> {
    const sport = this.store.state.sports.find(
      (s) => s.id === id && s.isAdminDefined,
    );
    return sport ? clone(sport) : null;
  }

  /** Возвращает любой вид для связей мероприятий и организаций. */
  async findById(id: number): Promise<Sport | null> {
    const sport = this.store.state.sports.find((s) => s.id === id);
    return sport ? clone(sport) : null;
  }

  async findOrCreateCatalog(data: NewSport): Promise<FindOrCreateSportResult> {
    return this.insertOrRead(data, true);
  }

  /** Дедуплицирует вариант и предпочитает существующий официальный вид. */
  async findOrCreateCustom(name: string, userId: number): Promise<Sport> {
    return this.insertOrRead(
      {
        name: cleanSportName(name),
        normalizedName: normalizeSportName(name),
        createdByUserId: userId,
      },
      false,
    ).sport;
  }

  private insertOrRead(
    data: NewSport,
    isAdminDefined: boolean,
  ): FindOrCreateSportResult {
    const existing = this.store.state.sports.find(
      (s) => s.normalizedName === data.normalizedName,
    );
    if (existing) {
      if (isAdminDefined && !existing.isAdminDefined)
        throw ApiException.conflict(
          "Такое название уже предложено пользователями — примите его в справочник в очереди предложенных",
        );
      return { sport: clone(existing), created: false };
    }
    const sport: Sport = {
      id: ++this.store.state.sequences.sports,
      name: data.name,
      normalizedName: data.normalizedName,
      isSystem: false,
      isAdminDefined,
      isPopular: false,
      createdByUserId: data.createdByUserId,
      defaultFormat: data.defaultFormat ?? ActivityFormat.OpenGroup,
      ...(isAdminDefined
        ? { template: mergeSportTemplate(undefined, data.template) }
        : {}),
      version: 1,
      createdAt: this.store.clock.now(),
    };
    this.store.state.sports.push(sport);
    return { sport: clone(sport), created: true };
  }

  async updateVersioned(
    id: number,
    version: number,
    changes: SportChanges,
  ): Promise<Sport> {
    const sport = this.store.state.sports.find(
      (item) => item.id === id && item.isAdminDefined,
    );
    if (!sport) throw ApiException.notFound("Вид спорта не найден");
    assertResourceVersion(sport.version, version);
    if (
      changes.normalizedName !== undefined &&
      this.store.state.sports.some(
        (item) =>
          item.id !== id && item.normalizedName === changes.normalizedName,
      )
    )
      throw ApiException.conflict(
        "Вид спорта с таким названием уже существует",
      );
    const { template, ...fields } = changes;
    const merged =
      template === undefined
        ? sport.template
        : mergeSportTemplate(sport.template, template);
    Object.assign(sport, fields, {
      template: merged,
      version: sport.version + 1,
    });
    return clone(sport);
  }

  /** Возвращает очередь с теми же счётчиками и порядком, что и PostgreSQL. */
  async listCustomForAdmin(
    filter: AdminCustomSportsFilter,
  ): Promise<Page<AdminCustomSportDto>> {
    const items = this.store.state.sports
      .filter(
        (sport) =>
          !sport.isAdminDefined &&
          (!filter.search || sport.normalizedName.includes(filter.search)),
      )
      .sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
      )
      .map((sport) => {
        const author = this.store.state.users.find(
          (user) => user.id === sport.createdByUserId,
        );
        return {
          id: sport.id,
          name: sport.name,
          normalizedName: sport.normalizedName,
          createdBy: author ? { id: author.id, name: author.name } : null,
          createdAt: sport.createdAt.toISOString(),
          eventsCount: this.store.state.events.filter(
            (event) => event.sportId === sport.id,
          ).length,
          organizationsCount: this.store.state.organizations.filter((org) =>
            org.sportIds.includes(sport.id),
          ).length,
        };
      });
    return paginate(clone(items), filter);
  }

  /** Проверяет все изменения до сохранения официального вида в тестовом хранилище. */
  async convertCustom(id: number, changes: SportChanges): Promise<Sport> {
    const sport = this.store.state.sports.find((item) => item.id === id);
    if (!sport) throw ApiException.notFound("Вид спорта не найден");
    if (sport.isAdminDefined)
      throw ApiException.badRequest("Вид спорта уже официальный");
    if (
      changes.normalizedName &&
      this.store.state.sports.some(
        (item) =>
          item.id !== id && item.normalizedName === changes.normalizedName,
      )
    )
      throw ApiException.conflict(
        "Вид спорта с таким названием уже существует",
      );
    const { template, ...fields } = changes;
    const merged = mergeSportTemplate(undefined, template);
    Object.assign(sport, fields, {
      template: merged,
      isAdminDefined: true,
      isPopular: false,
      version: sport.version + 1,
    });
    return clone(sport);
  }

  /** Заменяет ссылки без дубликатов и удаляет вариант после проверки обоих видов. */
  async linkCustom(id: number, sportId: number): Promise<void> {
    const source = this.store.state.sports.find((sport) => sport.id === id);
    const target = this.store.state.sports.find(
      (sport) => sport.id === sportId,
    );
    if (!source || !target) throw ApiException.notFound("Вид спорта не найден");
    if (source.isAdminDefined || !target.isAdminDefined)
      throw ApiException.badRequest(
        "Привязать можно только свой вариант к официальному виду спорта",
      );
    for (const event of this.store.state.events)
      if (event.sportId === id) event.sportId = sportId;
    for (const org of this.store.state.organizations)
      org.sportIds = [
        ...new Set(
          org.sportIds.map((value) => (value === id ? sportId : value)),
        ),
      ];
    this.store.state.sports = this.store.state.sports.filter(
      (sport) => sport.id !== id,
    );
  }

  async deleteVersioned(id: number, version: number): Promise<void> {
    const sport = this.store.state.sports.find(
      (item) => item.id === id && item.isAdminDefined,
    );
    if (!sport) throw ApiException.notFound("Вид спорта не найден");
    assertResourceVersion(sport.version, version);
    if (
      this.store.state.organizations.some((item) =>
        item.sportIds.includes(id),
      ) ||
      this.store.state.events.some((item) => item.sportId === id)
    )
      throw ApiException.conflict(
        "Вид спорта используется организацией или мероприятием",
      );
    this.store.state.sports = this.store.state.sports.filter(
      (item) => item.id !== id,
    );
    this.store.state.userSportInterests =
      this.store.state.userSportInterests.filter((item) => item.sportId !== id);
  }
}

class InMemoryOrganizationsRepository implements OrganizationsRepository {
  constructor(private readonly store: InMemoryStore) {}

  async findById(id: number): Promise<Organization | null> {
    const stored = this.store.state.organizations.find(
      (organization) => organization.id === id,
    );
    return stored ? this.hydrate(stored) : null;
  }

  async findByAccountId(accountId: number): Promise<Organization | null> {
    const stored = this.store.state.organizations.find(
      (organization) => organization.accountId === accountId,
    );
    return stored ? this.hydrate(stored) : null;
  }

  async create(data: NewOrganization): Promise<Organization> {
    if (
      this.store.state.organizations.some(
        (organization) => organization.accountId === data.accountId,
      )
    ) {
      throw new Error(`organizations_account_id_key: ${data.accountId}`);
    }
    this.assertUserExists(data.accountId);
    this.assertSportsExist(data.sportIds);
    const now = this.store.clock.now();
    const stored: StoredOrganization = {
      id: ++this.store.state.sequences.organizations,
      ...data,
      sportIds: [...data.sportIds],
      status: OrganizationStatus.Pending,
      rejectionReason: null,
      reviewedByUserId: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.state.organizations.push(stored);
    return this.hydrate(stored);
  }

  async update(
    id: number,
    changes: OrganizationChanges,
  ): Promise<Organization> {
    const stored = this.store.state.organizations.find(
      (organization) => organization.id === id,
    );
    if (!stored) {
      throw new Error(`Организация ${id} не найдена`);
    }
    const { sportIds, ...fields } = changes;
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined) {
        Object.assign(stored, { [key]: value });
      }
    }
    if (sportIds) {
      this.assertSportsExist(sportIds);
      stored.sportIds = [...sportIds];
    }
    stored.updatedAt = this.store.clock.now();
    return this.hydrate(stored);
  }

  async listPublic(
    filter: PublicOrganizationFilter,
  ): Promise<Page<Organization>> {
    const items = this.store.state.organizations
      .filter(
        (organization) => organization.status === OrganizationStatus.Approved,
      )
      .filter(
        (organization) =>
          !filter.search ||
          includesInsensitive(organization.name, filter.search),
      )
      .filter(
        (organization) =>
          filter.sportId === undefined ||
          organization.sportIds.includes(filter.sportId),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "ru") || a.id - b.id);
    const page = paginate(items, filter);
    return {
      items: page.items.map((item) => this.hydrate(item)),
      total: page.total,
    };
  }

  async listForAdmin(
    filter: AdminOrganizationFilter,
  ): Promise<Page<Organization>> {
    const pendingFirst = (organization: StoredOrganization) =>
      organization.status === OrganizationStatus.Pending ? 0 : 1;
    const items = this.store.state.organizations
      .filter(
        (organization) =>
          !filter.status || organization.status === filter.status,
      )
      .filter(
        (organization) =>
          !filter.search ||
          includesInsensitive(organization.name, filter.search),
      )
      .sort(
        (a, b) =>
          pendingFirst(a) - pendingFirst(b) ||
          b.createdAt.getTime() - a.createdAt.getTime() ||
          b.id - a.id,
      );
    const page = paginate(items, filter);
    return {
      items: page.items.map((item) => this.hydrate(item)),
      total: page.total,
    };
  }

  private hydrate(stored: StoredOrganization): Organization {
    const { sportIds, ...fields } = clone(stored);
    const account = this.store.state.users.find(
      (user) => user.id === stored.accountId,
    );
    if (!account) {
      throw new Error(
        `Аккаунт ${stored.accountId} организации ${stored.id} не найден`,
      );
    }
    const reviewedBy =
      stored.reviewedByUserId === null
        ? null
        : (this.store.state.users.find(
            (user) => user.id === stored.reviewedByUserId,
          ) ?? null);
    return {
      ...fields,
      account: clone(account),
      reviewedBy: reviewedBy ? clone(reviewedBy) : null,
      sports: clone(
        this.store.state.sports.filter((sport) => sportIds.includes(sport.id)),
      ),
    };
  }

  private assertUserExists(userId: number): void {
    if (!this.store.state.users.some((user) => user.id === userId)) {
      throw new Error(`FK: пользователь ${userId} не найден`);
    }
  }

  private assertSportsExist(sportIds: readonly number[]): void {
    for (const sportId of sportIds) {
      if (!this.store.state.sports.some((sport) => sport.id === sportId)) {
        throw new Error(`FK: вид спорта ${sportId} не найден`);
      }
    }
  }
}

class InMemorySessionsRepository implements SessionsRepository {
  constructor(private readonly store: InMemoryStore) {}

  async create(data: NewAuthSession): Promise<AuthSession> {
    const session: AuthSession = {
      id: data.id,
      userId: data.userId,
      createdAt: data.createdAt,
      lastUsedAt: data.createdAt,
      expiresAt: data.expiresAt,
      revokedAt: null,
    };
    this.store.state.sessions.push(session);
    return clone(session);
  }

  async findById(id: string): Promise<AuthSession | null> {
    const session = this.store.state.sessions.find(
      (candidate) => candidate.id === id,
    );
    if (
      !session ||
      !this.store.state.users.some((user) => user.id === session.userId)
    ) {
      return null;
    }
    return clone(session);
  }

  async markUsed(id: string, usedAt: Date, expiresAt: Date): Promise<void> {
    const session = this.store.state.sessions.find(
      (candidate) => candidate.id === id,
    );
    if (session) {
      session.lastUsedAt = usedAt;
      session.expiresAt = expiresAt;
    }
  }

  async revoke(id: string, revokedAt: Date): Promise<void> {
    const session = this.store.state.sessions.find(
      (candidate) => candidate.id === id,
    );
    if (session && !session.revokedAt) {
      session.revokedAt = revokedAt;
    }
  }
}

class InMemoryTransactionRunner implements TransactionRunner {
  constructor(
    private readonly store: InMemoryStore,
    private readonly repositories: TransactionalRepositories,
  ) {}

  async run<T>(
    work: (repositories: TransactionalRepositories) => Promise<T>,
  ): Promise<T> {
    const callbacks: (() => void)[] = [];
    const result = await this.store.exclusive(async () => {
      const snapshot = this.store.snapshot();
      try {
        return await work({
          ...this.repositories,
          events: new InMemoryEventsRepository(this.store, true),
          afterCommit: (callback) => callbacks.push(callback),
        });
      } catch (error) {
        this.store.restore(snapshot);
        throw error;
      }
    });
    runAfterCommit(callbacks);
    return result;
  }
}

/** Термины в тестовом хранилище с той же областью видимости, что в PostgreSQL. */
class InMemorySportTermsRepository implements SportTermsRepository {
  constructor(private readonly store: InMemoryStore) {}
  private checkSport(sportId: number): void {
    if (
      !this.store.state.sports.some(
        (sport) => sport.id === sportId && sport.isAdminDefined,
      )
    )
      throw ApiException.notFound("Вид спорта не найден");
  }
  async list(sportId: number): Promise<SportTerm[]> {
    this.checkSport(sportId);
    return clone(
      this.store.state.sportTerms
        .filter((term) => term.sportId === sportId)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
    );
  }
  async create(
    sportId: number,
    name: string,
    text: string,
    sortOrder = 0,
  ): Promise<SportTerm> {
    this.checkSport(sportId);
    if (
      this.store.state.sportTerms.some(
        (term) =>
          term.sportId === sportId &&
          term.name.toLocaleLowerCase("ru") === name.toLocaleLowerCase("ru"),
      )
    )
      throw ApiException.conflict("Термин с таким названием уже существует");
    const term = {
      id: ++this.store.state.sportTermSequence,
      sportId,
      name,
      text,
      sortOrder,
    };
    this.store.state.sportTerms.push(term);
    return clone(term);
  }
  async update(
    sportId: number,
    termId: number,
    changes: { name?: string; text?: string; sortOrder?: number },
  ): Promise<SportTerm> {
    this.checkSport(sportId);
    const term = this.store.state.sportTerms.find(
      (item) => item.id === termId && item.sportId === sportId,
    );
    if (!term) throw ApiException.notFound("Термин не найден");
    if (
      changes.name !== undefined &&
      this.store.state.sportTerms.some(
        (item) =>
          item.id !== termId &&
          item.sportId === sportId &&
          item.name.toLocaleLowerCase("ru") ===
            changes.name!.toLocaleLowerCase("ru"),
      )
    )
      throw ApiException.conflict("Термин с таким названием уже существует");
    Object.assign(term, changes);
    return clone(term);
  }
  async delete(sportId: number, termId: number): Promise<void> {
    this.checkSport(sportId);
    const index = this.store.state.sportTerms.findIndex(
      (term) => term.id === termId && term.sportId === sportId,
    );
    if (index < 0) throw ApiException.notFound("Термин не найден");
    this.store.state.sportTerms.splice(index, 1);
  }
  async order(sportId: number, termIds: number[]): Promise<SportTerm[]> {
    const current = await this.list(sportId);
    if (
      current.length !== termIds.length ||
      new Set(termIds).size !== current.length ||
      current.some((term) => !termIds.includes(term.id))
    )
      throw ApiException.badRequest(
        "Передайте полный список терминов вида спорта",
      );
    for (const [sortOrder, id] of termIds.entries())
      this.store.state.sportTerms.find((term) => term.id === id)!.sortOrder =
        sortOrder;
    return this.list(sportId);
  }
}

export interface InMemoryPersistence extends TransactionalRepositories {
  specialGroups: SpecialGroupsRepository;
  authors: AuthorsRepository;
  sportTerms: SportTermsRepository;
  comments: CommentsRepository;
  feedback: FeedbackRepository;
  recommendations: RecommendationsRepository;
  candidates: CandidatesRepository;
  store: InMemoryStore;
  transactions: TransactionRunner;
}

/**
 * Создаёт хранилище в памяти и набор репозиториев поверх него.
 */
export function createInMemoryPersistence(clock: Clock): InMemoryPersistence {
  const store = new InMemoryStore(clock);
  const repositories: TransactionalRepositories = {
    eventReminders: new InMemoryEventRemindersRepository(store),
    posts: new InMemoryPostsRepository(() => store.state),
    subscriptions: new InMemorySubscriptionsRepository(() => store.state),
    postModeration: new InMemoryPostModerationRepository(() => store.state),
    invites: new InMemoryInvitesRepository(() => store.state, clock),
    eventBans: new InMemoryEventBansRepository(() => store.state, clock),
    users: new InMemoryUsersRepository(store),
    sports: new InMemorySportsRepository(store),
    organizations: new InMemoryOrganizationsRepository(store),
    sessions: new InMemorySessionsRepository(store),
    events: new InMemoryEventsRepository(store),
    participations: new InMemoryParticipationsRepository(
      () => store.state,
      clock,
    ),
    profiles: new InMemoryProfilesRepository(store),
    notifications: new InMemoryNotificationsRepository(() => store.state),
    comments: new InMemoryCommentsRepository(
      new InMemoryUsersRepository(store),
      () => store.state,
    ),
    pushTokens: new InMemoryPushTokensRepository(() => store.state),
    afterCommit: (callback) => runAfterCommit([callback]),
  };
  return {
    ...repositories,
    specialGroups: new InMemorySpecialGroupsRepository(store),
    authors: new InMemoryAuthorsRepository(store),
    comments: repositories.comments,
    sportTerms: new InMemorySportTermsRepository(store),
    feedback: new InMemoryFeedbackRepository(() => store.state),
    recommendations: new InMemoryRecommendationsRepository(() => store.state),
    candidates: new InMemoryCandidatesRepository(() => store.state),
    store,
    transactions: new InMemoryTransactionRunner(store, repositories),
  };
}

/**
 * Подменяет `PersistenceModule` в HTTP-тестах: те же токены, но
 * реализации в памяти.
 */
@Global()
@Module({})
export class InMemoryPersistenceModule {
  static register(persistence: InMemoryPersistence): DynamicModule {
    const providers = [
      {
        provide: EVENT_REMINDERS_REPOSITORY,
        useValue: persistence.eventReminders,
      },
      {
        provide: SPECIAL_GROUPS_REPOSITORY,
        useValue: persistence.specialGroups,
      },
      { provide: POSTS_REPOSITORY, useValue: persistence.posts },
      {
        provide: SUBSCRIPTIONS_REPOSITORY,
        useValue: persistence.subscriptions,
      },
      {
        provide: POST_MODERATION_REPOSITORY,
        useValue: persistence.postModeration,
      },
      { provide: AUTHORS_REPOSITORY, useValue: persistence.authors },
      { provide: INVITES_REPOSITORY, useValue: persistence.invites },
      { provide: COMMENTS_REPOSITORY, useValue: persistence.comments },
      {
        provide: NOTIFICATIONS_REPOSITORY,
        useValue: persistence.notifications,
      },
      { provide: USERS_REPOSITORY, useValue: persistence.users },
      { provide: SPORTS_REPOSITORY, useValue: persistence.sports },
      { provide: SPORT_TERMS_REPOSITORY, useValue: persistence.sportTerms },
      {
        provide: ORGANIZATIONS_REPOSITORY,
        useValue: persistence.organizations,
      },
      { provide: SESSIONS_REPOSITORY, useValue: persistence.sessions },
      { provide: PUSH_TOKENS_REPOSITORY, useValue: persistence.pushTokens },
      { provide: EVENTS_REPOSITORY, useValue: persistence.events },
      { provide: PROFILES_REPOSITORY, useValue: persistence.profiles },
      { provide: TRANSACTION_RUNNER, useValue: persistence.transactions },
      {
        provide: PARTICIPATIONS_REPOSITORY,
        useValue: persistence.participations,
      },
      { provide: FEEDBACK_REPOSITORY, useValue: persistence.feedback },
      {
        provide: RECOMMENDATIONS_REPOSITORY,
        useValue: persistence.recommendations,
      },
      { provide: CANDIDATES_REPOSITORY, useValue: persistence.candidates },
    ];
    return {
      module: InMemoryPersistenceModule,
      providers,
      exports: providers.map((provider) => provider.provide),
    };
  }
}

/**
 * Управляемые часы для тестов сроков жизни токенов и сессий.
 */
export class FakeClock implements Clock {
  private current: number;

  constructor(start = new Date("2026-10-19T12:00:00.000Z")) {
    this.current = start.getTime();
  }

  now(): Date {
    return new Date(this.current);
  }

  advanceSeconds(seconds: number): void {
    this.current += seconds * 1000;
  }
}
