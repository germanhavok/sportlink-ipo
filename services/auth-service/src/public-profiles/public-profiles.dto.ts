import { ApiProperty } from "@nestjs/swagger";
import {
  BooleanField,
  EnumField,
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../common/dto-fields";
import { SportInterestDto } from "../profiles/dto/profile.dto";
import { FeaturedStatus } from "./user-public-profile.entity";

/** Изменяет только переданные поля, сохраняя независимость трёх согласий. */
export class UpdatePublicProfileDto {
  @BooleanField({ optional: true }) isPublic?: boolean;
  @BooleanField({ optional: true }) featuredOptIn?: boolean;
  @BooleanField({ optional: true }) showUpcoming?: boolean;
  @StringField({ optional: true, maxLength: 300, trim: true }) bio?: string;
  @StringField({ optional: true, maxLength: 200, trim: true }) quote?: string;
}

/** Описывает фотографию прошедшей встречи с подтверждённым участием владельца. */
export class PublicProfilePhotoInputDto {
  @IntField({ minimum: 1, fromQuery: true }) eventId!: number;
}

/** Возвращает владельцу настройки публикации и состояние модерации. */
export class MyPublicProfileDto {
  @ApiProperty({ type: "integer" }) userId!: number;
  @ApiProperty() name!: string;
  @ApiProperty() isPublic!: boolean;
  @ApiProperty() featuredOptIn!: boolean;
  @ApiProperty() showUpcoming!: boolean;
  @ApiProperty({ maxLength: 300 }) bio!: string;
  @ApiProperty({ maxLength: 200 }) quote!: string;
  @ApiProperty() hasPhoto!: boolean;
  @ApiProperty({ type: "string", nullable: true }) photoUrl!: string | null;
  @ApiProperty({ type: "integer", nullable: true }) photoEventId!:
    number | null;
  @ApiProperty({ enum: FeaturedStatus, enumName: "FeaturedStatus" })
  featuredStatus!: FeaturedStatus;
  @ApiProperty({ type: "string", nullable: true }) moderationReason!:
    string | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  updatedAt!: string | null;
}

/** Описывает публичный вид спорта встречи. */
export class PublicProfileSportDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty() name!: string;
}

/** Возвращает безопасную краткую историю без закрытых данных мероприятия. */
export class PublicProfileEventDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty() title!: string;
  @ApiProperty({ format: "date-time" }) startsAt!: string;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  endsAt!: string | null;
  @ApiProperty({ type: () => PublicProfileSportDto })
  sport!: PublicProfileSportDto;
}

/** Раскрывает только поля, разрешённые для публичной страницы участника. */
export class PublicProfileDto {
  @ApiProperty({ type: "integer" }) userId!: number;
  @ApiProperty() name!: string;
  @ApiProperty({ maxLength: 300 }) bio!: string;
  @ApiProperty({ maxLength: 200 }) quote!: string;
  @ApiProperty() hasPhoto!: boolean;
  @ApiProperty({ type: "string", nullable: true }) photoUrl!: string | null;
  @ApiProperty({ type: () => SportInterestDto, isArray: true })
  interests!: SportInterestDto[];
  @ApiProperty({ type: "integer" }) pastEventsCount!: number;
  @ApiProperty({ type: () => PublicProfileEventDto, isArray: true })
  recentEvents!: PublicProfileEventDto[];
  @ApiProperty({ type: () => PublicProfileEventDto, isArray: true })
  upcomingEvents!: PublicProfileEventDto[];
}

/** Объясняет совпадение участников без раскрытия личных предпочтений. */
export class FeaturedReasonDto {
  @ApiProperty() code!: string;
  @ApiProperty() text!: string;
}

/** Представляет одобренную карточку участника для блока знакомства. */
export class FeaturedPersonDto {
  @ApiProperty({ type: "integer" }) userId!: number;
  @ApiProperty() name!: string;
  @ApiProperty() bio!: string;
  @ApiProperty() quote!: string;
  @ApiProperty() hasPhoto!: boolean;
  @ApiProperty({ type: "string", nullable: true }) photoUrl!: string | null;
  @ApiProperty({ type: () => SportInterestDto, isArray: true })
  interests!: SportInterestDto[];
  @ApiProperty({ type: "integer" }) pastEventsCount!: number;
  @ApiProperty({ type: "integer", nullable: true, minimum: 0, maximum: 100 })
  score!: number | null;
  @ApiProperty({ type: () => FeaturedReasonDto, isArray: true, maxItems: 3 })
  reasons!: FeaturedReasonDto[];
}

/** Ограничивает количество публичных карточек участника. */
export class FeaturedPeopleQueryDto {
  @IntField({
    optional: true,
    minimum: 1,
    maximum: 10,
    default: 3,
    fromQuery: true,
  })
  limit?: number;
}

/** Возвращает карточки, прошедшие модерацию и проверку обоих согласий. */
export class FeaturedPeopleDto {
  @ApiProperty({ type: () => FeaturedPersonDto, isArray: true })
  items!: FeaturedPersonDto[];
}

export enum PublicProfileModerationFilter {
  Pending = "pending",
  Approved = "approved",
  Hidden = "hidden",
}

/** Выбирает страницу очереди модерации публичных профилей. */
export class AdminPublicProfilesQueryDto {
  @EnumField({
    optional: true,
    enum: PublicProfileModerationFilter,
    enumName: "PublicProfileModerationFilter",
  })
  status?: PublicProfileModerationFilter;
  @PageQueryField() page?: number;
  @LimitQueryField() limit?: number;
}

/** Возвращает страницу профилей с общим количеством совпадений. */
export class AdminPublicProfilesDto {
  @ApiProperty({ type: () => MyPublicProfileDto, isArray: true })
  items!: MyPublicProfileDto[];
  @ApiProperty({ type: "integer" }) total!: number;
  @ApiProperty({ type: "integer" }) page!: number;
  @ApiProperty({ type: "integer" }) limit!: number;
}

/** Сохраняет объяснение скрытия карточки и отправляет его владельцу. */
export class HidePublicProfileDto {
  @StringField({ minLength: 1, maxLength: 500, trim: true }) reason!: string;
}
