import type { IEventDto } from '@/entities/event';
import { EQueryEnum } from '@/shared/lib/constants/queryEnum';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EventTeams } from './EventTeams';

vi.mock('@/shared/api/client', () => ({ authApiClient: {}, authApiClientNoAuth: {} }));

it.each([1, 0])('синхронизирует счётчик команды с составом: %s', (count) => {
  const client = new QueryClient();
  client.setQueryData([EQueryEnum.GetMe], null);
  client.setQueryData(
    [EQueryEnum.GetEventParticipants, 485],
    count ? [{ id: 20, name: 'Участник Б', teamId: 113, roleSlotId: null }] : [],
  );
  const event = {
    id: 485,
    format: 'player_game',
    registrationMode: 'application',
    sport: { id: 1, name: 'Футбол' },
    teams: [{ id: 113, name: 'Команда 1', capacity: 11, taken: 7, captain: null, lookingFor: [] }],
    roleSlots: [],
    teamCount: 2,
  } as unknown as IEventDto;
  try {
    const html = renderToStaticMarkup(
      createElement(QueryClientProvider, { client }, createElement(EventTeams, { event })),
    );
    expect(html).toContain(`${count} из 11`);
    expect(html.includes('Участник Б')).toBe(count === 1);
  } finally {
    client.clear();
  }
});
