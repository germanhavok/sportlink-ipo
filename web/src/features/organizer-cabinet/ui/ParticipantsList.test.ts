import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ParticipantsList } from './ParticipantsList';

vi.mock('@/shared/api/client', () => ({ authApiClient: {}, authApiClientNoAuth: {} }));

it.each([1, 0])('показывает состав и занятость при устаревшей карточке: %s', (count) => {
  const client = new QueryClient();
  const participant = {
    id: 1,
    user: { id: 20, name: 'Участник Б' },
    level: 'beginner',
  };
  client.setQueryData([EQueryEnum.GetMe], { id: 10, role: 'user' });
  client.setQueryData([EQueryEnum.GetEventParticipations, 485, { status: 'confirmed', limit: 50, paged: true }, 10], {
    pages: [{ items: count ? [participant] : [], total: count, page: 1, limit: 50 }],
    pageParams: [1],
  });
  try {
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(ParticipantsList, { eventId: 485, event: { participantsCount: 9, maxParticipants: 11 } }),
      ),
    );
    expect(html).toContain(`Занято мест: ${count} из 11`);
    if (count) {
      expect(html).toContain('Участник Б');
      expect(html).toContain('Уровень: Новичок');
    } else {
      expect(html).not.toContain('Участник Б');
    }
  } finally {
    client.clear();
  }
});
