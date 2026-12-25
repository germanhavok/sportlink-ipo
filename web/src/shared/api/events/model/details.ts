import type { components } from '../../schema/auth-service';

/** Карточка мероприятия: `privateInfo` и `myParticipation` приходят только со своим JWT. */
export type IPublicEventDetails = components['schemas']['EventDetailsDto'];

/** Подтверждённый участник: публично видно только имя. */
export type IPublicParticipant = components['schemas']['PublicParticipantDto'];
