'use client';

import { REGISTRATION_MODE_LABELS, SpecialGroupBadge } from '@/entities/event';
import { getEventSportName } from '@/entities/sport';
import { UserLocationControl, useUserLocation } from '@/features/user-location';
import type { IListedEvent } from '@/shared/api/events/model/types';
import type { ISportInterest, IWeeklyTimeRange } from '@/shared/api/profile/model/types';
import { getSpecialGroupsQueryOptions } from '@/shared/api/special-groups';
import { cn } from '@/shared/lib/cn';
import { getPublicEventRoute } from '@/shared/lib/constants/routesEnum';
import { formatDistanceKm, toNearParam } from '@/shared/lib/geo';
import { pluralRu } from '@/shared/lib/plural';
import { selectChoice } from '@/shared/lib/selection';
import { CardFacts, type ICardFact } from '@/shared/ui/CardFacts';
import { ChoiceChip } from '@/shared/ui/ChoiceChip';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { EventTime } from '@/shared/ui/EventTime';
import { QuizNav } from '@/shared/ui/QuizNav';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  ghostButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Button, Checkbox, Description, FieldError, Input, Label, TextField } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { QUIZ_STEPS } from '../model/draft';
import { findMatchingEvents, matchesPreferredTime, type IMatchingPreferences } from '../model/matching';
import { QuizFlowProgress } from './QuizFlowProgress';
import styles from './QuizMatching.module.css';

export interface IQuizMatchingProps {
  sportIds: number[];
  levels: Record<number, NonNullable<ISportInterest['level']>>;
  preferredTimeRanges: IWeeklyTimeRange[];
  radiusKm: number | null;
  /** Возврат к последнему вопросу квиза — с шага возраста. */
  onBack?: () => void;
  /** Главное действие после подборки: сохранить ответы или вернуться к своей подборке. */
  children?: ReactNode;
}

type IMatchingStep = 'age' | 'conditions' | 'results';

/** Вопросы квиза до подбора и два шага этого экрана: возраст и условия. */
const TOTAL_STEPS = QUIZ_STEPS.length + 2;
const MIN_AGE = 17;
const MAX_AGE = 100;

const LOCATION_OPTIONS = [
  { value: 'any', label: 'Любой' },
  { value: 'offline', label: 'Офлайн', description: 'Встреча на месте' },
  { value: 'online', label: 'Онлайн', description: 'По видеосвязи' },
] as const satisfies readonly { value: IMatchingPreferences['locationType']; label: string; description?: string }[];

const REGISTRATION_OPTIONS = [
  { value: 'any', label: 'Любая' },
  { value: 'free', label: 'Свободная', description: 'Записываетесь сразу' },
  { value: 'application', label: 'По заявке', description: 'Организатор подтверждает' },
] as const satisfies readonly {
  value: IMatchingPreferences['registrationMode'];
  label: string;
  description?: string;
}[];

/** Возвращает возраст из поля ввода, если это целое число от 17 до 100, иначе `null`. */
const parseAge = (input: string): number | null => {
  const value = Number(input.trim());
  return input.trim() !== '' && Number.isInteger(value) && value >= MIN_AGE && value <= MAX_AGE ? value : null;
};

/** Подписывает возрастные границы встречи: «18–35 лет», «От 18 лет», «До 60 лет». */
const formatAgeRange = ({ minAge, maxAge }: Pick<IListedEvent, 'minAge' | 'maxAge'>): string | null => {
  if (minAge !== null && maxAge !== null) return `${minAge}–${maxAge} лет`;
  if (minAge !== null) return `От ${minAge} лет`;
  if (maxAge !== null) return `До ${maxAge} лет`;
  return null;
};

/** Подписывает место: онлайн-площадку или адрес с расстоянием, когда известно, где посетитель. */
const describePlace = (event: IListedEvent, showsDistance: boolean): string => {
  if (event.locationType === 'online') return event.onlinePlatform ? `Онлайн · ${event.onlinePlatform}` : 'Онлайн';
  const place = event.location || 'Место уточняется';
  return showsDistance && typeof event.distanceKm === 'number'
    ? `${place} · ${formatDistanceKm(event.distanceKm)}`
    : place;
};

interface IMatchCardProps {
  event: IListedEvent;
  reasons: string[];
  facts: ICardFact[];
  notes: string[];
}

/** Карточка найденной встречи: вид спорта, название, подписанные сведения и переход «О встрече». */
const MatchCard = ({ event, reasons, facts, notes }: IMatchCardProps) => {
  const titleId = useId();
  return (
    <article aria-labelledby={titleId} className={styles.card}>
      <div className={styles.cardTop}>
        <p className={styles.sport}>{getEventSportName(event)}</p>
        <TransitionLink href={getPublicEventRoute(event.id)} className={cn(primaryButtonClassName, styles.cardAction)}>
          О встрече
          <span className="sr-only">: {event.title}</span>
        </TransitionLink>
      </div>
      <h3 id={titleId} className={styles.cardTitle}>
        {event.title}
      </h3>
      <SpecialGroupBadge event={event} />
      <CardFacts rows={[...facts, { label: 'Почему подходит', value: reasons.join(', ') }]} />
      {notes.map((note) => (
        <p key={note} className={styles.note}>
          {note}
        </p>
      ))}
    </article>
  );
};

/** Заглушки размером с карточки встреч, пока идёт поиск. */
const MatchSkeletons = () => (
  <div className={styles.cards} aria-hidden="true">
    {Array.from({ length: 3 }, (_, index) => (
      <div key={index} className={styles.card}>
        <div className={styles.cardTop}>
          <Skeleton className={styles.skeletonSport} />
          <Skeleton className={styles.skeletonAction} />
        </div>
        <Skeleton className={styles.skeletonTitle} />
        <Skeleton count={4} containerClassName={styles.skeletonRows} className={styles.skeletonRow} />
      </div>
    ))}
  </div>
);

/**
 * Задаёт возраст и условия после вопросов квиза и показывает до трёх настоящих подходящих встреч.
 * Возраст и условия живут только в памяти компонента; публичный поиск не требует входа.
 */
export const QuizMatching = ({
  sportIds,
  levels,
  preferredTimeRanges,
  radiusKm,
  onBack,
  children,
}: IQuizMatchingProps) => {
  const [step, setStep] = useState<IMatchingStep>('age');
  const [ageInput, setAgeInput] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [locationType, setLocationType] = useState<IMatchingPreferences['locationType']>('any');
  const [registrationMode, setRegistrationMode] = useState<IMatchingPreferences['registrationMode']>('any');
  const [beginnerFriendly, setBeginnerFriendly] = useState(false);
  const [needsAccessibility, setNeedsAccessibility] = useState(false);
  const [specialGroupId, setSpecialGroupId] = useState<number | null>(null);
  const formatTitleId = useId();
  const registrationTitleId = useId();
  const specialGroupTitleId = useId();
  const specialGroupNoteId = useId();
  const extrasTitleId = useId();

  const specialGroups = useQuery({
    ...getSpecialGroupsQueryOptions(),
    enabled: step !== 'age',
    retry: false,
  });
  const activeSpecialGroups = specialGroups.data?.filter((group) => !group.isArchived) ?? [];
  const selectedSpecialGroup = activeSpecialGroups.find((group) => group.id === specialGroupId);

  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const { point } = useUserLocation();
  const preferences: IMatchingPreferences = {
    sportIds,
    levels,
    preferredTimeRanges,
    radiusKm,
    age,
    locationType,
    registrationMode,
    beginnerFriendly,
    specialGroupId: selectedSpecialGroup?.id ?? null,
    near: point ? toNearParam(point) : undefined,
  };
  const query = useQuery({
    queryKey: ['first-visit-quiz', 'matches', preferences],
    queryFn: ({ signal }) => findMatchingEvents(preferences, signal),
    enabled: step === 'results',
    retry: false,
  });

  const parsedAge = parseAge(ageInput);
  const showsAgeError = ageInput.trim() !== '' && parsedAge === null;
  const catalog = `/events?range=all${sportIds.length === 1 ? `&sportId=${sportIds[0]}` : ''}`;

  const submitAge = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (parsedAge === null) return;
    setAge(parsedAge);
    setStep('conditions');
  };

  const skipAge = () => {
    setAge(null);
    setStep('conditions');
  };

  /** Причины совпадения — только по тем ответам, которые реально проверены у встречи. */
  const getReasons = (event: IListedEvent): string[] => {
    const reasons = ['Ваш вид спорта'];
    if (matchesPreferredTime(event, preferredTimeRanges)) reasons.push('удобное время');
    if (age !== null && (event.minAge !== null || event.maxAge !== null)) reasons.push('возраст');
    if (levels[event.sportId] && (event.levelMin || event.levelMax)) reasons.push('ваш уровень');
    if (beginnerFriendly) reasons.push('для начинающих');
    return reasons;
  };

  const getFacts = (event: IListedEvent): ICardFact[] => {
    const ageRange = age === null ? formatAgeRange(event) : null;
    return [
      { label: 'Дата и время', value: <EventTime startsAt={event.startsAt} locationType={event.locationType} /> },
      { label: 'Место проведения', value: describePlace(event, point !== null) },
      { label: 'Способ записи', value: REGISTRATION_MODE_LABELS[event.registrationMode] },
      ...(ageRange ? [{ label: 'Возраст', value: ageRange }] : []),
    ];
  };

  const getNotes = (event: IListedEvent): string[] => [
    ...(needsAccessibility && event.locationType === 'offline'
      ? ['Доступность места уточните у организатора на странице встречи.']
      : []),
    ...(selectedSpecialGroup ? ['Условия участия уточните у организатора.'] : []),
  ];

  if (step === 'age')
    return (
      <form className={styles.root} onSubmit={submitAge} noValidate>
        <QuizFlowProgress current={TOTAL_STEPS - 1} total={TOTAL_STEPS} />
        <div className={styles.intro}>
          <h2 ref={headingRef} tabIndex={-1} className={styles.title}>
            Сколько вам лет?
          </h2>
          <p className={styles.lead}>
            Проверим возрастные условия встреч. Можно пропустить — возраст останется только в этой подборке.
          </p>
        </div>
        <TextField
          name="quiz-age"
          value={ageInput}
          onChange={setAgeInput}
          isInvalid={showsAgeError}
          className={styles.field}
        >
          <Label className={styles.label}>Ваш возраст</Label>
          <Input inputMode="numeric" autoComplete="off" maxLength={3} className={styles.ageInput} />
          <Description className={styles.note}>
            От {MIN_AGE} до {MAX_AGE} лет
          </Description>
          <FieldError className={styles.error}>
            Введите целое число от {MIN_AGE} до {MAX_AGE} или пропустите вопрос.
          </FieldError>
        </TextField>
        <Button type="button" className={cn(ghostButtonClassName, styles.skip)} onPress={skipAge}>
          Пропустить вопрос
        </Button>
        <QuizNav
          onBack={onBack}
          nextType="submit"
          isNextDisabled={parsedAge === null}
          hint={`Введите возраст от ${MIN_AGE} до ${MAX_AGE} или пропустите вопрос.`}
        />
      </form>
    );

  if (step === 'conditions')
    return (
      <div className={styles.root}>
        <QuizFlowProgress current={TOTAL_STEPS} total={TOTAL_STEPS} />
        <div className={styles.intro}>
          <h2 ref={headingRef} tabIndex={-1} className={styles.title}>
            Как вам удобнее?
          </h2>
          <p className={styles.lead}>Последние детали — и покажем подходящие встречи.</p>
        </div>

        <div className={styles.groups}>
          <div role="group" aria-labelledby={formatTitleId} className={styles.group}>
            <p id={formatTitleId} className={styles.groupTitle}>
              Формат
            </p>
            <div className={styles.chips}>
              {LOCATION_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  description={'description' in option ? option.description : undefined}
                  isSelected={locationType === option.value}
                  onChange={(isSelected) =>
                    setLocationType(
                      selectChoice([locationType], option.value, isSelected, { mode: 'single', isRequired: true })[0] ??
                        'any',
                    )
                  }
                />
              ))}
            </div>
          </div>

          <div role="group" aria-labelledby={registrationTitleId} className={styles.group}>
            <p id={registrationTitleId} className={styles.groupTitle}>
              Запись
            </p>
            <div className={styles.chips}>
              {REGISTRATION_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option.value}
                  label={option.label}
                  description={'description' in option ? option.description : undefined}
                  isSelected={registrationMode === option.value}
                  onChange={(isSelected) =>
                    setRegistrationMode(
                      selectChoice([registrationMode], option.value, isSelected, {
                        mode: 'single',
                        isRequired: true,
                      })[0] ?? 'any',
                    )
                  }
                />
              ))}
            </div>
          </div>

          <div
            role="group"
            aria-labelledby={specialGroupTitleId}
            aria-describedby={specialGroupNoteId}
            className={styles.group}
          >
            <p id={specialGroupTitleId} className={styles.groupTitle}>
              Нужна адаптация?
            </p>
            <p id={specialGroupNoteId} className={styles.note}>
              Необязательно. Покажем встречи с этой отметкой, условия участия уточните у организатора.
            </p>
            {specialGroups.isPending && (
              <div role="status" aria-label="Загружаем варианты адаптации">
                <span className="sr-only">Загружаем варианты адаптации…</span>
                <Skeleton count={3} inline containerClassName={styles.chips} className={styles.skeletonChip} />
              </div>
            )}
            {specialGroups.isError && (
              <div role="alert" className={styles.inlineError}>
                <p className={styles.note}>Не удалось загрузить варианты. Можно продолжить без выбора.</p>
                <Button
                  type="button"
                  className={secondaryButtonClassName}
                  isPending={specialGroups.isFetching}
                  onPress={() => void specialGroups.refetch()}
                >
                  Повторить
                </Button>
              </div>
            )}
            {specialGroups.isSuccess && (
              <div className={styles.chips}>
                <ChoiceChip
                  label="Не нужна"
                  isSelected={!selectedSpecialGroup}
                  onChange={(isSelected) => {
                    if (isSelected) setSpecialGroupId(null);
                  }}
                />
                {activeSpecialGroups.map((group) => (
                  <ChoiceChip
                    key={group.id}
                    label={group.name}
                    isSelected={selectedSpecialGroup?.id === group.id}
                    onChange={(isSelected) =>
                      setSpecialGroupId(
                        selectChoice(selectedSpecialGroup ? [selectedSpecialGroup.id] : [], group.id, isSelected, {
                          mode: 'single',
                        })[0] ?? null,
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>

          <div role="group" aria-labelledby={extrasTitleId} className={styles.group}>
            <p id={extrasTitleId} className={styles.groupTitle}>
              Что ещё учесть
            </p>
            <Checkbox isSelected={beginnerFriendly} onChange={setBeginnerFriendly} className={styles.checkbox}>
              <Checkbox.Content className={styles.checkboxContent}>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label className={styles.checkboxLabel}>Подходит начинающим</Label>
              </Checkbox.Content>
            </Checkbox>
            <Checkbox isSelected={needsAccessibility} onChange={setNeedsAccessibility} className={styles.checkbox}>
              <Checkbox.Content className={styles.checkboxContent}>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label className={styles.checkboxLabel}>Хочу уточнить доступность места</Label>
              </Checkbox.Content>
            </Checkbox>
          </div>
        </div>

        <QuizNav onBack={() => setStep('age')} onNext={() => setStep('results')} nextLabel="Показать встречи" />
      </div>
    );

  const items = query.data?.items ?? [];
  const isLoading = query.isFetching;
  const isEmpty = !isLoading && !query.isError && query.data !== undefined && items.length === 0;
  const hasMatches = !isLoading && !query.isError && items.length > 0;
  const title = isLoading
    ? 'Ищем встречи для вас'
    : query.isError
      ? 'Не получилось загрузить встречи'
      : isEmpty
        ? 'Подходящих встреч пока нет'
        : `Нашли ${items.length} ${pluralRu(items.length, ['встречу', 'встречи', 'встреч'])} для вас`;

  return (
    <div className={styles.root}>
      <h2 ref={headingRef} tabIndex={-1} className={styles.title}>
        {title}
      </h2>
      <p className="sr-only" role="status">
        {isLoading ? 'Ищем встречи…' : query.isError ? '' : title}
      </p>

      {!point && radiusKm !== null && locationType !== 'online' && (
        <div className={styles.location}>
          <p className={styles.locationText}>Чтобы учесть расстояние, укажите, где вы.</p>
          <UserLocationControl />
        </div>
      )}

      {isLoading && <MatchSkeletons />}

      {!isLoading && query.isError && (
        <div className={styles.state}>
          <ErrorAlert message="Проверьте подключение к интернету и попробуйте ещё раз." />
          <Button
            type="button"
            className={cn(primaryButtonClassName, styles.stateAction)}
            onPress={() => void query.refetch()}
          >
            Повторить
          </Button>
        </div>
      )}

      {isEmpty && (
        <div className={styles.state}>
          <p className={styles.lead}>
            Среди ближайших встреч пока нет таких, что подходят под все ответы. Попробуйте изменить ответы — например,
            формат или способ записи — или посмотрите весь каталог.
          </p>
          <Button
            type="button"
            className={cn(primaryButtonClassName, styles.stateAction)}
            onPress={() => setStep('conditions')}
          >
            Изменить ответы
          </Button>
        </div>
      )}

      {hasMatches && (
        <div className={styles.cards}>
          {items.map((event) => (
            <MatchCard
              key={event.id}
              event={event}
              reasons={getReasons(event)}
              facts={getFacts(event)}
              notes={getNotes(event)}
            />
          ))}
        </div>
      )}

      {!isLoading && !query.isError && query.data?.isTruncated && (
        <p className={styles.note}>
          Проверили ближайшие 500 встреч. В каталоге могут быть и другие варианты — уточните ответы, чтобы найти точнее.
        </p>
      )}
      {hasMatches &&
        preferredTimeRanges.length > 0 &&
        !items.some((event) => matchesPreferredTime(event, preferredTimeRanges)) && (
          <p className={styles.note}>Эти встречи подходят по остальным ответам, но время отличается от выбранного.</p>
        )}

      <div className={styles.actions}>
        {children}
        <TransitionLink className={cn(secondaryButtonClassName, styles.action)} href={catalog}>
          Все встречи в каталоге
        </TransitionLink>
        {!isEmpty && (
          <Button
            type="button"
            className={cn(ghostButtonClassName, styles.action)}
            onPress={() => setStep('conditions')}
          >
            Изменить ответы
          </Button>
        )}
      </div>
    </div>
  );
};
