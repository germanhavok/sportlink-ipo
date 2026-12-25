'use client';

import { formatSearchRadius, getSearchRadiusOptions } from '@/entities/profile';
import { PublicProfileSettings } from '@/features/author-posts';
import type { IProfile } from '@/shared/api/profile/model/types';
import type { ISport } from '@/shared/api/sports/model/types';
import { useBrowserTimeZone } from '@/shared/ui/EventTime';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormSegmented } from '@/shared/ui/form/ui/FormSegmented';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { buildRadiusUpdate, parseSportIds } from '../model/requests';
import { useProfileFormSchema, type IProfileFormValues } from '../model/schema';
import { getSportChoiceOptions } from '../model/sports';
import { useProfileMutations } from '../model/useProfileMutations';
import { useSectionSave } from '../model/useSectionSave';
import { useTimePreferences } from '../model/useTimePreferences';
import { getProfileFormValues, getTimePresetOptions } from '../model/values';
import { AccountSection } from './AccountSection';
import { CustomTimeRanges } from './CustomTimeRanges';
import { ProfileSection } from './ProfileSection';
import { ProfileEditorSkeleton } from './ProfileSkeletons';
import { ReminderSection } from './ReminderSection';
import { SpecialGroupsSection } from './SpecialGroupsSection';
import { SportInterestCard } from './SportInterestCard';
import { TimeInputMode } from './TimeInputMode';

export interface IProfileEditorProps {
  profile: IProfile;
  sports: ISport[];
}

type ISectionProps = IProfileEditorProps;

const useProfileSectionForm = (profile: IProfile) => {
  const { resolvedSchema } = useProfileFormSchema();

  return useForm<IProfileFormValues>({ defaultValues: getProfileFormValues(profile), resolver: resolvedSchema });
};

const SportsSection = ({ profile, sports }: ISectionProps) => {
  const form = useProfileSectionForm(profile);
  const { saveSports } = useProfileMutations();
  const savedIds = profile.interests.map((interest) => interest.sport.id);
  const savedKey = savedIds.join(',');
  const { isDirty } = form.formState;
  const { resetField } = form;

  // Вид спорта убрали в его карточке — чипы показывают это, если здесь ничего не меняли.
  useEffect(() => {
    if (!isDirty) {
      resetField('sportIds', { defaultValue: savedKey ? savedKey.split(',') : [] });
    }
  }, [savedKey, isDirty, resetField]);

  const section = useSectionSave(form, (values) => saveSports(savedIds, parseSportIds(values.sportIds)));
  const options = getSportChoiceOptions(sports);

  return (
    <ProfileSection
      title="Чем хотите заниматься?"
      description="По этим видам спорта подбираем встречи. Уровень и роли — в карточках ниже."
      {...section}
    >
      {options.length > 0 ? (
        <FormChoiceChips<IProfileFormValues>
          mode="multiple"
          name="sportIds"
          control={form.control}
          label="Виды спорта"
          options={options}
        />
      ) : (
        <p className="text-body-large text-zinc-700">Справочник видов спорта пока пуст — загляните позже.</p>
      )}
    </ProfileSection>
  );
};

const TimesSection = ({ profile }: ISectionProps) => {
  const form = useProfileSectionForm(profile);
  const { updateProfile } = useProfileMutations();
  const { mode, changeMode, customTimes, setCustomTimes, getRanges, error } = useTimePreferences(
    profile.preferredTimeRanges,
    () => form.getValues('timePresets'),
    (values) => form.setValue('timePresets', values, { shouldDirty: true }),
  );
  const [savedSelection, setSavedSelection] = useState('');
  const selection = JSON.stringify({ mode, customTimes });
  const section = useSectionSave(form, (values) =>
    updateProfile({ preferredTimeRanges: getRanges(values.timePresets) }).then((result) => {
      setSavedSelection(selection);
      return result;
    }),
  );

  return (
    <ProfileSection
      title="Когда вам удобно?"
      description="Можно выбрать несколько."
      {...section}
      error={error ?? section.error}
      isSaved={section.isSaved && selection === savedSelection}
    >
      <TimeInputMode value={mode} onChange={changeMode} disabled={section.isSubmitting} />
      {mode === 'exact' ? (
        <CustomTimeRanges value={customTimes} onChange={setCustomTimes} disabled={section.isSubmitting} />
      ) : (
        <FormChoiceChips<IProfileFormValues>
          mode="multiple"
          name="timePresets"
          control={form.control}
          label="Удобное время"
          options={getTimePresetOptions()}
        />
      )}
    </ProfileSection>
  );
};

const RadiusSection = ({ profile }: ISectionProps) => {
  const form = useProfileSectionForm(profile);
  const { updateProfile } = useProfileMutations();
  const section = useSectionSave(form, (values) => updateProfile(buildRadiusUpdate(values.radiusKm)));
  const isRadiusChosen = !profile.missingSteps.includes('radius');

  return (
    <ProfileSection
      title="Как далеко готовы ехать?"
      description={
        isRadiusChosen
          ? 'Предлагаем встречи не дальше этого расстояния. Онлайн-встречи — без ограничений.'
          : 'Вы ещё не выбирали — пока ищем в пределах 10 км. Сохраните, чтобы подбор учитывал ваш выбор.'
      }
      {...section}
    >
      <FormSegmented<IProfileFormValues>
        name="radiusKm"
        control={form.control}
        label="Расстояние от вас"
        options={getSearchRadiusOptions(profile.searchRadiusKm).map((km) => ({
          value: String(km),
          label: formatSearchRadius(km),
        }))}
      />
    </ProfileSection>
  );
};

/**
 * Рендерит «Мой профиль»: имя и логин, вопросы знакомства, уровень и роли, настройки напоминаний.
 * Каждый раздел сохраняется отдельно — чтобы поменять одно, не нужно проходить всё.
 */
const ProfileEditorContent = ({ profile, sports }: IProfileEditorProps) => {
  const sportsById = new Map(sports.map((sport) => [sport.id, sport]));

  return (
    <div className="flex flex-col gap-6">
      <AccountSection />
      <PublicProfileSettings isPublic={profile.isPublic} />
      <SportsSection profile={profile} sports={sports} />

      {profile.interests.length > 0 && (
        <section aria-labelledby="profile-levels-title" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 px-1">
            <h2 id="profile-levels-title" className="text-subtitle font-semibold text-foreground">
              Уровень и роли
            </h2>
            <p className="max-w-prose text-body-large text-zinc-700">
              Чтобы предлагать встречи по силам: новичкам — там, где им рады, опытным — где интересно.
            </p>
          </div>
          {profile.interests.map((interest) => (
            <SportInterestCard key={interest.sport.id} interest={interest} sport={sportsById.get(interest.sport.id)} />
          ))}
        </section>
      )}

      <TimesSection profile={profile} sports={sports} />
      <RadiusSection profile={profile} sports={sports} />
      <SpecialGroupsSection profile={profile} />
      <ReminderSection profile={profile} />
    </div>
  );
};

/** Инициализирует редактор предпочтений после определения пояса браузера, исключая серверный пояс из формы. */
export const ProfileEditor = (props: IProfileEditorProps) => {
  const timeZone = useBrowserTimeZone();
  return timeZone ? <ProfileEditorContent key={timeZone} {...props} /> : <ProfileEditorSkeleton />;
};
