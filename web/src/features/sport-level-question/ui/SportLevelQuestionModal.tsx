'use client';

import type { ISkillLevel } from '@/entities/event';
import { LEVEL_OPTIONS } from '@/features/participant-profile/model/levels';
import { getSportRoleOptions } from '@/features/participant-profile/model/sports';
import { getApiErrorMessage } from '@/shared/api/errors';
import { getSportQueryOptions } from '@/shared/api/sports/api/getSport';
import { cn } from '@/shared/lib/cn';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  ghostButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Modal } from '@heroui/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { buildSportLevelBody, getInitialRoleCodes, getStepAfterLevel, type ISportLevelAnswer } from '../model/requests';
import { useSportLevelQuestionStore, type ISportLevelRequest } from '../model/store';
import { useSaveSportLevel } from '../model/useSaveSportLevel';

type IStep = 'level' | 'roles' | 'error';

interface IRolesFormValues {
  roleCodes: string[];
}

const levelButtonClassName = cn(
  'flex h-auto min-h-14 w-full flex-col items-start justify-center gap-0.5 rounded-xl border-2 px-4 py-3 text-start',
  'border-zinc-500 bg-background text-foreground hover:border-foreground',
  'motion-safe:transition-colors motion-safe:duration-200 motion-safe:ease-in-out',
  'outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2',
  'data-[disabled=true]:opacity-50',
);

interface ISportLevelQuestionProps {
  request: ISportLevelRequest;
  isOpen: boolean;
  onFinish: () => void;
}

/**
 * Спрашивает уровень и роли шаблона, если роль ещё не выбрана при записи; при сбое предлагает повторить сохранение.
 * Закрытие окна продолжает запись и сохраняет выбранный уровень.
 */
const SportLevelQuestion = ({ request, isOpen, onFinish }: ISportLevelQuestionProps) => {
  const queryClient = useQueryClient();
  const sportQuery = useQuery(getSportQueryOptions(request.sportId));
  const saveLevel = useSaveSportLevel();
  const [step, setStep] = useState<IStep>('level');
  const [level, setLevel] = useState<ISkillLevel | null>(null);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);
  const [lastAnswer, setLastAnswer] = useState<ISportLevelAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const roleOptions = getSportRoleOptions(sportQuery.data);
  const availableRoleCodes = roleOptions.map((option) => option.value);
  const rolesForm = useForm<IRolesFormValues>({ defaultValues: { roleCodes: [] } });
  const isBusy = saveLevel.isPending || isLoadingRoles;
  const sportTitle = `«${request.sportName}»`;

  const save = async (answer: ISportLevelAnswer, roleCodes: readonly string[]) => {
    setLastAnswer(answer);
    setError(null);
    try {
      await saveLevel.mutateAsync({
        sportId: request.sportId,
        body: buildSportLevelBody(answer, request.savedRoleCodes, roleCodes),
      });
      onFinish();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Не удалось сохранить уровень.'));
      setStep('error');
    }
  };

  const chooseLevel = async (value: ISkillLevel) => {
    setLevel(value);
    setIsLoadingRoles(true);
    const sport = await queryClient.ensureQueryData(getSportQueryOptions(request.sportId)).catch(() => undefined);
    setIsLoadingRoles(false);
    const roleCodes = getSportRoleOptions(sport).map((option) => option.value);

    if (getStepAfterLevel(roleCodes, request.hasSelectedRole) === 'roles') {
      rolesForm.reset({ roleCodes: getInitialRoleCodes(request.savedRoleCodes, roleCodes) });
      setStep('roles');
      return;
    }

    await save({ level: value, selectedRoleCodes: null }, roleCodes);
  };

  const skipRoles = () => level && save({ level, selectedRoleCodes: null }, availableRoleCodes);
  const submitRoles = rolesForm.handleSubmit(({ roleCodes }) =>
    level ? save({ level, selectedRoleCodes: roleCodes }, availableRoleCodes) : undefined,
  );

  const dismiss = () => {
    if (isBusy) {
      return;
    }
    if (step === 'roles') {
      void skipRoles();
      return;
    }
    onFinish();
  };

  const hasRolesStep = getStepAfterLevel(availableRoleCodes, request.hasSelectedRole) === 'roles';
  const isRolesStepPending = sportQuery.isLoading && !request.hasSelectedRole;

  return (
    <Modal.Root isOpen={isOpen} onOpenChange={(open) => !open && dismiss()}>
      <Modal.Backdrop className="bg-foreground/30" isDismissable={!isBusy}>
        <Modal.Container placement="center">
          <Modal.Dialog className="w-full max-w-140 rounded-xl bg-background p-6 tablet-sm:p-8">
            <Modal.CloseTrigger aria-label="Закрыть и продолжить запись" isDisabled={isBusy} />

            {step === 'level' && (
              <>
                <Modal.Header className="flex flex-col gap-2 pe-8">
                  {/* Число шагов зависит от ролей шаблона: пока справочник грузится, место под счётчик занимает скелетон */}
                  {isRolesStepPending ? (
                    <div role="status" aria-label="Загружаем шаги">
                      <span className="sr-only">Загружаем шаги…</span>
                      <Skeleton className="h-5 rounded-lg" containerClassName="w-20" />
                    </div>
                  ) : (
                    hasRolesStep && <p className="text-sm text-zinc-600">Шаг 1 из 2</p>
                  )}
                  <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                    Ваш уровень в виде {sportTitle}?
                  </Modal.Heading>
                  <p className="text-body-large text-zinc-700">
                    Спросим один раз — чтобы предлагать встречи по силам. Изменить ответ можно в профиле.
                  </p>
                </Modal.Header>
                <Modal.Body className="mt-5 flex flex-col gap-5">
                  <div role="group" aria-label="Уровень" className="flex flex-col gap-2">
                    {LEVEL_OPTIONS.map((option) => {
                      const isChosen = isBusy && level === option.value;
                      return (
                        <Button
                          key={option.value}
                          type="button"
                          className={levelButtonClassName}
                          isDisabled={isBusy}
                          isPending={isChosen}
                          onPress={() => void chooseLevel(option.value as ISkillLevel)}
                        >
                          <span className="text-base font-semibold">{option.label}</span>
                          <span className="text-sm font-normal text-zinc-600">
                            {isChosen ? 'Сохраняем…' : option.description}
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    type="button"
                    className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto tablet-sm:self-start')}
                    isDisabled={isBusy}
                    onPress={onFinish}
                  >
                    Пропустить
                  </Button>
                </Modal.Body>
              </>
            )}

            {step === 'roles' && (
              <>
                <Modal.Header className="flex flex-col gap-2 pe-8">
                  <p className="text-sm text-zinc-600">Шаг 2 из 2</p>
                  <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                    Кем играете?
                  </Modal.Heading>
                  <p className="text-body-large text-zinc-700">
                    Вид спорта {sportTitle}. Можно выбрать несколько — подскажем, где нужен именно такой игрок.
                  </p>
                </Modal.Header>
                <Modal.Body className="mt-5">
                  <form noValidate className="flex flex-col gap-5" onSubmit={(event) => void submitRoles(event)}>
                    <FormChoiceChips<IRolesFormValues>
                      mode="multiple"
                      name="roleCodes"
                      control={rolesForm.control}
                      label="Роли"
                      options={roleOptions}
                    />
                    <div className="flex flex-col gap-3 tablet-sm:flex-row">
                      <Button
                        type="submit"
                        className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                        isPending={saveLevel.isPending}
                      >
                        {saveLevel.isPending ? 'Сохраняем…' : 'Готово'}
                      </Button>
                      <Button
                        type="button"
                        className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                        isDisabled={isBusy}
                        onPress={() => void skipRoles()}
                      >
                        Пропустить
                      </Button>
                      <Button
                        type="button"
                        className={cn(ghostButtonClassName, 'w-full tablet-sm:ms-auto tablet-sm:w-auto')}
                        isDisabled={isBusy}
                        onPress={() => setStep('level')}
                      >
                        <ArrowLeft aria-hidden="true" width={18} height={18} />
                        Назад
                      </Button>
                    </div>
                  </form>
                </Modal.Body>
              </>
            )}

            {step === 'error' && (
              <>
                <Modal.Header className="pe-8">
                  <Modal.Heading className="text-subtitle font-semibold text-foreground tablet-sm:text-title">
                    Уровень не сохранился
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className="mt-5 flex flex-col gap-5">
                  <ErrorAlert message={error ?? 'Не удалось сохранить уровень.'} />
                  <p className="text-body-large text-zinc-700">
                    На запись это не влияет. Уровень можно указать позже в профиле.
                  </p>
                  <div className="flex flex-col gap-3 tablet-sm:flex-row">
                    <Button
                      type="button"
                      className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
                      isDisabled={isBusy}
                      onPress={onFinish}
                    >
                      Продолжить запись
                    </Button>
                    <Button
                      type="button"
                      className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
                      isPending={saveLevel.isPending}
                      onPress={() => lastAnswer && void save(lastAnswer, availableRoleCodes)}
                    >
                      {saveLevel.isPending ? 'Сохраняем…' : 'Повторить'}
                    </Button>
                  </div>
                </Modal.Body>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal.Root>
  );
};

/**
 * Вопрос «Ваш уровень в …?» перед первой записью на вид спорта. Монтируется один раз в корневом layout;
 * открывает его `beforeJoin` из `useSportLevelQuestion`.
 */
export const SportLevelQuestionModal = () => {
  const request = useSportLevelQuestionStore((store) => store.request);
  const finish = useSportLevelQuestionStore((store) => store.finish);

  // Пока окно закрывается, показываем последний вопрос, а не пустое окно.
  const [shownRequest, setShownRequest] = useState(request);
  if (request !== undefined && request !== shownRequest) {
    setShownRequest(request);
  }

  if (!shownRequest) {
    return null;
  }

  return (
    <SportLevelQuestion
      key={shownRequest.id}
      request={shownRequest}
      isOpen={request?.id === shownRequest.id}
      onFinish={finish}
    />
  );
};
