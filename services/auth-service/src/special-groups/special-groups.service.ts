import { Inject, Injectable } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import {
  SPECIAL_GROUPS_REPOSITORY,
  SpecialGroupsRepository,
} from "./special-groups.repository";
import {
  CreateSpecialGroupDto,
  UpdateSpecialGroupDto,
} from "./special-group.dto";
@Injectable()
export class SpecialGroupsService {
  constructor(
    @Inject(SPECIAL_GROUPS_REPOSITORY)
    private readonly repository: SpecialGroupsRepository,
  ) {}
  list(includeArchived = false) {
    return this.repository.list(includeArchived);
  }
  create(dto: CreateSpecialGroupDto) {
    return this.repository.create({
      name: dto.name.trim(),
      description: dto.description?.trim() ?? "",
      sortOrder: dto.sortOrder ?? 0,
    });
  }
  update(id: number, dto: UpdateSpecialGroupDto) {
    const values = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    if (!Object.keys(values).length)
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    if (dto.name !== undefined) values.name = dto.name.trim();
    if (dto.description !== undefined)
      values.description = dto.description.trim();
    return this.repository.update(id, values);
  }
  async validateSelection(
    id: number | null | undefined,
    existingId?: number | null,
  ): Promise<void> {
    if (id == null) return;
    await this.validatePreferredIds(
      [id],
      existingId == null ? [] : [existingId],
    );
  }
  async validatePreferredIds(
    ids: number[],
    existingIds: readonly number[],
  ): Promise<void> {
    if (
      !Array.isArray(ids) ||
      ids.length > 100 ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isInteger(id) || id <= 0 || id > 2147483647)
    )
      throw ApiException.badRequest("Некорректный выбор специальных групп");
    if (!ids.length) return;
    const groups = await this.repository.findByIds(ids);
    if (
      groups.length !== ids.length ||
      groups.some(
        (group) => group.isArchived && !existingIds.includes(group.id),
      )
    )
      throw ApiException.badRequest(
        "Выберите существующую неархивную специальную группу",
      );
  }
}
