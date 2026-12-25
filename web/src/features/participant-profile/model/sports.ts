import type { ISport } from '@/shared/api/sports/model/types';
import type { IChoiceOption } from '@/shared/ui/form/model/types';

interface ISportRole {
  code: string;
  name: string;
}

/**
 * Вид спорта, у которого может быть шаблон с ролями. Шаблон в `SportDto` появится с C1b;
 * до этого ролей нет, и выбор «Кем играете?» не показывается.
 */
type ISportWithTemplate = ISport & { template?: { roles?: ISportRole[] } | null };

/** Плитки «Чем хотите заниматься?»: только виды из справочника — свои варианты в интересы не попадают. */
export const getSportChoiceOptions = (sports: readonly ISport[]): IChoiceOption[] =>
  sports.filter((sport) => sport.isAdminDefined).map((sport) => ({ value: String(sport.id), label: sport.name }));

/** Роли из шаблона вида спорта для чипов «Кем играете?». */
export const getSportRoleOptions = (sport: ISportWithTemplate | undefined): IChoiceOption[] =>
  (sport?.template?.roles ?? []).map((role) => ({ value: role.code, label: role.name }));
