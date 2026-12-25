export enum EMutationEnum {
  PostLogin = 'PostLogin',
  PostRegisterUser = 'PostRegisterUser',
  PostRegisterOrganization = 'PostRegisterOrganization',
  PostLogout = 'PostLogout',
  PatchMe = 'PatchMe',
  PatchMyOrganization = 'PatchMyOrganization',
  CreateEvent = 'CreateEvent',
  UpdateEvent = 'UpdateEvent',
  PublishEvent = 'PublishEvent',
  DuplicateEvent = 'DuplicateEvent',
  // Профиль участника (E-WEB1)
  PatchMyProfile = 'PatchMyProfile',
  PutMySport = 'PutMySport',
  DeleteMySport = 'DeleteMySport',
  // Кабинет организатора (D5)
  CancelEvent = 'CancelEvent',
  ApproveParticipation = 'ApproveParticipation',
  RejectParticipation = 'RejectParticipation',
  // Запись (D2)
  JoinEvent = 'JoinEvent',
  LeaveEvent = 'LeaveEvent',
  // Команды (A4)
  CreateEventTeam = 'CreateEventTeam',
  UpdateEventTeam = 'UpdateEventTeam',
  // Рекомендации (E-WEB2)
  PostEventFeedback = 'PostEventFeedback',
  // Уведомления (D8)
  MarkNotificationsRead = 'MarkNotificationsRead',
  // Обсуждение под мероприятием (D3)
  PostEventComment = 'PostEventComment',
  DeleteEventComment = 'DeleteEventComment',
  // Исключение и блокировка участников (D9)
  RemoveParticipation = 'RemoveParticipation',
  BanEventUser = 'BanEventUser',
  UnbanEventUser = 'UnbanEventUser',
  // Подбор людей организатору (E-WEB4)
  PostEventInvitation = 'PostEventInvitation',
  // Приглашения по ссылке (A5)
  CreateEventInvite = 'CreateEventInvite',
  RevokeEventInvite = 'RevokeEventInvite',
  AcceptInvite = 'AcceptInvite',
}
