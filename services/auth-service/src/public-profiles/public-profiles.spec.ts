import "reflect-metadata";
import assert from "node:assert/strict";
import { ExecutionContext, Module } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { NestFactory, Reflector } from "@nestjs/core";
import { describe, it } from "node:test";
import { EntityManager, getMetadataArgsStorage, QueryRunner } from "typeorm";
import { AuthenticatedUser } from "../auth/authenticated-user";
import { configureApp } from "../app.setup";
import { AccessTokenGuard } from "../auth/guards/access-token.guard";
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { ROLES_KEY } from "../auth/roles.decorator";
import { ApiException } from "../common/api-exception";
import { UserPublicProfiles1792482014620 } from "../migrations/1792482014620-UserPublicProfiles";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { SkillLevel } from "../profiles/profile-enums";
import { UserRole } from "../users/user-role.enum";
import {
  InMemoryPublicProfilesRepository,
  PublicProfilesMemoryEvent,
  PublicProfilesMemoryState,
  PublicProfilesMemoryUser,
} from "./in-memory-public-profiles.repository";
import {
  AdminPublicProfilesController,
  FeaturedPeopleController,
  MyPublicProfileController,
  PublicProfilesController,
} from "./public-profiles.controller";
import {
  PublicProfileModerationFilter,
  UpdatePublicProfileDto,
} from "./public-profiles.dto";
import {
  applyPublicProfileChanges,
  emptyPublicProfile,
  FeaturedPersonRecord,
  PublicProfileRecord,
  scoreFeaturedPerson,
} from "./public-profiles.repository";
import {
  MAX_PUBLIC_PHOTO_BYTES,
  PublicProfilesService,
} from "./public-profiles.service";
import { TypeOrmPublicProfilesRepository } from "./typeorm-public-profiles.repository";
import {
  FeaturedStatus,
  UserPublicProfile,
} from "./user-public-profile.entity";

const NOW = new Date("2026-10-20T09:00:00.000Z");
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1kAAAAASUVORK5CYII=",
  "base64",
);

function user(
  id: number,
  changes: Partial<PublicProfilesMemoryUser> = {},
): PublicProfilesMemoryUser {
  return {
    id,
    name: `Участник ${id}`,
    role: UserRole.User,
    interests: [],
    preferredTimeRanges: [],
    ...changes,
  };
}

function profile(
  userId: number,
  changes: Partial<PublicProfileRecord> = {},
): PublicProfileRecord {
  return {
    ...emptyPublicProfile(userId, `Участник ${userId}`),
    isPublic: true,
    featuredOptIn: true,
    featuredStatus: FeaturedStatus.Approved,
    ...changes,
  };
}

function event(
  id: number,
  changes: Partial<PublicProfilesMemoryEvent> = {},
): PublicProfilesMemoryEvent {
  return {
    id,
    title: `Встреча ${id}`,
    startsAt: "2026-10-19T09:00:00.000Z",
    endsAt: "2026-10-19T10:00:00.000Z",
    sport: { id: 1, name: "Бег" },
    status: "published",
    organizerUserId: 100,
    ...changes,
  };
}

function fixture(
  changes: Partial<PublicProfilesMemoryState> = {},
  random: () => number = () => 0,
) {
  const state: PublicProfilesMemoryState = {
    users: [user(1), user(2), user(3)],
    profiles: [],
    photos: new Map(),
    events: [event(10)],
    participations: [
      { userId: 1, eventId: 10, status: ParticipationStatus.Confirmed },
    ],
    notifications: [],
    ...changes,
  };
  const repository = new InMemoryPublicProfilesRepository(state, random);
  const service = new PublicProfilesService(repository, { now: () => NOW });
  return { state, repository, service };
}

function isApiError(status: number) {
  return (error: unknown) =>
    error instanceof ApiException && error.getStatus() === status;
}

function candidate(
  changes: Partial<FeaturedPersonRecord> = {},
): FeaturedPersonRecord {
  return {
    profile: profile(2),
    interests: [],
    pastEventsCount: 0,
    commonSport: false,
    sameLevel: false,
    convenientTime: false,
    sharedMeetingOrOrganizer: false,
    ...changes,
  };
}

function roleContext(
  controller:
    typeof MyPublicProfileController | typeof AdminPublicProfilesController,
  method: string,
  role?: UserRole,
): ExecutionContext {
  const request = {
    headers: {},
    ...(role ? { user: { id: 1, role, sessionId: "test" } } : {}),
  };
  return {
    getHandler: () =>
      (controller.prototype as unknown as Record<string, () => void>)[method],
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe("Публичный профиль: независимые согласия и повторная модерация", () => {
  it("возвращает три выключенных согласия без создания строки", async () => {
    const { service, state } = fixture();
    assert.deepEqual(await service.getMine(1), {
      userId: 1,
      name: "Участник 1",
      bio: "",
      quote: "",
      hasPhoto: false,
      photoUrl: null,
      isPublic: false,
      featuredOptIn: false,
      showUpcoming: false,
      photoEventId: null,
      featuredStatus: FeaturedStatus.None,
      moderationReason: null,
      updatedAt: null,
    });
    assert.equal(state.profiles.length, 0);
  });

  it("не создаёт профили для отсутствующего пользователя, организатора и администратора", async () => {
    const { service } = fixture({
      users: [
        user(1, { role: UserRole.Organization }),
        user(2, { role: UserRole.Admin }),
      ],
    });
    for (const id of [1, 2, 999]) {
      await assert.rejects(service.getMine(id), isApiError(404));
      await assert.rejects(
        service.updateMine(id, { bio: "Текст" }),
        isApiError(404),
      );
    }
  });

  it("каждое согласие меняет только своё поле", async () => {
    for (const field of [
      "isPublic",
      "featuredOptIn",
      "showUpcoming",
    ] as const) {
      const { service } = fixture();
      const result = await service.updateMine(1, { [field]: true });
      assert.equal(result.isPublic, field === "isPublic");
      assert.equal(result.featuredOptIn, field === "featuredOptIn");
      assert.equal(result.showUpcoming, field === "showUpcoming");
      assert.equal(
        result.featuredStatus,
        field === "featuredOptIn"
          ? FeaturedStatus.Pending
          : FeaturedStatus.None,
      );
    }
  });

  it("возвращает изменённые bio и quote на модерацию и удаляет прежнее объяснение", async () => {
    for (const change of [
      { bio: "Люблю бегать" },
      { quote: "Движение каждый день" },
    ]) {
      const { service } = fixture({
        profiles: [
          profile(1, {
            featuredStatus: FeaturedStatus.Hidden,
            moderationReason: "Уточните текст",
          }),
        ],
      });
      const result = await service.updateMine(1, change);
      assert.equal(result.featuredStatus, FeaturedStatus.Pending);
      assert.equal(result.moderationReason, null);
      assert.equal(result.updatedAt, NOW.toISOString());
    }
  });

  it("сохранение прежнего текста и правка согласий не сбрасывают решение", async () => {
    const { service } = fixture({
      profiles: [profile(1, { bio: "Бегаю", quote: "Вперёд" })],
    });
    const result = await service.updateMine(1, {
      bio: "Бегаю",
      quote: "Вперёд",
      isPublic: false,
      showUpcoming: true,
    });
    assert.equal(result.featuredStatus, FeaturedStatus.Approved);
    assert.equal(result.featuredOptIn, true);
    assert.equal(result.showUpcoming, true);
    assert.deepEqual((await service.featured(undefined)).items, []);
  });

  it("отзыв согласия на карточку очищает решение и сохраняет публичность и будущие встречи", async () => {
    const { service } = fixture({
      profiles: [
        profile(1, {
          showUpcoming: true,
          featuredStatus: FeaturedStatus.Hidden,
          moderationReason: "Причина",
        }),
      ],
    });
    const result = await service.updateMine(1, {
      featuredOptIn: false,
      bio: "Новый текст",
    });
    assert.equal(result.featuredStatus, FeaturedStatus.None);
    assert.equal(result.moderationReason, null);
    assert.equal(result.isPublic, true);
    assert.equal(result.showUpcoming, true);
    assert.equal((await service.getPublic(1)).bio, "Новый текст");
    assert.deepEqual((await service.featured(undefined)).items, []);
  });

  it("повторное согласие всегда требует модерации, даже для ранее одобренного контента", async () => {
    const { service } = fixture({ profiles: [profile(1)] });
    await service.updateMine(1, { featuredOptIn: false });
    assert.equal(
      (await service.updateMine(1, { featuredOptIn: true })).featuredStatus,
      FeaturedStatus.Pending,
    );
  });

  it("отклоняет пустое изменение и не мутирует исходный профиль при чистом преобразовании", async () => {
    const { service } = fixture();
    await assert.rejects(service.updateMine(1, {}), isApiError(400));
    const current = profile(1);
    const next = applyPublicProfileChanges(
      current,
      { bio: "Новая биография" },
      NOW,
    );
    assert.equal(current.bio, "");
    assert.equal(current.featuredStatus, FeaturedStatus.Approved);
    assert.equal(next.featuredStatus, FeaturedStatus.Pending);
  });
});

describe("Публичный профиль: история и приватность", () => {
  it("закрытый и несуществующий профиль возвращают одинаковый 404", async () => {
    const { service } = fixture({
      profiles: [profile(1, { isPublic: false })],
    });
    for (const id of [1, 2, 999]) {
      await assert.rejects(service.getPublic(id), isApiError(404));
      await assert.rejects(service.photo(id), isApiError(404));
    }
  });

  it("скрытие карточки модератором сохраняет отдельно разрешённую публичную страницу", async () => {
    const { service } = fixture({
      profiles: [
        profile(1, {
          featuredStatus: FeaturedStatus.Hidden,
          moderationReason: "Неподходящая цитата",
        }),
      ],
    });
    assert.equal((await service.getPublic(1)).userId, 1);
    assert.deepEqual((await service.featured(undefined)).items, []);
  });

  it("ответ страницы содержит только публичный список полей даже при лишних данных хранилища", async () => {
    const { service, repository } = fixture({ profiles: [profile(1)] });
    const find = repository.find.bind(repository);
    repository.find = async (id) =>
      Object.assign((await find(id))!, {
        email: "private@example.test",
        login: "private-login",
        passwordHash: "secret-hash",
        preferredTimeRanges: [{ from: 100, to: 200 }],
        searchRadiusKm: 25,
      });
    const result = await service.getPublic(1);
    assert.deepEqual(
      Object.keys(result).sort(),
      [
        "userId",
        "name",
        "bio",
        "quote",
        "hasPhoto",
        "photoUrl",
        "interests",
        "pastEventsCount",
        "recentEvents",
        "upcomingEvents",
      ].sort(),
    );
    const serialized = JSON.stringify(result);
    for (const value of [
      "private@example.test",
      "private-login",
      "secret-hash",
      "preferredTimeRanges",
      "searchRadiusKm",
      "featuredStatus",
      "moderationReason",
      "photoEventId",
    ]) {
      assert.equal(serialized.includes(value), false, value);
    }
  });

  it("не раскрывает будущие встречи без согласия, даже если хранилище их вернуло", async () => {
    const { service, repository } = fixture({ profiles: [profile(1)] });
    const future = event(11, {
      startsAt: "2026-10-21T09:00:00.000Z",
      endsAt: null,
    });
    const flags: boolean[] = [];
    repository.history = async (_id, showUpcoming) => {
      flags.push(showUpcoming);
      return {
        interests: [],
        pastEventsCount: 0,
        recentEvents: [],
        upcomingEvents: [future],
      };
    };
    assert.deepEqual((await service.getPublic(1)).upcomingEvents, []);
    await service.updateMine(1, { showUpcoming: true });
    assert.deepEqual((await service.getPublic(1)).upcomingEvents, [future]);
    await service.updateMine(1, { showUpcoming: false });
    assert.deepEqual((await service.getPublic(1)).upcomingEvents, []);
    assert.deepEqual(flags, [false, true, false]);
  });

  it("история учитывает только опубликованные confirmed встречи и не раскрывает внутренние поля", async () => {
    const events = [
      event(10),
      event(11, { status: "draft" }),
      event(12, { status: "cancelled" }),
      event(13),
      event(14, { startsAt: "2026-10-21T09:00:00.000Z", endsAt: null }),
      event(15, { endsAt: NOW.toISOString() }),
      event(16, { endsAt: "2026-10-21T09:00:00.000Z" }),
    ];
    const { service } = fixture({
      profiles: [profile(1, { showUpcoming: true })],
      events,
      participations: events.map((item) => ({
        userId: 1,
        eventId: item.id,
        status:
          item.id === 13
            ? ParticipationStatus.Pending
            : ParticipationStatus.Confirmed,
      })),
    });
    const result = await service.getPublic(1);
    assert.equal(result.pastEventsCount, 1);
    assert.deepEqual(
      result.recentEvents.map(({ id }) => id),
      [10],
    );
    assert.deepEqual(
      result.upcomingEvents.map(({ id }) => id),
      [14],
    );
    assert.deepEqual(
      Object.keys(result.recentEvents[0]).sort(),
      ["id", "title", "startsAt", "endsAt", "sport"].sort(),
    );
  });

  it("ограничивает обе истории пятью встречами, сохраняя полное число прошедших", async () => {
    const events = Array.from({ length: 14 }, (_, index) =>
      event(index + 1, {
        startsAt: `2026-10-${String(index < 7 ? index + 1 : index + 14).padStart(2, "0")}T09:00:00.000Z`,
        endsAt: null,
      }),
    );
    const { service } = fixture({
      profiles: [profile(1, { showUpcoming: true })],
      events,
      participations: events.map(({ id }) => ({
        userId: 1,
        eventId: id,
        status: ParticipationStatus.Confirmed,
      })),
    });
    const result = await service.getPublic(1);
    assert.equal(result.pastEventsCount, 7);
    assert.deepEqual(
      result.recentEvents.map(({ id }) => id),
      [7, 6, 5, 4, 3],
    );
    assert.deepEqual(
      result.upcomingEvents.map(({ id }) => id),
      [8, 9, 10, 11, 12],
    );
  });

  it("отзыв публичности немедленно закрывает ранее загруженную фотографию", async () => {
    const { service } = fixture({ profiles: [profile(1)] });
    await service.uploadPhoto(1, 10, { buffer: PNG, mimetype: "image/png" });
    assert.deepEqual(await service.photo(1), { data: PNG, mime: "image/png" });
    await service.updateMine(1, { featuredOptIn: false });
    assert.deepEqual(await service.photo(1), { data: PNG, mime: "image/png" });
    await service.updateMine(1, { isPublic: false });
    await assert.rejects(service.photo(1), isApiError(404));
    await assert.rejects(service.getPublic(1), isApiError(404));
  });
});

describe("HTTP фотография публичного профиля", () => {
  it("игнорирует произвольные query-параметры и сохраняет проверку публичности", async (t) => {
    const { service } = fixture({ profiles: [profile(1)] });
    await service.uploadPhoto(1, 10, { buffer: PNG, mimetype: "image/png" });

    @Module({
      controllers: [PublicProfilesController],
      providers: [{ provide: PublicProfilesService, useValue: service }],
    })
    class TestAppModule {}

    const app = await NestFactory.create(TestAppModule, { logger: false });
    try {
      configureApp(app);
      await app.listen(0, "127.0.0.1");
      const base = `${await app.getUrl()}/api/v1/public-profiles`;
      const queries = [
        "",
        "?a=253&b=23523&werwe=",
        "?v=1730000000000",
        "?a=1&a=2&empty=&flag",
        "?a[b]=1&a[c][]=2",
        "?text=%D1%84%D0%BE%D1%82%D0%BE%20%26%3D%3F",
        "?userId=2&isPublic=false&limit=invalid",
      ];
      for (const query of queries) {
        await t.test(query || "без параметров", async () => {
          const response = await fetch(`${base}/1/photo${query}`);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("content-type"), "image/png");
          assert.equal(
            response.headers.get("cache-control"),
            "max-age=0, must-revalidate",
          );
          assert.equal(
            response.headers.get("x-content-type-options"),
            "nosniff",
          );
          assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG);
        });
      }

      await service.updateMine(1, { isPublic: false });
      for (const userId of [1, 999]) {
        const response = await fetch(
          `${base}/${userId}/photo?isPublic=true&userId=1&a=253&werwe=`,
        );
        assert.equal(response.status, 404);
        await response.arrayBuffer();
      }
    } finally {
      await app.close();
    }
  });
});

describe("Публичный профиль: загрузка фотографий", () => {
  it("сохраняет настоящую PNG и требует повторную модерацию при загрузке и удалении", async () => {
    const { service, repository } = fixture({ profiles: [profile(1)] });
    const uploaded = await service.uploadPhoto(1, 10, {
      buffer: PNG,
      mimetype: "image/png",
    });
    assert.equal(uploaded.hasPhoto, true);
    assert.equal(uploaded.photoEventId, 10);
    // Версия в адресе — время изменения профиля: после новой загрузки адрес другой и кеш не отдаст старое фото
    assert.equal(
      uploaded.photoUrl,
      `/api/v1/public-profiles/1/photo?v=${Date.parse(uploaded.updatedAt ?? "")}`,
    );
    assert.equal(uploaded.featuredStatus, FeaturedStatus.Pending);
    await service.moderate(1, FeaturedStatus.Approved);
    const photo = await service.photo(1);
    assert.deepEqual(photo.data, PNG);
    photo.data.fill(0);
    assert.deepEqual((await service.photo(1)).data, PNG);
    const deleted = await service.deletePhoto(1);
    assert.equal(deleted.hasPhoto, false);
    assert.equal(deleted.photoUrl, null);
    assert.equal(deleted.photoEventId, null);
    assert.equal(deleted.featuredStatus, FeaturedStatus.Pending);
    assert.equal(await repository.findPublicPhoto(1), null);
  });

  it("при выключенном featuredOptIn изменение фото не включает карточку", async () => {
    const { service } = fixture();
    assert.equal(
      (await service.uploadPhoto(1, 10, { buffer: PNG, mimetype: "image/png" }))
        .featuredStatus,
      FeaturedStatus.None,
    );
    assert.equal(
      (await service.deletePhoto(1)).featuredStatus,
      FeaturedStatus.None,
    );
  });

  it("принимает сигнатуры PNG, JPEG и WebP с соответствующим MIME", async () => {
    const { service } = fixture({ profiles: [profile(1)] });
    const files = [
      { buffer: PNG, mimetype: "image/png" },
      {
        buffer: Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70]),
        mimetype: "image/jpeg",
      },
      {
        buffer: Buffer.from("RIFF\u0004\u0000\u0000\u0000WEBPVP8 ", "binary"),
        mimetype: "image/webp",
      },
    ];
    for (const file of files) {
      await service.uploadPhoto(1, 10, file);
      assert.equal((await service.photo(1)).mime, file.mimetype);
    }
  });

  it("принимает ровно 1 МБ и отклоняет превышение без изменения профиля", async () => {
    const { service, state } = fixture({ profiles: [profile(1)] });
    const accepted = Buffer.alloc(MAX_PUBLIC_PHOTO_BYTES);
    PNG.copy(accepted);
    await service.uploadPhoto(1, 10, {
      buffer: accepted,
      mimetype: "image/png",
    });
    assert.equal((await service.photo(1)).data.length, MAX_PUBLIC_PHOTO_BYTES);
    const before = structuredClone(state.profiles);
    const rejected = Buffer.alloc(MAX_PUBLIC_PHOTO_BYTES + 1);
    PNG.copy(rejected);
    await assert.rejects(
      service.uploadPhoto(1, 10, { buffer: rejected, mimetype: "image/png" }),
      isApiError(422),
    );
    assert.deepEqual(state.profiles, before);
    assert.equal((await service.photo(1)).data.length, MAX_PUBLIC_PHOTO_BYTES);
  });

  it("отклоняет отсутствие файла, пустые байты, подмену MIME и неподдерживаемые сигнатуры", async () => {
    const { service, state } = fixture();
    const files = [
      undefined,
      { buffer: Buffer.alloc(0), mimetype: "image/png" },
      { buffer: PNG, mimetype: "image/jpeg" },
      { buffer: PNG, mimetype: "text/html" },
      {
        buffer: Buffer.from("<script>alert(1)</script>"),
        mimetype: "image/png",
      },
      { buffer: Buffer.from("GIF89a"), mimetype: "image/gif" },
      { buffer: PNG.subarray(0, 7), mimetype: "image/png" },
    ];
    for (const file of files) {
      await assert.rejects(service.uploadPhoto(1, 10, file), isApiError(422));
    }
    assert.equal(state.profiles.length, 0);
    assert.equal(state.photos.size, 0);
  });

  it("требует собственное confirmed участие в опубликованной завершившейся встрече", async () => {
    const cases: Partial<PublicProfilesMemoryState>[] = [
      { events: [] },
      { participations: [] },
      {
        participations: [
          { userId: 2, eventId: 10, status: ParticipationStatus.Confirmed },
        ],
      },
      ...[
        ParticipationStatus.Pending,
        ParticipationStatus.Cancelled,
        ParticipationStatus.Waitlisted,
        ParticipationStatus.Rejected,
        ParticipationStatus.Removed,
      ].map((status) => ({
        participations: [{ userId: 1, eventId: 10, status }],
      })),
      { events: [event(10, { status: "draft" })] },
      { events: [event(10, { status: "cancelled" })] },
      {
        events: [
          event(10, { startsAt: "2026-10-21T09:00:00.000Z", endsAt: null }),
        ],
      },
      { events: [event(10, { endsAt: NOW.toISOString() })] },
      { events: [event(10, { endsAt: "2026-10-21T09:00:00.000Z" })] },
    ];
    for (const changes of cases) {
      const { service, state } = fixture(changes);
      await assert.rejects(
        service.uploadPhoto(1, 10, { buffer: PNG, mimetype: "image/png" }),
        isApiError(422),
      );
      assert.equal(state.profiles.length, 0);
      assert.equal(state.photos.size, 0);
    }
  });

  it("при отсутствии endsAt считает прошедшей встречу с прошедшим startsAt", async () => {
    const { service } = fixture({ events: [event(10, { endsAt: null })] });
    assert.equal(
      (await service.uploadPhoto(1, 10, { buffer: PNG, mimetype: "image/png" }))
        .hasPhoto,
      true,
    );
  });
});

describe("Подбор участников: согласия, ранжирование и причины", () => {
  it("считает независимые веса 40/25/20/15 и ограничивает объяснения тремя", () => {
    const flags = [
      "commonSport",
      "sameLevel",
      "convenientTime",
      "sharedMeetingOrOrganizer",
    ] as const;
    const weights = [40, 25, 20, 15];
    assert.deepEqual(scoreFeaturedPerson(candidate()), {
      score: 0,
      reasons: [],
    });
    flags.forEach((flag, index) => {
      const result = scoreFeaturedPerson(candidate({ [flag]: true }));
      assert.equal(result.score, weights[index]);
      assert.equal(result.reasons.length, 1);
    });
    const result = scoreFeaturedPerson(
      candidate(Object.fromEntries(flags.map((flag) => [flag, true]))),
    );
    assert.equal(result.score, 100);
    assert.deepEqual(
      result.reasons.map(({ code }) => code),
      ["sport", "level", "time"],
    );
    assert.ok(result.reasons.every(({ text }) => text.length > 0));
  });

  it("выдаёт только approved + isPublic + featuredOptIn и исключает самого зрителя", async () => {
    const { service } = fixture({
      users: Array.from({ length: 8 }, (_, index) => user(index + 1)),
      profiles: [
        profile(1),
        profile(2),
        profile(3, { isPublic: false }),
        profile(4, { featuredOptIn: false }),
        profile(5, { featuredStatus: FeaturedStatus.Pending }),
        profile(6, { featuredStatus: FeaturedStatus.Hidden }),
        profile(7, { featuredStatus: FeaturedStatus.None }),
      ],
    });
    assert.deepEqual(
      (await service.featured(1, 10)).items.map(({ userId }) => userId),
      [2],
    );
    assert.deepEqual(
      (await service.featured(undefined, 10)).items
        .map(({ userId }) => userId)
        .sort(),
      [1, 2],
    );
  });

  it("сервис повторно проверяет согласия и статус у возвращённых хранилищем карточек", async () => {
    const { service, repository } = fixture();
    repository.featured = async () => [
      candidate({ profile: profile(1) }),
      candidate({ profile: profile(2, { isPublic: false }) }),
      candidate({ profile: profile(3, { featuredOptIn: false }) }),
      candidate({
        profile: profile(4, { featuredStatus: FeaturedStatus.Pending }),
      }),
      candidate({ profile: profile(5) }),
    ];
    assert.deepEqual(
      (await service.featured(1, 10)).items.map(({ userId }) => userId),
      [5],
    );
  });

  it("перемешивает гостевой пул и не выдаёт гостю персональные баллы и причины", async () => {
    let draws = 0;
    const { service } = fixture(
      { profiles: [profile(1), profile(2), profile(3)] },
      () => {
        draws += 1;
        return 0;
      },
    );
    const result = await service.featured(undefined, 2);
    assert.equal(draws, 2);
    assert.deepEqual(
      result.items.map(({ userId }) => userId),
      [2, 3],
    );
    assert.ok(
      result.items.every(
        ({ score, reasons }) => score === null && reasons.length === 0,
      ),
    );
  });

  it("сортирует весь пул по баллам до ограничения выдачи, затем по id", async () => {
    const interest = {
      sport: { id: 1, name: "Бег" },
      level: SkillLevel.Beginner,
      roleCodes: [],
    };
    const { service } = fixture({
      users: [
        user(1, {
          interests: [interest],
          preferredTimeRanges: [{ from: 100, to: 200 }],
        }),
        user(2),
        user(3, { interests: [interest] }),
        user(4, {
          interests: [interest],
          preferredTimeRanges: [{ from: 150, to: 250 }],
        }),
        user(5, {
          interests: [interest],
          preferredTimeRanges: [{ from: 150, to: 250 }],
        }),
      ],
      profiles: [profile(2), profile(5), profile(3), profile(4)],
    });
    const result = await service.featured(1, 3);
    assert.deepEqual(
      result.items.map(({ userId, score }) => ({ userId, score })),
      [
        { userId: 4, score: 85 },
        { userId: 5, score: 85 },
        { userId: 3, score: 65 },
      ],
    );
    assert.deepEqual(
      result.items[0].reasons.map(({ code }) => code),
      ["sport", "level", "time"],
    );
  });

  it("не считает null уровни совпадением и не считает касающиеся диапазоны пересечением", async () => {
    const interest = {
      sport: { id: 1, name: "Бег" },
      level: null,
      roleCodes: [],
    };
    const { service } = fixture({
      users: [
        user(1, {
          interests: [interest],
          preferredTimeRanges: [{ from: 100, to: 200 }],
        }),
        user(2, {
          interests: [interest],
          preferredTimeRanges: [{ from: 200, to: 300 }],
        }),
      ],
      profiles: [profile(2)],
    });
    const result = (await service.featured(1)).items[0];
    assert.equal(result.score, 40);
    assert.deepEqual(
      result.reasons.map(({ code }) => code),
      ["sport"],
    );
  });

  it("общее мероприятие или организатор добавляют ровно 15, будущие встречи не учитываются", async () => {
    const { service, state } = fixture({
      profiles: [profile(2)],
      events: [
        event(10),
        event(11),
        event(12, {
          organizerUserId: 200,
          startsAt: "2026-10-21T09:00:00.000Z",
          endsAt: null,
        }),
      ],
      participations: [
        { userId: 1, eventId: 10, status: ParticipationStatus.Confirmed },
        { userId: 2, eventId: 10, status: ParticipationStatus.Confirmed },
        { userId: 2, eventId: 11, status: ParticipationStatus.Confirmed },
      ],
    });
    assert.equal((await service.featured(1)).items[0].score, 15);
    state.participations = state.participations.filter(
      (item) => !(item.userId === 2 && item.eventId === 10),
    );
    assert.equal((await service.featured(1)).items[0].score, 15);
    state.events[1].organizerUserId = 200;
    assert.equal((await service.featured(1)).items[0].score, 0);
    state.participations.push(
      { userId: 1, eventId: 12, status: ParticipationStatus.Confirmed },
      { userId: 2, eventId: 12, status: ParticipationStatus.Confirmed },
    );
    assert.equal((await service.featured(1)).items[0].score, 0);
  });

  it("карточки используют только публичные поля, причины не раскрывают предпочтения", async () => {
    const { service, repository } = fixture();
    repository.featured = async () => [
      candidate({
        profile: Object.assign(
          profile(2, { moderationReason: "Секретное объяснение" }),
          {
            login: "secret",
            email: "secret@example.test",
            preferredTimeRanges: [{ from: 100, to: 200 }],
          },
        ),
        convenientTime: true,
      }),
    ];
    const result = (await service.featured(1)).items[0];
    assert.deepEqual(
      Object.keys(result).sort(),
      [
        "userId",
        "name",
        "bio",
        "quote",
        "hasPhoto",
        "photoUrl",
        "interests",
        "pastEventsCount",
        "score",
        "reasons",
      ].sort(),
    );
    const json = JSON.stringify(result);
    for (const value of [
      "secret",
      "Секретное объяснение",
      "preferredTimeRanges",
      "moderationReason",
    ])
      assert.equal(json.includes(value), false);
  });

  it("ограничивает запрошенный лимит диапазоном от 1 до 10", async () => {
    const { service, repository } = fixture();
    const limits: number[] = [];
    repository.featured = async (_id, limit) => {
      limits.push(limit);
      return [];
    };
    await service.featured(undefined, 0);
    await service.featured(undefined, 100);
    await service.featured(undefined);
    assert.deepEqual(limits, [1, 10, 3]);
  });
});

describe("Модерация и права публичных профилей", () => {
  it("требует согласие для решения и непустую причину скрытия", async () => {
    const { service, state } = fixture();
    await assert.rejects(
      service.moderate(1, FeaturedStatus.Approved),
      isApiError(409),
    );
    await assert.rejects(
      service.moderate(999, FeaturedStatus.Approved),
      isApiError(404),
    );
    await service.updateMine(1, { featuredOptIn: true });
    await assert.rejects(
      service.moderate(1, FeaturedStatus.Hidden, "   "),
      isApiError(400),
    );
    assert.equal(state.notifications.length, 0);
    assert.equal(
      (await service.getMine(1)).featuredStatus,
      FeaturedStatus.Pending,
    );
  });

  it("доставляет личное объяснение и не дублирует уведомление при повторе решения", async () => {
    const { service, state } = fixture({
      profiles: [profile(1, { featuredStatus: FeaturedStatus.Pending })],
    });
    const hidden = await service.moderate(
      1,
      FeaturedStatus.Hidden,
      "Выберите фотографию встречи",
    );
    assert.equal(hidden.moderationReason, "Выберите фотографию встречи");
    await service.moderate(
      1,
      FeaturedStatus.Hidden,
      "Выберите фотографию встречи",
    );
    assert.equal(state.notifications.length, 1);
    const approved = await service.moderate(1, FeaturedStatus.Approved);
    assert.equal(approved.moderationReason, null);
    assert.deepEqual(
      state.notifications.map(({ userId, status }) => ({ userId, status })),
      [
        { userId: 1, status: FeaturedStatus.Hidden },
        { userId: 1, status: FeaturedStatus.Approved },
      ],
    );
  });

  it("очередь разделяет статусы и считает total до пагинации", async () => {
    const { service } = fixture({
      profiles: [
        profile(1, { featuredStatus: FeaturedStatus.Pending }),
        profile(2, { featuredStatus: FeaturedStatus.Pending }),
        profile(3),
      ],
    });
    const result = await service.list({
      status: PublicProfileModerationFilter.Pending,
      page: 2,
      limit: 1,
    });
    assert.equal(result.total, 2);
    assert.equal(result.page, 2);
    assert.equal(result.limit, 1);
    assert.deepEqual(
      result.items.map(({ userId }) => userId),
      [2],
    );
  });

  it("собственный профиль доступен только участнику, модерация только администратору", () => {
    const guard = new RolesGuard(new Reflector());
    for (const [controller, allowed, methods] of [
      [
        MyPublicProfileController,
        UserRole.User,
        ["get", "update", "upload", "delete"],
      ],
      [
        AdminPublicProfilesController,
        UserRole.Admin,
        ["list", "approve", "hide"],
      ],
    ] as const) {
      assert.deepEqual(Reflect.getMetadata(GUARDS_METADATA, controller), [
        AccessTokenGuard,
        RolesGuard,
      ]);
      assert.deepEqual(Reflect.getMetadata(ROLES_KEY, controller), [allowed]);
      for (const method of methods) {
        assert.equal(
          guard.canActivate(roleContext(controller, method, allowed)),
          true,
        );
        assert.throws(
          () => guard.canActivate(roleContext(controller, method)),
          isApiError(401),
        );
        for (const role of Object.values(UserRole).filter(
          (item) => item !== allowed,
        )) {
          assert.throws(
            () => guard.canActivate(roleContext(controller, method, role)),
            isApiError(403),
          );
        }
      }
    }
  });

  it("гостевое чтение открыто, подбор использует необязательную авторизацию", () => {
    assert.equal(
      Reflect.getMetadata(GUARDS_METADATA, PublicProfilesController),
      undefined,
    );
    assert.equal(
      Reflect.getMetadata(
        GUARDS_METADATA,
        PublicProfilesController.prototype.get,
      ),
      undefined,
    );
    assert.equal(
      Reflect.getMetadata(
        GUARDS_METADATA,
        PublicProfilesController.prototype.photo,
      ),
      undefined,
    );
    assert.deepEqual(
      Reflect.getMetadata(
        GUARDS_METADATA,
        FeaturedPeopleController.prototype.get,
      ),
      [OptionalAccessTokenGuard],
    );
  });

  it("контроллер берёт владельца из авторизации и не принимает чужой userId в правке", async () => {
    const { service } = fixture();
    const controller = new MyPublicProfileController(service);
    const current: AuthenticatedUser = {
      id: 1,
      role: UserRole.User,
      sessionId: "test",
    };
    await controller.update(current, {
      userId: 2,
      bio: "Мой текст",
      featuredStatus: FeaturedStatus.Approved,
    } as UpdatePublicProfileDto);
    assert.equal((await service.getMine(1)).bio, "Мой текст");
    assert.equal(
      (await service.getMine(1)).featuredStatus,
      FeaturedStatus.None,
    );
    assert.equal((await service.getMine(2)).bio, "");
  });
});

describe("Хранение публичных фотографий без подключения к PostgreSQL", () => {
  it("не выбирает bytea в обычных TypeORM-запросах", () => {
    const metadata = getMetadataArgsStorage().columns.find(
      (column) =>
        column.target === UserPublicProfile && column.propertyName === "photo",
    );
    assert.equal(metadata?.options.type, "bytea");
    assert.equal(metadata?.options.select, false);
    for (const propertyName of ["isPublic", "featuredOptIn", "showUpcoming"]) {
      const column = getMetadataArgsStorage().columns.find(
        (item) =>
          item.target === UserPublicProfile &&
          item.propertyName === propertyName,
      );
      assert.equal(column?.options.default, false, propertyName);
    }
  });

  it("production-запрос фотографии повторно проверяет публичность и роль в самом SELECT", async () => {
    const calls: { sql: string; params: unknown[] }[] = [];
    const manager = {
      query: async (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        return [];
      },
    } as unknown as EntityManager;
    const repository = new TypeOrmPublicProfilesRepository(manager);
    assert.equal(await repository.findPublicPhoto(7), null);
    assert.match(calls[0].sql, /p\.is_public\s*=\s*true/i);
    assert.match(calls[0].sql, /u\.role\s*=\s*'user'/i);
    assert.match(calls[0].sql, /p\.photo\s+IS\s+NOT\s+NULL/i);
    assert.deepEqual(calls[0].params, [7]);
  });

  it("production-запись проверяет собственное прошлое confirmed участие до сохранения", async () => {
    for (const eligible of [false, true]) {
      const calls: { sql: string; params: unknown[] }[] = [];
      const saved: UserPublicProfile[] = [];
      const locks: unknown[] = [];
      let transactions = 0;
      const manager = {
        transaction: async (
          work: (value: EntityManager) => Promise<unknown>,
        ) => {
          transactions += 1;
          return work(manager);
        },
        getRepository: () => ({
          findOne: async (options: unknown) => {
            locks.push(options);
            return { id: 1 };
          },
          save: async (entity: UserPublicProfile) => {
            saved.push(entity);
            return entity;
          },
        }),
        query: async (sql: string, params: unknown[]) => {
          calls.push({ sql, params });
          if (/SELECT ep\.id/.test(sql)) return eligible ? [{ id: 7 }] : [];
          return [
            {
              user_id: 1,
              name: "Участник 1",
              is_public: true,
              featured_opt_in: true,
              show_upcoming: false,
              bio: "",
              quote: "",
              photo_mime: null,
              photo_event_id: null,
              featured_status: FeaturedStatus.Approved,
              moderation_reason: null,
              updated_at: null,
            },
          ];
        },
      } as unknown as EntityManager;
      const repository = new TypeOrmPublicProfilesRepository(manager);
      const result = repository.update(
        1,
        { photo: { data: PNG, mime: "image/png", eventId: 10 } },
        NOW,
      );
      if (eligible) {
        assert.equal((await result).featuredStatus, FeaturedStatus.Pending);
        assert.equal(saved.length, 1);
        assert.deepEqual(saved[0].photo, PNG);
        assert.equal(saved[0].photoEventId, 10);
      } else {
        await assert.rejects(result, isApiError(422));
        assert.equal(saved.length, 0);
      }
      assert.equal(transactions, 1);
      assert.deepEqual(locks, [
        {
          where: { id: 1 },
          select: { id: true },
          lock: { mode: "pessimistic_write" },
        },
      ]);
      const participation = calls.find(({ sql }) => /SELECT ep\.id/.test(sql));
      assert.ok(participation);
      assert.match(participation.sql, /ep\.user_id\s*=\s*\$1/);
      assert.match(participation.sql, /ep\.event_id\s*=\s*\$3/);
      assert.match(participation.sql, /ep\.status\s*=\s*'confirmed'/);
      assert.match(participation.sql, /e\.status\s*=\s*'published'/);
      assert.match(
        participation.sql,
        /COALESCE\(e\.ends_at,\s*e\.starts_at\)\s*<\s*\$2/,
      );
      assert.match(participation.sql, /FOR SHARE OF ep, e/);
      assert.deepEqual(participation.params, [1, NOW, 10]);
    }
  });

  it("production-подбор ограничивает пул согласиями и сортирует его до LIMIT", async () => {
    const calls: { sql: string; params: unknown[] }[] = [];
    const manager = {
      query: async (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        return [];
      },
    } as unknown as EntityManager;
    const repository = new TypeOrmPublicProfilesRepository(manager);
    await repository.featured(1, 3, NOW);
    await repository.featured(undefined, 3, NOW);
    for (const call of calls) {
      assert.match(call.sql, /p\.is_public\s*=\s*true/);
      assert.match(call.sql, /p\.featured_opt_in\s*=\s*true/);
      assert.match(call.sql, /p\.featured_status\s*=\s*'approved'/);
      assert.match(call.sql, /p\.user_id\s*<>\s*\$1/);
      assert.ok(
        call.sql.lastIndexOf("ORDER BY") < call.sql.lastIndexOf("LIMIT $3"),
      );
    }
    for (const weight of [40, 25, 20, 15])
      assert.ok(calls[0].sql.includes(`THEN ${weight} ELSE 0`));
    assert.match(calls[0].sql, /DESC, c\.user_id ASC/);
    assert.match(calls[1].sql, /ORDER BY random\(\)/);
    assert.deepEqual(
      calls.map(({ params }) => params),
      [
        [1, NOW, 3],
        [null, NOW, 3],
      ],
    );
  });

  it("миграция ограничивает bytea одним МБ, MIME и согласованностью полей фотографии", async () => {
    const queries: string[] = [];
    const runner = {
      query: async (sql: string) => {
        queries.push(sql.replace(/\s+/g, " ").trim());
        return [];
      },
    } as unknown as QueryRunner;
    await new UserPublicProfiles1792482014620().up(runner);
    const table = queries.find((sql) =>
      sql.startsWith("CREATE TABLE user_public_profiles"),
    );
    assert.ok(table);
    assert.match(table, /photo bytea/);
    assert.match(table, /octet_length\(photo\) BETWEEN 1 AND 1048576/);
    assert.match(
      table,
      /photo_mime IN \('image\/webp', 'image\/jpeg', 'image\/png'\)/,
    );
    assert.match(
      table,
      /photo IS NULL AND photo_mime IS NULL AND photo_event_id IS NULL/,
    );
    assert.match(table, /photo_event_id IS NOT NULL/);
    for (const column of ["is_public", "featured_opt_in", "show_upcoming"])
      assert.ok(table.includes(`${column} boolean NOT NULL DEFAULT false`));
    assert.ok(
      queries.every(
        (sql) => !/^(DROP TABLE|DELETE FROM|TRUNCATE)\b/i.test(sql),
      ),
    );
    const notifications = queries.find((sql) =>
      sql.startsWith("ALTER TABLE notifications ADD CONSTRAINT"),
    );
    assert.ok(notifications);
    assert.match(notifications, /'public_profile_approved'/);
    assert.match(notifications, /'public_profile_hidden'/);
  });
});
