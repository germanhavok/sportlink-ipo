'use client';

import { getMeQueryOptions } from '@/shared/api/auth/api/getMe';
import { getApiErrorMessage, getApiErrorStatus, shouldRetryRequest } from '@/shared/api/errors';
import { getMyParticipations } from '@/shared/api/participations/api/getMyParticipations';
import {
  deletePublicProfilePhoto,
  FEATURED_PEOPLE_QUERY_KEY,
  getMyPublicProfileQueryOptions,
  MY_PUBLIC_PROFILE_QUERY_KEY,
  PUBLIC_PROFILE_QUERY_KEY,
  updateMyPublicProfile,
  uploadPublicProfilePhoto,
} from '@/shared/api/publicProfiles/api';
import type { IMyPublicProfile, IUpdatePublicProfile } from '@/shared/api/publicProfiles/types';
import { cn } from '@/shared/lib/cn';
import { getPublicProfileRoute } from '@/shared/lib/constants/routesEnum';
import { formatEventDateTime } from '@/shared/lib/date';
import { formatDateTime } from '@/shared/lib/event-time';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { ChoiceSelect } from '@/shared/ui/form/ui/ChoiceSelect';
import { Skeleton } from '@/shared/ui/Skeleton';
import {
  ghostButtonClassName,
  primaryButtonClassName,
  secondaryButtonClassName,
} from '@/shared/ui/styles/buttonClassNames';
import { TransitionLink } from '@/shared/ui/TransitionLink';
import { Alert, Button, Description, FieldError, Label, Switch, TextArea, TextField } from '@heroui/react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { FileTrigger } from 'react-aria-components';
import { Controller, useForm, type Control } from 'react-hook-form';
import { PublicPersonAvatar } from './PublicPersonAvatar';

type IPublicProfileFormValues = Required<IUpdatePublicProfile>;
type IPhotoAction = { kind: 'upload'; file: File; eventId: number } | { kind: 'delete' };
type ITextFieldName = 'bio' | 'quote';
type IConsentFieldName = 'isPublic' | 'featuredOptIn' | 'showUpcoming';

const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const panelClassName = 'sl-panel flex min-w-0 flex-col gap-5';
const panelTitleClassName = 'text-subtitle font-semibold text-foreground';

const moderationLabels: Record<IMyPublicProfile['featuredStatus'], string> = {
  none: 'Не участвует в подборке',
  pending: 'На проверке',
  approved: 'Одобрена для главной',
  hidden: 'Скрыта с главной',
};
const formValues = (profile: IMyPublicProfile): IPublicProfileFormValues => ({
  isPublic: profile.isPublic,
  featuredOptIn: profile.featuredOptIn,
  showUpcoming: profile.showUpcoming,
  bio: profile.bio,
  quote: profile.quote,
});

interface IProfileTextAreaProps {
  control: Control<IPublicProfileFormValues>;
  name: ITextFieldName;
  label: string;
  maxLength: number;
  rows: number;
  isDisabled: boolean;
}

/**
 * Многострочное поле HeroUI со счётчиком символов. Блокируется через `isDisabled`, а не через `disabled`
 * react-hook-form, чтобы значение не выпадало из формы на время сохранения.
 */
const ProfileTextArea = ({ control, name, label, maxLength, rows, isDisabled }: IProfileTextAreaProps) => (
  <Controller
    control={control}
    name={name}
    rules={{ maxLength: { value: maxLength, message: `Не больше ${maxLength} символов.` } }}
    render={({ field, fieldState }) => (
      <TextField
        className="flex flex-col gap-1.5"
        isInvalid={fieldState.error !== undefined}
        isDisabled={isDisabled}
        validationBehavior="aria"
        name={field.name}
        value={field.value ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
      >
        <Label className="text-base font-medium">{label}</Label>
        <TextArea ref={field.ref} rows={rows} maxLength={maxLength} className="text-base" />
        <Description className="text-sm">
          {(field.value ?? '').length} / {maxLength}
        </Description>
        <FieldError className="text-sm">{fieldState.error?.message}</FieldError>
      </TextField>
    )}
  />
);

interface IConsentSwitchProps {
  control: Control<IPublicProfileFormValues>;
  name: IConsentFieldName;
  label: string;
  description: string;
  isDisabled: boolean;
}

/** Отдельное согласие — переключатель HeroUI во всю строку; пояснение связано с ним через aria-describedby. */
const ConsentSwitch = ({ control, name, label, description, isDisabled }: IConsentSwitchProps) => (
  <Controller
    control={control}
    name={name}
    render={({ field }) => (
      <Switch
        size="lg"
        className={cn(
          'w-full gap-1',
          // Цвета дорожки — из токенов темы, поэтому переключатель читается во всех пяти темах
          '[--switch-control-bg-checked-hover:var(--accent-hover)] [--switch-control-bg-checked:var(--accent)] [--switch-control-bg:var(--muted)]',
        )}
        isDisabled={isDisabled}
        name={field.name}
        isSelected={field.value}
        onChange={field.onChange}
        onBlur={field.onBlur}
      >
        <Switch.Content className="flex min-h-12 w-full justify-between gap-4 py-2">
          <Label elementType="span" className="min-w-0 flex-1 text-base font-semibold wrap-break-word">
            {label}
          </Label>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch.Content>
        <Description className="ps-0 text-sm">{description}</Description>
      </Switch>
    )}
  />
);

/** Редактирует тексты и независимые согласия, а фото связывает только с подтверждённой прошедшей встречей владельца. */
const PublicProfileForm = ({ profile }: { profile: IMyPublicProfile }) => {
  const queryClient = useQueryClient();
  const form = useForm<IPublicProfileFormValues>({ defaultValues: formValues(profile) });
  const [file, setFile] = useState<File | null>(null);
  const [eventId, setEventId] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [eligibilityNow] = useState(() => Date.now());
  const timeZone = useBrowserTimeZone();
  const fileLabelId = useId();
  const participations = useInfiniteQuery({
    queryKey: ['public-profile-photo-events', profile.userId],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getMyParticipations({ scope: 'past', status: 'confirmed', page: pageParam, limit: 50 }, signal),
    getNextPageParam: (page) => (page.page * page.limit < page.total ? page.page + 1 : undefined),
    retry: shouldRetryRequest,
    gcTime: 0,
  });
  const eligibleEvents =
    participations.data?.pages
      .flatMap((page) => page.items)
      .filter(
        (item) =>
          item.status === 'confirmed' &&
          item.event.status === 'published' &&
          new Date(item.event.endsAt ?? item.event.startsAt).getTime() < eligibilityNow,
      ) ?? [];
  const eventOptions = eligibleEvents.map(({ event }) => ({
    value: String(event.id),
    label: `${event.title} · ${
      timeZone
        ? formatDateTime(event.startsAt, { timeZone, mode: 'event', locationType: event.locationType })
        : formatEventDateTime(event.startsAt)
    }`,
  }));

  const updateCaches = async (result: IMyPublicProfile) => {
    queryClient.setQueryData([MY_PUBLIC_PROFILE_QUERY_KEY, profile.userId], result);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [FEATURED_PEOPLE_QUERY_KEY] }),
      queryClient.invalidateQueries({ queryKey: [PUBLIC_PROFILE_QUERY_KEY] }),
    ]);
  };

  const save = useMutation({
    mutationFn: updateMyPublicProfile,
    onMutate: () => setNotice(null),
    onSuccess: async (result) => {
      form.reset(formValues(result));
      setNotice('Настройки публичной страницы сохранены.');
      await updateCaches(result);
    },
  });
  const photo = useMutation({
    mutationFn: (action: IPhotoAction) =>
      action.kind === 'delete' ? deletePublicProfilePhoto() : uploadPublicProfilePhoto(action.file, action.eventId),
    onMutate: () => {
      setNotice(null);
      setFileError(null);
    },
    onSuccess: async (result, action) => {
      setFile(null);
      setEventId('');
      setNotice(action.kind === 'delete' ? 'Фотография удалена.' : 'Фотография загружена.');
      await updateCaches(result);
    },
  });
  const busy = save.isPending || photo.isPending;
  const canPickPhoto = !busy && eligibleEvents.length > 0;

  const selectFile = (selected: File | undefined) => {
    setFile(null);
    setFileError(null);
    photo.reset();
    if (!selected) return;
    if (!PHOTO_TYPES.includes(selected.type)) {
      setFileError('Выберите изображение PNG, JPEG или WEBP.');
      return;
    }
    if (selected.size === 0 || selected.size > 1024 * 1024) {
      setFileError('Размер фотографии должен быть не больше 1 МБ. Пустой файл загрузить нельзя.');
      return;
    }
    setFile(selected);
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {notice && (
        <Alert status="success" role="status">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description className="text-base">{notice}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <form className={panelClassName} onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <div className="flex flex-col gap-2">
          <h2 className={panelTitleClassName}>Что увидят другие</h2>
          <p className="max-w-prose text-base text-muted">
            Страница содержит ваше имя, описание, интересы и прошедшие встречи. Контакты и личные настройки здесь не
            публикуются.
          </p>
        </div>
        <ProfileTextArea control={form.control} name="bio" label="О себе" maxLength={300} rows={4} isDisabled={busy} />
        <ProfileTextArea
          control={form.control}
          name="quote"
          label="Фраза для знакомства"
          maxLength={200}
          rows={2}
          isDisabled={busy}
        />
        {/* Разделитель — на обёртке: у fieldset верхняя граница прерывается легендой */}
        <div className="border-t border-separator pt-5">
          <fieldset className="flex min-w-0 flex-col gap-4">
            <legend className="mb-2 text-lg font-semibold text-foreground">Публикация и согласия</legend>
            <ConsentSwitch
              control={form.control}
              name="isPublic"
              label="Открыть публичную страницу"
              description="Любой человек сможет открыть её по ссылке. Можно закрыть в любой момент."
              isDisabled={busy}
            />
            <ConsentSwitch
              control={form.control}
              name="featuredOptIn"
              label="Разрешить показ моей истории на главной"
              description="Показ возможен только с открытой страницей и после проверки. Это отдельное согласие."
              isDisabled={busy}
            />
            <ConsentSwitch
              control={form.control}
              name="showUpcoming"
              label="Показывать ближайшие встречи"
              description="На открытой странице появятся опубликованные встречи с вашим подтверждённым участием."
              isDisabled={busy}
            />
          </fieldset>
        </div>
        {save.error && (
          <ErrorAlert
            message={
              getApiErrorStatus(save.error) === 422
                ? 'Проверьте заполнение: описание до 300 символов, фраза до 200 символов.'
                : getApiErrorMessage(save.error)
            }
          />
        )}
        <div className="flex flex-col gap-3 mobile-lg:flex-row mobile-lg:flex-wrap mobile-lg:items-center">
          <Button type="submit" className={primaryButtonClassName} isDisabled={busy}>
            {save.isPending ? 'Сохраняем…' : 'Сохранить'}
          </Button>
          {profile.isPublic && (
            <TransitionLink href={getPublicProfileRoute(profile.userId)} className={secondaryButtonClassName}>
              Посмотреть публичную страницу
            </TransitionLink>
          )}
        </div>
      </form>

      <section className={panelClassName} aria-labelledby="public-photo-heading">
        <div className="flex flex-col gap-2">
          <h2 id="public-photo-heading" className={panelTitleClassName}>
            Фотография со встречи
          </h2>
          <p className="max-w-prose text-base text-muted">
            Загрузите своё фото с прошедшей встречи, в которой вы участвовали. PNG, JPEG или WEBP, не больше 1 МБ.
            Фотография станет доступна другим только после открытия страницы.
          </p>
        </div>
        {profile.hasPhoto && (
          <div className="flex min-w-0 flex-col items-start gap-4 mobile-lg:flex-row mobile-lg:items-center">
            {profile.isPublic && <PublicPersonAvatar name={profile.name} photoUrl={profile.photoUrl} />}
            <div className="flex min-w-0 flex-col items-start gap-3">
              <p className="text-base text-foreground">
                Фотография загружена{profile.isPublic ? '' : ' и скрыта вместе со страницей'}.
              </p>
              <Button
                variant="danger-soft"
                className="min-h-12 px-5 text-base font-semibold"
                isDisabled={busy}
                onPress={() => photo.mutate({ kind: 'delete' })}
              >
                {photo.isPending ? 'Обновляем…' : 'Удалить фотографию'}
              </Button>
            </div>
          </div>
        )}
        {participations.isPending ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Загружаем ваши прошедшие встречи"
            className="flex flex-col gap-4"
          >
            {/* Подпись и поле выбора встречи, затем кнопка выбора файла и кнопка загрузки */}
            <div className="flex flex-col gap-2">
              <Skeleton loading className="h-5 w-56 max-w-full rounded-lg" />
              <Skeleton loading className="h-12 w-full rounded-(--sl-radius-control)" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton loading className="h-5 w-40 rounded-lg" />
              <Skeleton loading containerClassName="w-44 max-w-full" className="h-13 rounded-[15px]" />
            </div>
            <Skeleton loading containerClassName="w-60 max-w-full" className="h-13 rounded-[15px]" />
            <span className="sr-only">Загружаем ваши прошедшие встречи…</span>
          </div>
        ) : participations.isError ? (
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert message="Не удалось загрузить встречи для фотографии." />
            <Button className={secondaryButtonClassName} onPress={() => void participations.refetch()}>
              Повторить
            </Button>
          </div>
        ) : (
          <>
            {eligibleEvents.length === 0 && (
              <p className="rounded-(--sl-radius-inner) border border-transparent bg-surface-secondary p-4 text-base text-foreground">
                Фото можно загрузить после прошедшей встречи с подтверждённым участием. Пока подходящих встреч нет.
              </p>
            )}
            <ChoiceSelect
              name="public-photo-event"
              label="С какой встречи фотография?"
              placeholder="Выберите прошедшую встречу"
              options={eventOptions}
              value={eventId || null}
              onChange={(value) => {
                setEventId(value);
                photo.reset();
              }}
              isDisabled={busy || eligibleEvents.length === 0}
            />
            {participations.hasNextPage && (
              <Button
                className={cn(ghostButtonClassName, 'self-start')}
                isDisabled={participations.isFetchingNextPage}
                onPress={() => void participations.fetchNextPage()}
              >
                {participations.isFetchingNextPage ? 'Загружаем…' : 'Загрузить ещё встречи'}
              </Button>
            )}
            <div className="flex min-w-0 flex-col items-start gap-2">
              <span id={fileLabelId} className="text-base font-medium text-foreground">
                Файл фотографии
              </span>
              <FileTrigger acceptedFileTypes={PHOTO_TYPES} onSelect={(files) => selectFile(files?.[0])}>
                <Button className={secondaryButtonClassName} isDisabled={!canPickPhoto} aria-describedby={fileLabelId}>
                  {file ? 'Выбрать другой файл' : 'Выбрать файл'}
                </Button>
              </FileTrigger>
              <p className="text-sm text-muted wrap-anywhere" aria-live="polite">
                {file ? `Выбрано: ${file.name}` : 'Файл не выбран'}
              </p>
            </div>
            <Button
              className={cn(primaryButtonClassName, 'self-stretch mobile-lg:self-start')}
              isDisabled={
                busy || !file || !eventId || !eligibleEvents.some((item) => item.event.id === Number(eventId))
              }
              onPress={() => {
                if (file && eventId) photo.mutate({ kind: 'upload', file, eventId: Number(eventId) });
              }}
            >
              {photo.isPending ? 'Обновляем фотографию…' : 'Загрузить фотографию'}
            </Button>
          </>
        )}
        {(fileError || photo.error) && (
          <ErrorAlert
            message={
              fileError ??
              (getApiErrorStatus(photo.error) === 422
                ? 'Не удалось принять фотографию. Выберите своё изображение PNG, JPEG или WEBP до 1 МБ и прошедшую встречу с подтверждённым участием.'
                : getApiErrorMessage(photo.error))
            }
          />
        )}
      </section>

      <section className="flex min-w-0 flex-col gap-2 rounded-(--sl-radius-card) border border-border bg-surface-secondary p-6">
        <h2 className="text-lg font-semibold text-foreground">Статус истории на главной</h2>
        <p className="text-base text-foreground">{moderationLabels[profile.featuredStatus]}</p>
        {profile.moderationReason && (
          <p className="text-base text-foreground wrap-anywhere">Комментарий модератора: {profile.moderationReason}</p>
        )}
        <p className="mt-1 text-sm text-muted">Эту информацию видите только вы.</p>
      </section>
    </div>
  );
};

/** Скелетон редактора: форма, блок фотографии и статус — по высоте близко к готовой странице, чтобы не было скачка. */
const EditorSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-busy="true" aria-label={label} className="flex min-w-0 flex-col gap-6">
    <Skeleton loading className="h-136 w-full rounded-(--sl-radius-card)" />
    <Skeleton loading className="h-96 w-full rounded-(--sl-radius-card)" />
    <Skeleton loading className="h-28 w-full rounded-(--sl-radius-card)" />
    <span className="sr-only">{label}…</span>
  </div>
);

/** Показывает настройки публикации из приватного запроса текущего владельца. */
const PublicProfileEditorContent = ({ userId }: { userId: number }) => {
  const profile = useQuery(getMyPublicProfileQueryOptions(userId));
  if (profile.isPending) return <EditorSkeleton label="Загрузка настроек публикации" />;
  if (profile.isError)
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert message={getApiErrorMessage(profile.error)} />
        <Button className={secondaryButtonClassName} onPress={() => void profile.refetch()}>
          Повторить
        </Button>
      </div>
    );
  return <PublicProfileForm key={userId} profile={profile.data} />;
};

/** Загружает редактор публикации только для текущего участника, с отдельным кэшем по аккаунту. */
export const PublicProfileEditor = () => {
  const me = useQuery(getMeQueryOptions());
  if (me.isPending) return <EditorSkeleton label="Проверяем аккаунт" />;
  if (me.isError || me.data?.role !== 'user')
    return (
      <p role="alert" className="text-base text-foreground">
        Откройте этот раздел из аккаунта участника.
      </p>
    );
  return <PublicProfileEditorContent key={me.data.id} userId={me.data.id} />;
};
