import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { ActivityFormat, RegistrationMode } from "../events/activity-format";
import { ActivityEvent } from "../events/activity-event.entity";
import { applyEventTemplate } from "../events/event-template";
import { resolveEventValues } from "../events/event-rules";
import { LocationType } from "../events/events.types";
import { SPORT_CATALOG_SEEDS } from "../migrations/sport-catalog-seeds";
import { SkillLevel } from "../profiles/profile-enums";
import { SportDto } from "./dto/sport.dto";
import { SportRoleDto } from "./dto/sport-template.dto";
import { normalizeCatalogTemplate } from "./normalize-catalog-template";
import { Sport } from "./sport.entity";
import { SportTemplate } from "./sport-template";

test("устаревшие коды получают свободные значения без изменения исходных ролей", () => {
  const template = Object.assign(new SportTemplate(), {
    roles: [
      { code: "вратарь", name: "Вратарь", defaultCount: 1 },
      { code: "role_1", name: "Игрок", defaultCount: 2 },
      { code: "Goal-keeper", name: "Запасной", defaultCount: 1 },
    ],
  });
  const original = structuredClone(template);
  const result = normalizeCatalogTemplate(ActivityFormat.PlayerGame, template);
  assert.deepEqual(
    result.roles.map((role) => role.code),
    ["role_2", "role_1", "role_3"],
  );
  assert.deepEqual(template, Object.assign(new SportTemplate(), original));
  assert.deepEqual(
    normalizeCatalogTemplate(ActivityFormat.PlayerGame, result),
    result,
  );
  assert.deepEqual(
    result.roles.map(({ name, defaultCount }) => ({ name, defaultCount })),
    template.roles.map(({ name, defaultCount }) => ({ name, defaultCount })),
  );
});

test("каждый из 150 шаблонов каталога одинаково читается и проходит правила публикации", () => {
  assert.equal(SPORT_CATALOG_SEEDS.length, 150);
  for (const [index, seed] of SPORT_CATALOG_SEEDS.entries()) {
    const format =
      seed.template.format === "training"
        ? ActivityFormat.CoachedSession
        : seed.template.format === "individual" ||
            seed.template.format === "tournament"
          ? ActivityFormat.OpenGroup
          : (seed.template.format as ActivityFormat);
    const sport = Object.assign(new Sport(), {
      id: index + 1,
      name: seed.name,
      isAdminDefined: true,
      defaultFormat: format,
      version: 1,
      template: Object.assign(
        new SportTemplate(),
        structuredClone(seed.template),
        {
          registrationMode: RegistrationMode.Free,
        },
      ),
    });
    const original = structuredClone(sport.template);
    const publicSport = SportDto.fromEntity(sport);
    const online = publicSport.template.locationType === LocationType.Online;
    const applied = applyEventTemplate(
      {
        sportId: sport.id,
        title: seed.name,
        description: "Встреча сообщества",
        startsAt: "2026-11-01T12:00:00Z",
        location: online ? "Онлайн" : "Спортивная площадка",
        latitude: online ? null : 55.75,
        longitude: online ? null : 37.61,
        onlinePlatform: online ? "Discord" : null,
        hostName: "Тренер",
        levelMin: SkillLevel.Beginner,
      },
      sport,
    );
    const values = resolveEventValues(applied.input, format);
    assert.deepEqual(values.roles, publicSport.template.roles, seed.name);
    assert.equal(values.teamCount, publicSport.template.teamCount, seed.name);
    assert.equal(values.teamSize, publicSport.template.teamSize, seed.name);
    assert.equal(
      values.minParticipants,
      publicSport.template.minParticipants,
      seed.name,
    );
    assert.equal(
      values.maxParticipants,
      publicSport.template.maxParticipants,
      seed.name,
    );
    for (const role of publicSport.template.roles) {
      assert.deepEqual(
        validateSync(plainToInstance(SportRoleDto, role)),
        [],
        seed.name,
      );
    }
    assert.deepEqual(structuredClone(sport.template), original, seed.name);
    assert.throws(() =>
      resolveEventValues(
        {
          ...applied.input,
          roles: [{ code: "нельзя", name: "Игрок", defaultCount: 1 }],
        },
        format,
      ),
    );
  }
});

test("обновление существующей встречи сохраняет её исходный снимок", () => {
  const template = Object.assign(new SportTemplate(), {
    roles: [{ code: "игрок", name: "Игрок", defaultCount: 1 }],
  });
  const sport = Object.assign(new Sport(), {
    id: 1,
    isAdminDefined: true,
    defaultFormat: ActivityFormat.OpenGroup,
    template,
  });
  const current = Object.assign(new ActivityEvent(), {
    sportId: 1,
    templateSnapshot: { format: ActivityFormat.OpenGroup, template },
  });
  const applied = applyEventTemplate(
    { title: "Другое название" },
    sport,
    current,
  );
  assert.equal(applied.snapshot, current.templateSnapshot);
  assert.equal(applied.snapshot?.template.roles[0].code, "игрок");
});
