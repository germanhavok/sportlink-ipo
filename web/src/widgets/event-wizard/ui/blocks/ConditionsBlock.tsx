'use client';

import {
  addEquipmentItem,
  getEquipmentOptions,
  EVENT_WIZARD_LIMITS as L,
  type IEventWizardValues,
} from '@/features/event-wizard';
import { FormChoiceChips } from '@/shared/ui/form/ui/FormChoiceChips';
import { FormTextAreaInput } from '@/shared/ui/form/ui/TextAreaInput';
import { FormTextInput } from '@/shared/ui/form/ui/TextInput';
import { secondaryButtonClassName } from '@/shared/ui/styles/buttonClassNames';
import { Plus } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useState } from 'react';
import { SET_OPTIONS, type IWizardBlockProps, type IWizardTemplateHints } from './types';

export interface IConditionsBlockProps extends IWizardBlockProps {
  template: IWizardTemplateHints;
}

/**
 * «Условия, что взять, призы»: «Что взять» — чипы из шаблона и свои пункты, условия текстом,
 * призы — необязательно и только как информация.
 */
export const ConditionsBlock = ({ control, setValue, values, template }: IConditionsBlockProps) => {
  const [item, setItem] = useState('');
  const options = getEquipmentOptions(template.equipment, values.equipment).map((value) => ({ value, label: value }));
  const canAdd = values.equipment.length < L.equipmentMax;

  const addItem = () => {
    if (item.trim() === '' || !canAdd) return;
    setValue('equipment', addEquipmentItem(values.equipment, item.slice(0, L.equipmentItemMax)), SET_OPTIONS);
    setItem('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {options.length > 0 ? (
          <FormChoiceChips<IEventWizardValues>
            mode="multiple"
            control={control}
            name="equipment"
            label="Что взять с собой"
            description="Нажмите, чтобы убрать или вернуть пункт."
            options={options}
            maxSelected={L.equipmentMax}
          />
        ) : (
          <span className="text-body-large">Что взять с собой</span>
        )}
        {canAdd && (
          <div className="flex flex-col gap-3 tablet-sm:flex-row tablet-sm:items-end">
            <TextField
              className="flex min-w-0 flex-1 flex-col gap-1.5"
              value={item}
              onChange={setItem}
              maxLength={L.equipmentItemMax}
            >
              <Label className="text-body-large">Добавить своё</Label>
              <Input
                placeholder="Например, вода"
                className="min-h-12 text-base"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addItem();
                  }
                }}
              />
            </TextField>
            <Button
              type="button"
              className={secondaryButtonClassName}
              isDisabled={item.trim() === ''}
              onPress={addItem}
            >
              <Plus width={18} height={18} aria-hidden="true" />
              Добавить
            </Button>
          </div>
        )}
      </div>

      <FormTextAreaInput<IEventWizardValues>
        control={control}
        name="conditions"
        label="Условия"
        rows={3}
        placeholder="Например: искусственный газон, есть раздевалка"
      />

      <FormTextInput<IEventWizardValues>
        control={control}
        name="prizes"
        label="Призы (необязательно)"
        placeholder="Например, грамоты победителям"
        description="Только информация. Плата за участие запрещена."
      />
    </div>
  );
};
