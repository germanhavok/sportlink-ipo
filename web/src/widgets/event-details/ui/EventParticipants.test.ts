import type { IEventDto } from '@/entities/event';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EventParticipants } from './EventParticipants';

vi.mock('@/shared/api/client', () => ({ authApiClient: {}, authApiClientNoAuth: {} }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/features/organizer-cabinet', () => ({
  ApplicationsList: () => createElement('p', null, 'Заявки организатора'),
  ParticipantsList: () => createElement('p', null, 'Уровни участников'),
}));

const event = {
  id: 485,
  organizer: { id: 10, name: 'Организатор' },
  status: 'published',
  registrationMode: 'application',
  participantsCount: 0,
  maxParticipants: 22,
} as IEventDto;

it.each([10, 20, null])('показывает заявки и закрытый состав только автору: viewer=%s', (viewerId) => {
  const client = new QueryClient();
  client.setQueryData([EQueryEnum.GetMe], viewerId === null ? null : { id: viewerId, role: 'user' });
  client.setQueryData([EQueryEnum.GetEventParticipants, event.id], []);
  try {
    const html = renderToStaticMarkup(
      createElement(QueryClientProvider, { client }, createElement(EventParticipants, { event })),
    );
    if (viewerId === event.organizer.id) {
      expect(html).toContain('Заявки организатора');
      expect(html).toContain('Уровни участников');
    } else {
      expect(html).not.toContain('Заявки организатора');
      expect(html).not.toContain('Уровни участников');
      expect(html).toContain('Пока никто не записался');
    }
  } finally {
    client.clear();
  }
});

it.each([1, 0])('считает участников и свободные места по составу при устаревшей карточке: %s', (count) => {
  const client = new QueryClient();
  client.setQueryData([EQueryEnum.GetMe], null);
  client.setQueryData(
    [EQueryEnum.GetEventParticipants, event.id],
    count ? [{ id: 20, name: 'Участник Б', teamId: null, roleSlotId: null }] : [],
  );
  try {
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(EventParticipants, {
          event: { ...event, participantsCount: 9, spotsLeft: 13, startsAt: '2099-10-21T12:00:00Z' },
          now: new Date('2026-10-20T12:00:00Z'),
        }),
      ),
    );
    expect(html).toContain(`${count} из 22`);
    expect(html).toContain(count ? 'Свободно 21 место' : 'Свободно 22 места');
    expect(html.includes('Участник Б')).toBe(count === 1);
  } finally {
    client.clear();
  }
});
