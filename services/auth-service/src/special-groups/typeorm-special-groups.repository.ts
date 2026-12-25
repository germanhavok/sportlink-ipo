import { EntityManager, In, QueryFailedError } from "typeorm";
import { ApiException } from "../common/api-exception";
import { SpecialGroup } from "./special-group.entity";
import {
  SpecialGroupsRepository,
  SpecialGroupValues,
  SpecialGroupChanges,
} from "./special-groups.repository";
export class TypeOrmSpecialGroupsRepository implements SpecialGroupsRepository {
  constructor(private readonly manager: EntityManager) {}
  list(includeArchived: boolean) {
    return this.manager
      .getRepository(SpecialGroup)
      .find({
        where: includeArchived ? {} : { isArchived: false },
        order: { sortOrder: "ASC", name: "ASC", id: "ASC" },
      });
  }
  findByIds(ids: readonly number[]) {
    return ids.length
      ? this.manager.getRepository(SpecialGroup).findBy({ id: In([...ids]) })
      : Promise.resolve([]);
  }
  async create(values: SpecialGroupValues) {
    try {
      return await this.manager
        .getRepository(SpecialGroup)
        .save(this.manager.getRepository(SpecialGroup).create(values));
    } catch (error) {
      return duplicate(error);
    }
  }
  async update(id: number, values: SpecialGroupChanges) {
    try {
      const result = await this.manager
        .getRepository(SpecialGroup)
        .update(id, values);
      if (!result.affected)
        throw ApiException.notFound("Специальная группа не найдена");
      return await this.manager
        .getRepository(SpecialGroup)
        .findOneByOrFail({ id });
    } catch (error) {
      return duplicate(error);
    }
  }
}
function duplicate(error: unknown): never {
  if (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === "23505"
  )
    throw ApiException.conflict("Группа с таким названием уже существует");
  throw error;
}
