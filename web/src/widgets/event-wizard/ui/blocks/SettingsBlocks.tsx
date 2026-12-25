'use client';

import {
  EVENT_WIZARD_BLOCK_TITLES,
  EVENT_WIZARD_BLOCKS,
  getBlockSummaryRows,
  type IEventWizardBlock,
} from '@/features/event-wizard';
import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import { SummaryBlock } from '@/shared/ui/SummaryBlock';
import type { ReactNode } from 'react';
import { CompositionBlock } from './CompositionBlock';
import { ConditionsBlock } from './ConditionsBlock';
import { LevelAgeBlock } from './LevelAgeBlock';
import { PrivateInfoBlock } from './PrivateInfoBlock';
import { RegistrationBlock } from './RegistrationBlock';
import { SpecialGroupField } from './SpecialGroupField';
import type { IWizardBlockProps, IWizardTemplateHints } from './types';

export interface ISettingsBlocksProps extends IWizardBlockProps {
  formats: IActivityFormatMeta[];
  template: IWizardTemplateHints;
  /** Название шаблона для подписи «Из шаблона «Футбол»»; у своего варианта — нет. */
  templateName?: string;
  expanded: ReadonlySet<IEventWizardBlock>;
  onExpandedChange(block: IEventWizardBlock, isExpanded: boolean): void;
  /** Что исправить в каждом блоке. */
  issues: Partial<Record<IEventWizardBlock, string[]>>;
}

/**
 * Пять блоков настроек на «Проверьте»: свёрнутая сводка того, что подставлено из шаблона,
 * и «Изменить» — редактор прямо в карточке. Закреплённое справочником — с замком.
 */
export const SettingsBlocks = ({
  formats,
  template,
  templateName,
  expanded,
  onExpandedChange,
  issues,
  ...blockProps
}: ISettingsBlocksProps) => {
  const editors: Record<IEventWizardBlock, ReactNode> = {
    composition: <CompositionBlock {...blockProps} formats={formats} template={template} />,
    levelAge: <LevelAgeBlock {...blockProps} />,
    conditions: <ConditionsBlock {...blockProps} template={template} />,
    registration: <RegistrationBlock {...blockProps} formats={formats} />,
    private: <PrivateInfoBlock control={blockProps.control} values={blockProps.values} />,
  };

  return (
    <div className="flex flex-col gap-4">
      <SpecialGroupField control={blockProps.control} />
      {EVENT_WIZARD_BLOCKS.map((block) => (
        <SummaryBlock
          key={block}
          title={EVENT_WIZARD_BLOCK_TITLES[block]}
          templateName={block === 'private' ? undefined : templateName}
          rows={getBlockSummaryRows(block, { values: blockProps.values, lockedFields: blockProps.lockedFields })}
          isExpanded={expanded.has(block)}
          onExpandedChange={(isExpanded) => onExpandedChange(block, isExpanded)}
          errors={issues[block]}
        >
          {editors[block]}
        </SummaryBlock>
      ))}
    </div>
  );
};
