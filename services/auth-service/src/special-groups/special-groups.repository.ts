import { SpecialGroup } from "./special-group.entity";
export const SPECIAL_GROUPS_REPOSITORY = Symbol("SPECIAL_GROUPS_REPOSITORY");
export type SpecialGroupValues = Pick<
  SpecialGroup,
  "name" | "description" | "sortOrder"
>;
export type SpecialGroupChanges = Partial<
  SpecialGroupValues & Pick<SpecialGroup, "isArchived">
>;
export interface SpecialGroupsRepository {
  list(includeArchived: boolean): Promise<SpecialGroup[]>;
  findByIds(ids: readonly number[]): Promise<SpecialGroup[]>;
  create(values: SpecialGroupValues): Promise<SpecialGroup>;
  update(id: number, values: SpecialGroupChanges): Promise<SpecialGroup>;
}
