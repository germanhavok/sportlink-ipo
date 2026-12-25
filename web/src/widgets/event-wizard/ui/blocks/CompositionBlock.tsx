'use client';

import { EVENT_FORMAT_LABELS, type IActivityFormat } from '@/entities/event';
import {
  createCustomRoleCode,
  formatRolesRu,
  formatTeamsRu,
  getFormatChangePatch,
  getMissingTemplateRoles,
  hasIndividualLimits,
  isTeamFormat,
  EVENT_WIZARD_LIMITS as L,
  type IEventWizardValues,
} from '@/features/event-wizard';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { ghostButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useState } from 'react';
import { Controller, useFieldArray } from 'react-hook-form';
import { LockedField } from './LockedField';
import { OptionalNumberField } from './OptionalNumberField';
import { SET_OPTIONS, type IWizardBlockProps, type IWizardTemplateHints } from './types';

const PEOPLE = ['человек', 'человека', 'человек'] as const;
const TEAMS = ['команда', 'команды', 'команд'] as const;
/** Верхняя граница степпера участников: больше на бесплатной встрече не собирают, а листать дальше неудобно. */
const PARTICIPANTS_STEPPER_MAX = 500;

export interface ICompositionBlockProps extends IWizardBlockProps {
  formats: IActivityFormatMeta[];
  template: IWizardTemplateHints;
}

/**
 * «Состав, команды и роли»: формат, лимиты участников, команды (для игры с составом и командного формата),
 * роли с числом мест без клиентских проверок и ведущий занятия. Закреплённые справочником поля — с замком.
 */
export const CompositionBlock = ({
  control,
  setValue,
  values,
  lockedFields,
  formats,
  template,
}: ICompositionBlockProps) => {
  const { fields, append, remove } = useFieldArray({ control, name: 'roles' });
  const [roleName, setRoleName] = useState('');
  const isLocked = (field: (typeof lockedFields)[number]) => lockedFields.includes(field);
  const teamFormat = isTeamFormat(values.format);
  const teamsLocked = isLocked('teamCount') || isLocked('teamSize');
  const hasTeams = teamFormat && values.teamCount !== null && values.teamSize !== null;
  const missingRoles = getMissingTemplateRoles(template.roles, values.roles);

  const changeFormat = (format: IActivityFormat) => {
    const patch = getFormatChangePatch(values, format);
    for (const [field, value] of Object.entries(patch) as [keyof IEventWizardValues, number | null][]) {
      setValue(field, value, SET_OPTIONS);
    }
    return format;
  };

  const addCustomRole = () => {
    append({ code: createCustomRoleCode(values.roles), name: roleName, capacity: 1 });
    setRoleName('');
  };

  return (
    <div className="flex flex-col gap-6">
      {isLocked('format') ? (
        <LockedField label="Формат" value={EVENT_FORMAT_LABELS[values.format]} />
      ) : (
        <FormSegmented<IEventWizardValues, IActivityFormat>
          control={control}
          name="format"
          label="Формат"
          options={formats.map((meta) => ({
            value: meta.format,
            label: EVENT_FORMAT_LABELS[meta.format] ?? meta.label,
            // Команды закреплены справочником — формат без команд их бы потерял.
            isDisabled: teamsLocked && !isTeamFormat(meta.format),
          }))}
          onFieldChange={changeFormat}
        />
      )}

      {hasIndividualLimits(values.format) ? (
        <div className="grid gap-5 tablet-sm:grid-cols-2">
          <OptionalNumberField
            control={control}
            name="minParticipants"
            label="Минимум участников"
            min={L.participantsMin}
            max={PARTICIPANTS_STEPPER_MAX}
            initial={2}
            unit={PEOPLE}
            emptyLabel="Не важно"
          />
          <OptionalNumberField
            control={control}
            name="maxParticipants"
            label="Максимум участников"
            min={L.participantsMin}
            max={PARTICIPANTS_STEPPER_MAX}
            initial={values.minParticipants ?? 10}
            unit={PEOPLE}
            emptyLabel="Без ограничения"
          />
        </div>
      ) : (
        <p className="text-base text-zinc-600">
          В командном формате люди собираются в команды — общий лимит участников не нужен.
        </p>
      )}

      {teamFormat &&
        (teamsLocked ? (
          <LockedField label="Команды" value={formatTeamsRu(values.teamCount, values.teamSize) ?? 'Без команд'} />
        ) : (
          <div className="grid gap-5 tablet-sm:grid-cols-2">
            <OptionalNumberField
              control={control}
              name="teamCount"
              label="Сколько команд"
              min={L.teamCountMin}
              max={L.teamCountMax}
              initial={2}
              unit={TEAMS}
              emptyLabel="Без команд"
            />
            <OptionalNumberField
              control={control}
              name="teamSize"
              label="Человек в команде"
              min={L.teamSizeMin}
              max={L.teamSizeMax}
              initial={5}
              unit={PEOPLE}
              emptyLabel="Не задано"
            />
          </div>
        ))}

      {isLocked('roles') ? (
        <LockedField label="Роли" value={formatRolesRu(values.roles, hasTeams)} />
      ) : (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 text-body-large">Роли</legend>
          <p className="text-base text-zinc-600">
            {hasTeams ? 'Места указаны для каждой команды. ' : ''}
            Без роли тоже можно записаться — «Любая роль».
          </p>
          {fields.map((role, index) => (
            <div
              key={role.id}
              className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 tablet-sm:flex-row tablet-sm:items-end"
            >
              <FormTextInput<IEventWizardValues>
                control={control}
                name={`roles.${index}.name`}
                label="Название роли"
                className="min-w-0 flex-1"
              />
              <Controller
                control={control}
                name={`roles.${index}.capacity`}
                render={({ field, formState }) => (
                  <TextField
                    name={field.name}
                    value={Number.isNaN(field.value) ? '' : String(field.value)}
                    onChange={(value) => field.onChange(value === '' ? NaN : Number(value))}
                    onBlur={field.onBlur}
                    isDisabled={formState.isSubmitting}
                    validationBehavior="aria"
                    className="flex flex-col gap-1.5"
                  >
                    <Label className="text-body-large">Мест</Label>
                    <Input ref={field.ref} type="number" step="any" className="min-h-12 text-base" />
                  </TextField>
                )}
              />
              <Button
                type="button"
                aria-label={`Убрать роль: ${values.roles[index]?.name ?? ''}`}
                className={ghostButtonClassName}
                onPress={() => remove(index)}
              >
                <TrashBin width={18} height={18} aria-hidden="true" />
                Убрать
              </Button>
            </div>
          ))}

          {missingRoles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {missingRoles.map((role) => (
                <Button
                  key={role.code}
                  type="button"
                  className={secondaryButtonClassName}
                  onPress={() => append({ code: role.code, name: role.name, capacity: role.defaultCount })}
                >
                  <Plus width={18} height={18} aria-hidden="true" />
                  {role.name} ×{role.defaultCount}
                </Button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-end">
            <TextField className="flex min-w-0 flex-1 flex-col gap-1.5" value={roleName} onChange={setRoleName}>
              <Label className="text-body-large">Своя роль</Label>
              <Input
                placeholder="Например, защитник"
                className="min-h-12 text-base"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addCustomRole();
                  }
                }}
              />
            </TextField>
            <Button type="button" className={secondaryButtonClassName} onPress={addCustomRole}>
              <Plus width={18} height={18} aria-hidden="true" />
              Добавить роль
            </Button>
          </div>
        </fieldset>
      )}

      {(values.format === 'coached_session' || values.hostName.trim() !== '') && (
        <FormTextInput<IEventWizardValues>
          control={control}
          name="hostName"
          label="Ведущий или тренер"
          placeholder="Имя ведущего"
          description={values.format === 'coached_session' ? 'Для занятия с тренером — обязательно.' : undefined}
        />
      )}
    </div>
  );
};
