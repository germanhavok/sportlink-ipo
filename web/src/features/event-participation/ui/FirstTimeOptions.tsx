'use client';

import { Checkbox, Label } from '@heroui/react';
import { type Control, useController } from 'react-hook-form';
import type { IApplicationFormValues } from '../model/applicationSchema';

export interface IFirstTimeOptionsProps {
  control: Control<IApplicationFormValues>;
  isDisabled: boolean;
}

/** Рендерит необязательные отметки до записи; просьба встретить доступна и постоянным участникам. */
export const FirstTimeOptions = ({ control, isDisabled }: IFirstTimeOptionsProps) => {
  const { field: firstTime } = useController({ control, name: 'firstTime' });
  const { field: meetRequest } = useController({ control, name: 'meetRequest' });

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" disabled={isDisabled}>
      <legend className="mb-2 text-base font-medium text-foreground">Можно отметить — это необязательно</legend>
      <Checkbox
        name={firstTime.name}
        isSelected={firstTime.value ?? false}
        onChange={firstTime.onChange}
        onBlur={firstTime.onBlur}
        isDisabled={isDisabled}
      >
        <Checkbox.Content className="min-h-11 gap-3">
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label className="text-base text-foreground">Я здесь впервые</Label>
        </Checkbox.Content>
      </Checkbox>
      <Checkbox
        name={meetRequest.name}
        isSelected={meetRequest.value ?? false}
        onChange={meetRequest.onChange}
        onBlur={meetRequest.onBlur}
        isDisabled={isDisabled}
      >
        <Checkbox.Content className="min-h-11 gap-3">
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label className="text-base text-foreground">Встретьте меня, пожалуйста</Label>
        </Checkbox.Content>
      </Checkbox>
      <p className="text-base text-zinc-600">Отметки видны вам и организатору. Другие участники их не увидят.</p>
    </fieldset>
  );
};
