import { ApiException } from "../common/api-exception";
import { SpecialGroup } from "../special-groups/special-group.entity";
import { SpecialGroupsRepository } from "../special-groups/special-groups.repository";
import type { InMemoryStore } from "./in-memory-persistence";

const normalizedName = (name: string): string =>
  name.trim().replace(/\s+/g, " ").toLowerCase().replace(/ё/g, "е");

/** Повторяет уникальность и порядок словаря без подключения к БД. */
export class InMemorySpecialGroupsRepository implements SpecialGroupsRepository {
  constructor(private readonly store: InMemoryStore) {}

  async list(includeArchived: boolean): Promise<SpecialGroup[]> {
    return structuredClone(
      this.store.state.specialGroups
        .filter((group) => includeArchived || !group.isArchived)
        .sort(
          (a, b) =>
            a.sortOrder - b.sortOrder ||
            a.name.localeCompare(b.name) ||
            a.id - b.id,
        ),
    );
  }

  async findByIds(ids: readonly number[]): Promise<SpecialGroup[]> {
    return structuredClone(
      this.store.state.specialGroups.filter((group) => ids.includes(group.id)),
    );
  }

  async create(values: {
    name: string;
    description: string;
    sortOrder: number;
  }): Promise<SpecialGroup> {
    this.assertUnique(values.name);
    const group: SpecialGroup = {
      id: ++this.store.state.specialGroupsSequence,
      ...values,
      isArchived: false,
    };
    this.store.state.specialGroups.push(group);
    return structuredClone(group);
  }

  async update(
    id: number,
    values: Partial<
      Pick<SpecialGroup, "name" | "description" | "sortOrder" | "isArchived">
    >,
  ): Promise<SpecialGroup> {
    const group = this.store.state.specialGroups.find((item) => item.id === id);
    if (!group) throw new ApiException(404, "Специальная группа не найдена");
    if (values.name !== undefined) this.assertUnique(values.name, id);
    Object.assign(group, values);
    return structuredClone(group);
  }

  private assertUnique(name: string, id?: number): void {
    if (
      this.store.state.specialGroups.some(
        (group) =>
          group.id !== id &&
          normalizedName(group.name) === normalizedName(name),
      )
    ) {
      throw new ApiException(409, "Группа с таким названием уже существует");
    }
  }
}
