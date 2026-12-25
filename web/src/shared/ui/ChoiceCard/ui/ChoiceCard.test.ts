import { ChoiceChip } from '@/shared/ui/ChoiceChip';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChoiceCard } from './ChoiceCard';

const noop = () => {};

describe('ChoiceCard и ChoiceChip', () => {
  it('карточка сообщает выбор через aria-pressed и показывает галочку только выбранной', () => {
    const selected = renderToString(
      createElement(ChoiceCard, { label: 'Бег', description: 'Популярное', isSelected: true, onChange: noop }),
    );
    const idle = renderToString(createElement(ChoiceCard, { label: 'Бег', isSelected: false, onChange: noop }));

    expect(selected).toContain('aria-pressed="true"');
    expect(selected).toContain('Популярное');
    expect(selected).toContain('<svg');
    expect(idle).toContain('aria-pressed="false"');
    expect(idle).not.toContain('<svg');
  });

  it('чип — настоящая кнопка с подписью, состоянием и блокировкой', () => {
    const chip = renderToString(
      createElement(ChoiceChip, {
        label: 'Будни вечером',
        description: 'пн–пт, 17:00–23:00',
        isSelected: true,
        isDisabled: true,
        onChange: noop,
      }),
    );

    expect(chip).toMatch(/^<button/);
    expect(chip).toContain('aria-pressed="true"');
    expect(chip).toContain('Будни вечером');
    expect(chip).toContain('пн–пт, 17:00–23:00');
    expect(chip).toContain('disabled');
  });
});
