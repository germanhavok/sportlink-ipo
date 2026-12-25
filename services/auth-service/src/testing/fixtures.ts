import { SpecialGroupsService } from "../special-groups/special-groups.service";
import { EventsService } from "../events/events.service";
import { NotificationsService } from "../notifications/notifications.service";
import { ParticipationsService } from "../participations/participations.service";
import { AuthService } from "../auth/auth.service";
import { AuthConfig } from "../config/auth.config";
import { OrganizationsService } from "../organizations/organizations.service";
import {
  FakeClock,
  InMemoryPersistence,
  createInMemoryPersistence,
} from "./in-memory-persistence";
import { RecordingPushPort } from "./recording-push-port";

export const TEST_AUTH_CONFIG: AuthConfig = {
  jwtSecret: "test-secret-0123456789abcdef0123456789abcdef",
  accessTtlSeconds: 900,
  refreshTtlSeconds: 3600,
};

export const TEST_SPORTS = [
  "Футбол",
  "Шахматы",
  "Настольный теннис",
  "Йога",
] as const;

export interface TestContext {
  clock: FakeClock;
  persistence: InMemoryPersistence;
  auth: AuthService;
  organizations: OrganizationsService;
  events: EventsService;
}

/**
 * Собирает сервисы поверх хранилища в памяти с засеянными видами спорта
 * `TEST_SPORTS` (id 1..4) и управляемыми часами.
 */
export function createTestContext(
  config: AuthConfig = TEST_AUTH_CONFIG,
): TestContext {
  const clock = new FakeClock();
  const persistence = createInMemoryPersistence(clock);
  persistence.store.seedSports(TEST_SPORTS);
  const auth = new AuthService(
    persistence.users,
    persistence.sessions,
    persistence.organizations,
    persistence.transactions,
    config,
    clock,
  );
  const organizations = new OrganizationsService(
    persistence.organizations,
    persistence.transactions,
    clock,
  );
  const events = new EventsService(
    persistence.events,
    persistence.transactions,
    persistence.participations,
    clock,
    new NotificationsService(
      persistence.notifications,
      clock,
      new RecordingPushPort(),
    ),
    new ParticipationsService(
      persistence.transactions,
      persistence.participations,
      persistence.events,
      persistence.users,
      clock,
      new NotificationsService(
        persistence.notifications,
        clock,
        new RecordingPushPort(),
      ),
      persistence.feedback,
    ),
    new SpecialGroupsService(persistence.specialGroups),
  );
  return { clock, persistence, auth, organizations, events };
}

export function decodeJwtPayload(token: string): Record<string, unknown> {
  const [, payload] = token.split(".");
  return JSON.parse(
    Buffer.from(payload, "base64url").toString("utf8"),
  ) as Record<string, unknown>;
}
