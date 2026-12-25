'use client';

import type { ISport } from '@/shared/api/sports/model/types';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { Control, FieldValues } from 'react-hook-form';
import { ORGANIZATION_LIMITS } from '../model/limits';
import { IOrganizationProfileFormValues } from '../model/schema';
import { SportsField } from './SportsField';

export interface IOrganizationProfileFieldsProps<V extends IOrganizationProfileFormValues & FieldValues> {
  control: Control<V>;
  sports: ISport[];
  isSportsLoading: boolean;
  isSportsError: boolean;
  onSportsRetry: () => void;
}

/** Поля профиля организации — общие для формы регистрации и формы редактирования в кабинете. */
export const OrganizationProfileFields = <V extends IOrganizationProfileFormValues & FieldValues>({
  control,
  sports,
  isSportsLoading,
  isSportsError,
  onSportsRetry,
}: IOrganizationProfileFieldsProps<V>) => {
  // Дженерик гарантирует, что V содержит все поля профиля; TypeScript не умеет сузить Path<V> для обобщённого V
  const profileControl = control as unknown as Control<IOrganizationProfileFormValues>;

  return (
    <>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-subtitle font-semibold text-foreground">Об организации</legend>
        <FormTextInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="organizationName"
          label="Название организации"
          placeholder="Например, шахматный клуб «Ладья»"
          autoComplete="organization"
        />
        <FormTextAreaInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="description"
          label="Чем занимается организация"
          placeholder="Например: проводим занятия по шахматам для детей и взрослых по выходным, устраиваем турниры"
          description={`От ${ORGANIZATION_LIMITS.descriptionMin} до ${ORGANIZATION_LIMITS.descriptionMax} символов. Расскажите, для кого занятия и как к вам присоединиться.`}
          rows={6}
        />
      </fieldset>

      <SportsField
        control={profileControl}
        sports={sports}
        isLoading={isSportsLoading}
        isError={isSportsError}
        onRetry={onSportsRetry}
      />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-subtitle font-semibold text-foreground">Город и контакты</legend>
        <p className="text-base text-zinc-600">
          Необязательные поля. Заполните их, чтобы людям было проще с вами связаться.
        </p>
        <FormTextInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="city"
          label="Город (необязательно)"
          placeholder="Например, Казань"
          autoComplete="address-level2"
        />
        <FormTextInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="contactEmail"
          type="email"
          label="Электронная почта (необязательно)"
          placeholder="club@mail.ru"
          autoComplete="email"
        />
        <FormTextInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="contactPhone"
          type="tel"
          label="Телефон (необязательно)"
          placeholder="+7 900 123-45-67"
          autoComplete="tel"
        />
        <FormTextInput<IOrganizationProfileFormValues>
          control={profileControl}
          name="website"
          type="url"
          label="Сайт или страница в соцсети (необязательно)"
          placeholder="example.ru"
          autoComplete="url"
        />
      </fieldset>
    </>
  );
};
