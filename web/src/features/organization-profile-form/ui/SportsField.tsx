'use client';

import type { ISport } from '@/shared/api/sports/model/types';
import { Skeleton } from '@/shared/ui/Skeleton';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, CheckboxGroup, Description, FieldError, Input, Label, TextField } from '@heroui/react';
import { useState } from 'react';
import { Control, useController } from 'react-hook-form';
import { ORGANIZATION_LIMITS } from '../model/limits';
import { IOrganizationProfileFormValues, sportNameValidator } from '../model/schema';
import { addCustomSport, getAddCustomSportMessage } from '../model/sports';

export interface ISportsFieldProps {
  control: Control<IOrganizationProfileFormValues>;
  sports: ISport[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

/** Рендерит мультивыбор с поиском и своими видами спорта, перепроверяя общий лимит после каждого изменения. */
export const SportsField = ({ control, sports, isLoading, isError, onRetry }: ISportsFieldProps) => {
  const { field: sportIdsField, fieldState: sportIdsState, formState } = useController({ control, name: 'sportIds' });
  const { field: newSportNamesField, fieldState: newSportNamesState } = useController({
    control,
    name: 'newSportNames',
  });
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [draftError, setDraftError] = useState<string>();
  const [statusMessage, setStatusMessage] = useState('');

  const isDisabled = formState.isSubmitting;
  const showErrors = formState.isSubmitted || sportIdsState.isTouched || newSportNamesState.isTouched;
  const listError = showErrors
    ? (sportIdsState.error?.message ?? newSportNamesState.error?.message ?? newSportNamesState.error?.root?.message)
    : undefined;

  const selectedIds = sportIdsField.value;
  const customNames = newSportNamesField.value;
  const filteredSports = sports.filter((sport) =>
    sport.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const isAtLimit = selectedIds.length + customNames.length >= ORGANIZATION_LIMITS.sportsMax;

  const updateSports = (sportIds: number[], newSportNames: string[]) => {
    newSportNamesField.onChange(newSportNames);
    sportIdsField.onChange([...sportIds]);
    sportIdsField.onBlur();
  };

  const handleAdd = () => {
    const parsed = sportNameValidator.safeParse(draft);
    if (!parsed.success) {
      setDraftError(parsed.error.issues[0]?.message);
      setStatusMessage('');
      return;
    }

    const result = addCustomSport({ name: parsed.data, sports, sportIds: selectedIds, newSportNames: customNames });
    if (result.status === 'limit-reached') {
      setDraftError(getAddCustomSportMessage(result));
      setStatusMessage('');
      return;
    }

    updateSports(result.sportIds, result.newSportNames);
    setDraft('');
    setDraftError(undefined);
    setStatusMessage(getAddCustomSportMessage(result));
  };

  const handleRemoveCustom = (name: string) => {
    updateSports(
      selectedIds,
      customNames.filter((customName) => customName !== name),
    );
    setStatusMessage(`«${name}» убран из списка.`);
  };

  return (
    <div className="flex flex-col gap-5">
      <CheckboxGroup
        className="flex flex-col gap-3"
        name={sportIdsField.name}
        value={selectedIds.map(String)}
        onChange={(values) => {
          sportIdsField.onChange(values.map(Number));
          sportIdsField.onBlur();
        }}
        isInvalid={listError !== undefined}
        isDisabled={isDisabled}
        validationBehavior="aria"
      >
        <Label className="text-subtitle font-semibold text-foreground">Виды спорта</Label>
        <Description className="text-base text-zinc-600">
          Выберите от {ORGANIZATION_LIMITS.sportsMin} до {ORGANIZATION_LIMITS.sportsMax} видов спорта. Нужного нет в
          списке — добавьте свой вариант ниже.
        </Description>
        {isLoading && (
          <div role="status" aria-busy="true" aria-label="Загружаем виды спорта">
            <Skeleton loading className="h-12 w-full rounded-xl" />
            <span className="sr-only">Загружаем виды спорта…</span>
          </div>
        )}
        {!isLoading && isError && (
          <div className="flex flex-col items-start gap-2 rounded-lg bg-zinc-100 p-4">
            <p className="text-base text-foreground">
              Не удалось загрузить список видов спорта. Можно попробовать ещё раз или добавить свой вариант вручную.
            </p>
            <Button type="button" className={secondaryButtonClassName} onPress={onRetry}>
              Загрузить ещё раз
            </Button>
          </div>
        )}
        {!isLoading && sports.length > 0 && (
          <details className="rounded-xl border border-border bg-surface">
            <summary className="min-h-12 cursor-pointer rounded-xl px-4 py-3 text-base font-medium outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0">
              Выбрать виды спорта · выбрано {selectedIds.length + customNames.length}
            </summary>
            <div className="flex flex-col gap-3 border-t border-separator p-3">
              <TextField
                type="search"
                aria-label="Поиск видов спорта"
                value={search}
                isDisabled={isDisabled}
                onChange={setSearch}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
              >
                <Input className="min-h-12 w-full text-base" placeholder="Найти вид спорта" />
              </TextField>
              <div className="flex max-h-64 flex-col gap-2 overflow-y-auto overscroll-contain">
                {filteredSports.map((sport) => (
                  <Checkbox
                    key={sport.id}
                    value={String(sport.id)}
                    isDisabled={isDisabled || (isAtLimit && !selectedIds.includes(sport.id))}
                  >
                    <Checkbox.Content className="min-h-12 gap-3">
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <Label className="text-base text-foreground">{sport.name}</Label>
                    </Checkbox.Content>
                  </Checkbox>
                ))}
                {filteredSports.length === 0 && (
                  <p className="p-2 text-base text-zinc-600" role="status">
                    Ничего не найдено. Измените запрос или добавьте свой вид спорта.
                  </p>
                )}
              </div>
            </div>
          </details>
        )}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Выбранные виды спорта">
            {selectedIds.map((id) => (
              <Button
                key={id}
                type="button"
                variant="secondary"
                size="sm"
                className="h-auto min-h-12 px-4 text-base whitespace-normal"
                isDisabled={isDisabled}
                onPress={() =>
                  updateSports(
                    selectedIds.filter((selectedId) => selectedId !== id),
                    customNames,
                  )
                }
                aria-label={`Убрать ${sports.find((sport) => sport.id === id)?.name ?? 'вид спорта'}`}
              >
                {sports.find((sport) => sport.id === id)?.name ?? 'Вид спорта'}
                <Xmark width={14} height={14} aria-hidden="true" />
              </Button>
            ))}
          </div>
        )}
        <FieldError className="text-base">{listError}</FieldError>
      </CheckboxGroup>

      <div className="flex flex-col gap-3">
        <TextField
          className="flex flex-col gap-1.5"
          value={draft}
          onChange={(value) => {
            setDraft(value);
            setDraftError(undefined);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAdd();
            }
          }}
          isInvalid={draftError !== undefined}
          isDisabled={isDisabled || customNames.length >= ORGANIZATION_LIMITS.newSportNamesMax}
          validationBehavior="aria"
        >
          <Label>Свой вид спорта (необязательно)</Label>
          <div className="flex flex-col gap-2 mobile-lg:flex-row">
            <Input
              className="min-h-12 text-base mobile-lg:flex-1"
              placeholder="Например, падел"
              maxLength={ORGANIZATION_LIMITS.sportNameMax}
            />
            <Button
              type="button"
              className={secondaryButtonClassName}
              onPress={handleAdd}
              isDisabled={isDisabled || customNames.length >= ORGANIZATION_LIMITS.newSportNamesMax}
            >
              Добавить
            </Button>
          </div>
          <Description>
            Можно добавить до {ORGANIZATION_LIMITS.newSportNamesMax} своих вариантов, каждый — от{' '}
            {ORGANIZATION_LIMITS.sportNameMin} до {ORGANIZATION_LIMITS.sportNameMax} символов.
          </Description>
          <FieldError>{draftError}</FieldError>
        </TextField>

        <p className="sr-only" aria-live="polite">
          {statusMessage}
        </p>

        {customNames.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-base font-medium text-foreground">Ваши варианты</p>
            <ul className="flex flex-wrap gap-2">
              {customNames.map((name) => (
                <li
                  key={name}
                  className="inline-flex items-center gap-1 rounded-full bg-zinc-100 py-1 pr-1 pl-4 text-base text-foreground"
                >
                  <span className="break-all">{name}</span>
                  <Button
                    isIconOnly
                    variant="ghost"
                    className="size-12 min-w-12 rounded-full text-muted hover:bg-surface-tertiary hover:text-foreground outline-none focus-visible:outline-solid focus-visible:outline-(length:--sl-focus-width) focus-visible:outline-offset-(--sl-focus-offset) focus-visible:outline-focus focus-visible:ring-0"
                    onPress={() => handleRemoveCustom(name)}
                    isDisabled={isDisabled}
                    aria-label={`Убрать «${name}»`}
                  >
                    <Xmark width={18} height={18} className="size-[18px]" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
