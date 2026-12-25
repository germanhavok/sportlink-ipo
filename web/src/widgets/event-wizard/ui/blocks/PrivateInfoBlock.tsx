'use client';

import type { IEventWizardValues } from '@/features/event-wizard';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import type { IWizardBlockProps } from './types';

/** «Только для участников»: точный адрес и вход, ссылка на чат или трансляцию, телефон. */
export const PrivateInfoBlock = ({ control, values }: Pick<IWizardBlockProps, 'control' | 'values'>) => (
  <FormTextAreaInput<IEventWizardValues>
    control={control}
    name="privateInfo"
    label="Только для участников"
    rows={3}
    placeholder={
      values.locationType === 'online'
        ? 'Ссылка на сервер или трансляцию, телефон для связи'
        : 'Вход со стороны парка, ссылка на чат, телефон для связи'
    }
    description="Видят только подтверждённые участники: точный адрес или вход, ссылка на чат или трансляцию, телефон."
  />
);
