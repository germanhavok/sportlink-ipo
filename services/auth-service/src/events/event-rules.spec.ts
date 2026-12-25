import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ActivityFormat, RegistrationMode } from "./activity-format";
import { resolveEventValues, requireFutureStart } from "./event-rules";
import { CreateEventDto, UpdateEventDto } from "./dto/event-input.dto";
import { SkillLevel } from "../profiles/profile-enums";
import { EventValues } from "./events.types";

const DEFAULT = ActivityFormat.OpenGroup;
const ISO = "2999-01-01T10:00:00Z";

function create(overrides: Partial<CreateEventDto> = {}): CreateEventDto {
  const dto = new CreateEventDto();
  Object.assign(
    dto,
    {
      sportId: 1,
      title: "Турнир",
      description: "Описание",
      location: "Москва",
      latitude: 55.75,
      longitude: 37.61,
      registrationMode: RegistrationMode.Free,
      startsAt: ISO,
    },
    overrides,
  );
  return dto;
}

const validFor: Partial<Record<ActivityFormat, Partial<CreateEventDto>>> = {
  [ActivityFormat.OpenGroup]: {},
  [ActivityFormat.PlayerGame]: { minParticipants: 2, maxParticipants: 4 },
  [ActivityFormat.HeadToHead]: {
    minParticipants: 2,
    maxParticipants: 4,
    levelMin: SkillLevel.Intermediate,
  },
  [ActivityFormat.CoachedSession]: { maxParticipants: 6, hostName: "Тренер" },
  [ActivityFormat.Team]: { registrationMode: RegistrationMode.Application },
};

describe("resolveEventValues — форматы", () => {
  for (const format of Object.values(ActivityFormat)) {
    it(`принимает корректный формат ${format}`, () => {
      const result = resolveEventValues(
        create({ format, ...validFor[format] }),
        DEFAULT,
      );
      assert.equal(result.format, format);
    });
  }

  const invalidFor: [ActivityFormat, Partial<CreateEventDto>][] = [
    [ActivityFormat.PlayerGame, { minParticipants: 2 }],
    [
      ActivityFormat.HeadToHead,
      { minParticipants: 1, maxParticipants: 4, skillLevel: "B" },
    ],
    [ActivityFormat.HeadToHead, { minParticipants: 2, maxParticipants: 4 }],
    [ActivityFormat.CoachedSession, { maxParticipants: 6 }],
    [ActivityFormat.Team, { registrationMode: RegistrationMode.Free }],
    [
      ActivityFormat.Team,
      { registrationMode: RegistrationMode.Application, minParticipants: 2 },
    ],
  ];
  for (const [format, overrides] of invalidFor) {
    it(`отклоняет некорректный формат ${format}: ${JSON.stringify(overrides)}`, () => {
      assert.throws(() =>
        resolveEventValues(create({ format, ...overrides }), DEFAULT),
      );
    });
  }
});

describe("resolveEventValues — общие правила", () => {
  it("требует обязательные поля создания", () => {
    const dto = new CreateEventDto();
    assert.throws(() => resolveEventValues(dto, DEFAULT));
  });

  it("подставляет формат спорта по умолчанию", () => {
    const result = resolveEventValues(
      create({ minParticipants: 2, maxParticipants: 4 }),
      ActivityFormat.PlayerGame,
    );
    assert.equal(result.format, ActivityFormat.PlayerGame);
  });

  it("сливает только определённые поля PATCH с текущими значениями", () => {
    const current: EventValues = resolveEventValues(
      create({
        format: ActivityFormat.PlayerGame,
        minParticipants: 2,
        maxParticipants: 4,
      }),
      DEFAULT,
    );
    const patch = new UpdateEventDto();
    patch.title = "Новое название";
    const merged = resolveEventValues(patch, DEFAULT, current);
    assert.equal(merged.title, "Новое название");
    assert.equal(merged.format, current.format);
    assert.equal(merged.minParticipants, 2);
    assert.equal(merged.maxParticipants, 4);
  });

  it("очищает nullable-поле значением null", () => {
    const current = resolveEventValues(create({ skillLevel: "A" }), DEFAULT);
    assert.equal(current.skillLevel, "A");
    const patch = new UpdateEventDto();
    patch.skillLevel = null;
    assert.equal(resolveEventValues(patch, DEFAULT, current).skillLevel, null);
  });

  it("отклоняет null в обязательном поле", () => {
    const patch = new UpdateEventDto();
    patch.sportId = null as unknown as number;
    assert.throws(() =>
      resolveEventValues(patch, DEFAULT, resolveEventValues(create(), DEFAULT)),
    );
  });

  it("отклоняет цену даже при прямом вызове чистых правил", () => {
    assert.throws(() =>
      resolveEventValues(Object.assign(create(), { priceMinor: 0 }), DEFAULT),
    );
    assert.throws(() =>
      resolveEventValues(Object.assign(create(), { currency: "RUB" }), DEFAULT),
    );
  });
});

describe("resolveEventValues — границы и даты", () => {
  it("принимает ISO со сдвигом и отклоняет без пояса", () => {
    assert.equal(
      resolveEventValues(
        create({ startsAt: "2999-01-01T10:00:00+03:00" }),
        DEFAULT,
      ).startsAt instanceof Date,
      true,
    );
    assert.throws(() =>
      resolveEventValues(create({ startsAt: "2999-01-01T10:00:00" }), DEFAULT),
    );
  });

  it("отклоняет несуществующую дату и некорректный пояс", () => {
    assert.throws(() =>
      resolveEventValues(create({ startsAt: "2026-02-30T10:00:00Z" }), DEFAULT),
    );
    assert.throws(() =>
      resolveEventValues(
        create({ startsAt: "2999-01-01T10:00:00+99:00" }),
        DEFAULT,
      ),
    );
  });

  it("отклоняет окончание не позже начала", () => {
    assert.throws(() =>
      resolveEventValues(create({ endsAt: "2998-01-01T10:00:00Z" }), DEFAULT),
    );
  });

  it("отклоняет выход за границы возраста и участников", () => {
    assert.throws(() => resolveEventValues(create({ maxAge: 121 }), DEFAULT));
    assert.throws(() => resolveEventValues(create({ minAge: -1 }), DEFAULT));
    assert.throws(() =>
      resolveEventValues(
        create({ minParticipants: 0, maxParticipants: 2 }),
        DEFAULT,
      ),
    );
  });

  it("проверяет будущее начала на границе now", () => {
    const now = new Date("2999-01-01T10:00:00Z");
    assert.throws(() => requireFutureStart(new Date(now), now));
    assert.doesNotThrow(() =>
      requireFutureStart(new Date(now.getTime() + 1), now),
    );
  });
});
