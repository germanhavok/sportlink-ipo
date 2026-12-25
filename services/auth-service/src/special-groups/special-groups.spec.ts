import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { ApiException } from "../common/api-exception";
import { createTestContext } from "../testing/fixtures";
import { SpecialGroupsService } from "./special-groups.service";
import {
  CreateSpecialGroupDto,
  UpdateSpecialGroupDto,
} from "./special-group.dto";
import { CreateEventDto, UpdateEventDto } from "../events/dto/event-input.dto";
import { ListEventsQueryDto } from "../events/dto/event-query.dto";
import { UserRole } from "../users/user-role.enum";
const status = (value: number) => (error: unknown) =>
  error instanceof ApiException && error.getStatus() === value;
function context() {
  const ctx = createTestContext();
  return {
    ...ctx,
    service: new SpecialGroupsService(ctx.persistence.specialGroups),
  };
}
describe("специальные группы", () => {
  it("создание, порядок, архив, восстановление, уникальные нормализованные названия", async () => {
    const { service } = context();
    const group = await service.create({ name: "  Люди 65+  ", sortOrder: 20 });
    assert.equal(group.name, "Люди 65+");
    assert.equal(group.description, "");
    const first = await service.create({ name: "Беременные", sortOrder: 10 });
    assert.deepEqual(
      (await service.list()).map((g) => g.id),
      [first.id, group.id],
    );
    await assert.rejects(service.create({ name: "люди 65+" }), status(409));
    await service.create({ name: "Ёж" });
    await assert.rejects(service.create({ name: "еж" }), status(409));
    await assert.rejects(
      service.update(group.id, { name: "беременные" }),
      status(409),
    );
    await service.update(group.id, { isArchived: true });
    assert.ok(!(await service.list()).some((g) => g.id === group.id));
    assert.ok(
      (await service.list(true)).find((g) => g.id === group.id)?.isArchived,
    );
    await assert.rejects(service.validateSelection(group.id), status(400));
    await service.validateSelection(group.id, group.id);
    await service.validatePreferredIds([group.id], [group.id]);
    await assert.rejects(
      service.validatePreferredIds([group.id], []),
      status(400),
    );
    await assert.rejects(service.validateSelection(999), status(400));
    await service.update(group.id, { isArchived: false });
    await service.validateSelection(group.id);
    await assert.rejects(
      service.update(999, { name: "Название" }),
      status(404),
    );
  });
  it("DTO отвергают неверные значения, массив группы и null в query", async () => {
    for (const body of [
      { name: " " },
      { name: "a", sortOrder: -1 },
      { name: "a", description: null },
      { name: "a", sortOrder: 1.5 },
    ])
      assert.ok(
        (await validate(plainToInstance(CreateSpecialGroupDto, body))).length,
      );
    assert.equal(
      (
        await validate(
          plainToInstance(UpdateSpecialGroupDto, { isArchived: true }),
        )
      ).length,
      0,
    );
    for (const value of [[1], 0, -1, 1.5, "1"]) {
      assert.ok(
        (
          await validate(
            plainToInstance(UpdateEventDto, { specialGroupId: value }),
          )
        ).length,
      );
    }
    assert.equal(
      (
        await validate(
          plainToInstance(UpdateEventDto, { specialGroupId: null }),
        )
      ).length,
      0,
    );
    for (const value of [null, [1], "0", "abc"])
      assert.ok(
        (
          await validate(
            plainToInstance(ListEventsQueryDto, { specialGroupId: value }),
          )
        ).length,
      );
  });
  it("мероприятия показывают группу всем; строгий фильтр, архив и очистка PATCH", async () => {
    const { service, persistence, events } = context();
    const user = await persistence.users.create({
      login: "test-user",
      name: "Участник",
      passwordHash: "hash",
      role: UserRole.User,
    });
    const actor = { id: user.id, role: UserRole.User, sessionId: "test" };
    const group = await service.create({ name: "Люди 65+" });
    const input: CreateEventDto = {
      sportId: 1,
      title: "Прогулка",
      description: "Вместе",
      location: "Парк",
      latitude: 55,
      longitude: 37,
      startsAt: "2026-10-20T12:00:00Z",
    };
    const event = await events.create(
      { ...input, specialGroupId: group.id },
      actor,
    );
    await events.create(input, actor);
    assert.equal((await events.list({})).total, 2);
    assert.equal(
      (await events.list({ specialGroupId: group.id, search: "Прогулка" }))
        .total,
      1,
    );
    assert.equal((await events.list({ specialGroupId: 999 })).total, 0);
    assert.equal(
      (await events.publicCard(event.id)).specialGroup?.name,
      group.name,
    );
    await service.update(group.id, { isArchived: true });
    const updated = await events.update(event.id, actor, event.version, {
      title: "Новая прогулка",
      specialGroupId: group.id,
    });
    assert.equal(updated.specialGroup?.isArchived, true);
    assert.equal(
      (
        await events.update(event.id, actor, updated.version, {
          description: "Описание",
        })
      ).specialGroupId,
      group.id,
    );
    await assert.rejects(
      events.create({ ...input, specialGroupId: group.id }, actor),
      status(400),
    );
    await assert.rejects(
      events.create({ ...input, specialGroupId: 999 }, actor),
      status(400),
    );
    const current = await persistence.events.findById(event.id);
    const cleared = await events.update(event.id, actor, current!.version, {
      specialGroupId: null,
    });
    assert.equal(cleared.specialGroupId, null);
    assert.equal(cleared.specialGroup, null);
  });
});
