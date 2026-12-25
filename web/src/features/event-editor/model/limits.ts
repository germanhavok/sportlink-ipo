/** Ограничения полей личного мероприятия из контракта auth-service (`CreateEventDto` + правила форматов). */
export const EVENT_EDITOR_LIMITS = {
  titleMax: 160,
  descriptionMax: 10000,
  locationMax: 500,
  conditionsMax: 5000,
  skillLevelMax: 200,
  hostNameMax: 200,
  ageMin: 0,
  ageMax: 120,
  participantsMin: 1,
  headToHeadParticipantsMin: 2,
  headToHeadParticipantsMax: 4,
} as const;
