export enum EQueryEnum {
  GetMe = 'GetMe',
  GetSports = 'GetSports',
  GetSport = 'GetSport',
  GetPublicEvents = 'GetPublicEvents',
  GetEventsForPeriod = 'GetEventsForPeriod',
  GetPublicEvent = 'GetPublicEvent',
  GetOrganizationEvents = 'GetOrganizationEvents',
  GetOwnEvents = 'own-events',
  GetActivityFormats = 'activity-formats',
  GeocodeLocation = 'GeocodeLocation',
  GetMyOrganization = 'GetMyOrganization',
  GetPublicOrganization = 'GetPublicOrganization',
  GetPublicOrganizations = 'GetPublicOrganizations',
  GetEventParticipants = 'GetEventParticipants',
  // Профиль участника (E-WEB1)
  GetMyProfile = 'GetMyProfile',
  // Рекомендации (E-WEB2, E-WEB3): ответ на вопрос профиля сбрасывает подборку по этому ключу
  GetRecommendedEvents = 'GetRecommendedEvents',
  // Выбор вида спорта (A1)
  GetSportSuggestions = 'GetSportSuggestions',
  GetCustomSports = 'GetCustomSports',
  // Кабинет организатора (D5): состав и заявки одного мероприятия
  GetEventParticipations = 'GetEventParticipations',
  // «Мои записи» (D4)
  GetMyParticipations = 'GetMyParticipations',
  // Уведомления (D8)
  GetMyNotifications = 'GetMyNotifications',
  GetUnreadNotificationsCount = 'GetUnreadNotificationsCount',
  // Обсуждение под мероприятием (D3)
  GetEventComments = 'GetEventComments',
  // Блокировки на мероприятии (D9)
  GetEventBans = 'GetEventBans',
  // Подбор людей организатору (E-WEB4)
  GetEventCandidates = 'GetEventCandidates',
  // Приглашения по ссылке (A5)
  GetEventInvites = 'GetEventInvites',
  GetInvite = 'GetInvite',
}
