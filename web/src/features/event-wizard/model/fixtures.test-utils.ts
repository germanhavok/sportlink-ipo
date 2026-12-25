import type { IActivityFormatMeta } from '@/shared/api/myEvents';
import type { ISportOption, ISportTemplate } from './types';
import type { IEventWizardValues } from './values';
import { eventWizardInitialValues } from './values';

export const NOW = new Date('2026-10-19T12:00:00+03:00');
export const now = () => NOW;

/** Справочник форматов — как отдаёт `GET /activity-formats` (после B3: `head_to_head` требует `levelMin`). */
export const FORMATS: IActivityFormatMeta[] = [
  { format: 'open_group', label: 'Общий сбор', allowedModes: ['free', 'application'], requiredFields: [] },
  {
    format: 'player_game',
    label: 'Игра с составом',
    allowedModes: ['free', 'application'],
    requiredFields: ['minParticipants', 'maxParticipants'],
  },
  {
    format: 'head_to_head',
    label: 'Один на один',
    allowedModes: ['free', 'application'],
    requiredFields: ['minParticipants', 'maxParticipants', 'skillLevel'],
  },
  {
    format: 'coached_session',
    label: 'Занятие с тренером',
    allowedModes: ['free', 'application'],
    requiredFields: ['maxParticipants', 'hostName'],
  },
  { format: 'team', label: 'Командное', allowedModes: ['application'], requiredFields: [] },
];

const emptyTemplate: ISportTemplate = {
  registrationMode: null,
  minParticipants: null,
  maxParticipants: null,
  teamCount: null,
  teamSize: null,
  levelMin: null,
  levelMax: null,
  minAge: null,
  maxAge: null,
  durationMinutes: null,
  conditions: null,
  equipment: [],
  roles: [],
  beginnerFriendly: true,
  allowLateJoin: false,
  locationType: 'offline',
  lockedFields: [],
};

export const football: ISportOption = {
  id: 1,
  name: 'Футбол',
  isAdminDefined: true,
  defaultFormat: 'player_game',
  template: {
    ...emptyTemplate,
    minParticipants: 10,
    maxParticipants: 14,
    teamCount: 2,
    teamSize: 7,
    levelMin: 'intermediate',
    levelMax: 'advanced',
    minAge: 14,
    durationMinutes: 90,
    conditions: 'Искусственный газон',
    equipment: ['Бутсы', 'Форма'],
    roles: [{ code: 'goalkeeper', name: 'Вратарь', defaultCount: 1 }],
    beginnerFriendly: false,
    lockedFields: ['minAge'],
  },
};

/** Как в сиде C1b: командный формат, только по заявке, онлайн закреплён справочником. */
export const esports: ISportOption = {
  id: 21,
  name: 'Киберспорт',
  isAdminDefined: true,
  defaultFormat: 'team',
  template: {
    ...emptyTemplate,
    registrationMode: 'application',
    minParticipants: 2,
    maxParticipants: 10,
    teamCount: 2,
    teamSize: 5,
    locationType: 'online',
    durationMinutes: 120,
    equipment: ['Компьютер', 'Гарнитура'],
    lockedFields: ['locationType'],
  },
};

/** Один на один: уровень обязателен (правило формата). */
export const chess: ISportOption = {
  id: 8,
  name: 'Шахматы',
  isAdminDefined: true,
  defaultFormat: 'head_to_head',
  template: {
    ...emptyTemplate,
    minParticipants: 2,
    maxParticipants: 2,
    levelMin: 'intermediate',
    levelMax: 'advanced',
    durationMinutes: 60,
    equipment: ['Шахматы'],
    beginnerFriendly: false,
  },
};

/** Занятие с тренером, можно присоединиться после начала. */
export const yoga: ISportOption = {
  id: 12,
  name: 'Фитнес-йога',
  isAdminDefined: true,
  defaultFormat: 'coached_session',
  template: {
    ...emptyTemplate,
    registrationMode: 'application',
    minParticipants: 2,
    maxParticipants: 20,
    durationMinutes: 60,
    equipment: ['Коврик', 'Удобная одежда'],
    allowLateJoin: true,
  },
};

/** Существующий свой вариант («Уже указывали: Падел»): строка `sports` без шаблона. */
export const padel: ISportOption = {
  id: 77,
  name: 'Падел',
  isAdminDefined: false,
  defaultFormat: 'open_group',
  template: null,
};

/** Корректно заполненные шаги с вопросами (офлайн, свой вариант не выбран). */
export const filledValues = (patch: Partial<IEventWizardValues> = {}): IEventWizardValues => ({
  ...eventWizardInitialValues,
  sportId: 1,
  startsAt: '2026-10-25T10:00:00+03:00',
  durationMinutes: 90,
  location: 'Москва, Лужники',
  latitude: 55.715765,
  longitude: 37.553634,
  title: 'Футбол в субботу',
  description: 'Играем 7 на 7, приходите',
  ...patch,
});
