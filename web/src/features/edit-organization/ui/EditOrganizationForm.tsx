'use client';

import {
  IOrganizationProfileFormValues,
  mergeSportOptions,
  OrganizationProfileFields,
  organizationToProfileFormValues,
  toUpdateOrganizationRequest,
  useOrganizationProfileFormSchema,
} from '@/features/organization-profile-form';
import { getApiErrorDetails, getApiErrorMessage } from '@/shared/api/errors';
import { getMyOrganizationQueryOptions } from '@/shared/api/organizations/api/getMyOrganization';
import { getPatchMyOrganizationMutationOptions } from '@/shared/api/organizations/api/patchMyOrganization';
import type { IOrganization } from '@/shared/api/organizations/model/types';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { cn } from '@/shared/lib/cn';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { ErrorAlert } from '@/shared/ui/ErrorAlert';
import { primaryButtonClassName, secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Alert, Button } from '@heroui/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSaveButtonLabel, RESUBMIT_NOTICE } from '../model/messages';

export interface IEditOrganizationFormProps {
  organization: IOrganization;
  onCancel: () => void;
  onSaved: (organization: IOrganization) => void;
}

interface ISaveError {
  message: string;
  details: string[];
}

/** Редактирование профиля организации в кабинете (`PATCH /organizations/me`). */
export const EditOrganizationForm = ({ organization, onCancel, onSaved }: IEditOrganizationFormProps) => {
  const queryClient = useQueryClient();
  const { resolvedSchema } = useOrganizationProfileFormSchema();
  const sportsQuery = useQuery(getSportsQueryOptions());
  const { mutateAsync: updateOrganization } = useMutation(getPatchMyOrganizationMutationOptions());
  const [saveError, setSaveError] = useState<ISaveError>();

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<IOrganizationProfileFormValues>({
    defaultValues: organizationToProfileFormValues(organization),
    resolver: resolvedSchema,
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const sports = mergeSportOptions(sportsQuery.data ?? [], organization.sports);

  const onSubmit = handleSubmit(async (values) => {
    setSaveError(undefined);

    try {
      const updated = await updateOrganization(toUpdateOrganizationRequest(values));
      queryClient.setQueryData(getMyOrganizationQueryOptions().queryKey, updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetMe] }),
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetSports] }),
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicOrganization, updated.id] }),
        queryClient.invalidateQueries({ queryKey: [EQueryEnum.GetPublicOrganizations] }),
      ]);
      onSaved(updated);
    } catch (error) {
      setSaveError({
        message: getApiErrorMessage(error, 'Не удалось сохранить изменения. Попробуйте ещё раз.'),
        details: getApiErrorDetails(error),
      });
    }
  });

  return (
    <form className="flex flex-col gap-8" onSubmit={onSubmit} noValidate>
      {organization.status === 'rejected' && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description className="text-base">{RESUBMIT_NOTICE}</Alert.Description>
          </Alert.Content>
        </Alert>
      )}

      <OrganizationProfileFields<IOrganizationProfileFormValues>
        control={control}
        sports={sports}
        isSportsLoading={sportsQuery.isLoading}
        isSportsError={sportsQuery.isError}
        onSportsRetry={() => void sportsQuery.refetch()}
      />

      <div className="flex flex-col gap-4">
        {saveError && (
          <ErrorAlert title="Изменения не сохранены" message={saveError.message} details={saveError.details} />
        )}
        <div className="flex flex-col gap-3 tablet-sm:flex-row">
          <Button
            type="submit"
            isPending={isSubmitting}
            className={cn(primaryButtonClassName, 'w-full tablet-sm:w-auto')}
          >
            {isSubmitting ? 'Сохраняем…' : getSaveButtonLabel(organization.status)}
          </Button>
          <Button
            type="button"
            className={cn(secondaryButtonClassName, 'w-full tablet-sm:w-auto')}
            onPress={onCancel}
            isDisabled={isSubmitting}
          >
            Отменить
          </Button>
        </div>
      </div>
    </form>
  );
};
