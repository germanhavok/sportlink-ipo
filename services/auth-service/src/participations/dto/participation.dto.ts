import { ApiProperty } from "@nestjs/swagger";
import { FeedbackType } from "../../recommendations/feedback.enums";
import { SkillLevel } from "../../profiles/profile-enums";
import { EventDto } from "../../events/dto/event.dto";
import { EventParticipation } from "../event-participation.entity";
import { ParticipationStatus } from "../participation-status.enum";

/** Раскрывает только имя участника, без логина и данных его профиля. */
export class ParticipantDto {
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "string" })
  name!: string;
}

/** Возвращает запись и решение организатора, не сериализуя ORM-связи. */
export class ParticipationDto {
  @ApiProperty({ type: "integer" })
  id!: number;
  @ApiProperty({ type: "integer" })
  eventId!: number;
  @ApiProperty({ enum: ParticipationStatus, enumName: "ParticipationStatus" })
  status!: ParticipationStatus;
  @ApiProperty({ type: "integer", nullable: true })
  teamId!: number | null;
  @ApiProperty({ type: "integer", nullable: true })
  roleSlotId!: number | null;
  @ApiProperty({ type: "string", nullable: true })
  message!: string | null;
  @ApiProperty({ type: "string", nullable: true })
  answer!: string | null;
  @ApiProperty({ type: "string", nullable: true })
  decisionReason!: string | null;
  @ApiProperty({ type: "boolean" })
  firstTime!: boolean;
  @ApiProperty({ type: "boolean" })
  meetRequest!: boolean;
  @ApiProperty({ type: "integer", nullable: true })
  waitlistPosition!: number | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  decidedAt!: string | null;
  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;
  @ApiProperty({ type: "string", format: "date-time" })
  updatedAt!: string;

  static fromEntity(p: EventParticipation): ParticipationDto {
    return {
      id: p.id,
      eventId: p.eventId,
      status: p.status,
      teamId: p.teamId,
      roleSlotId: p.roleSlotId,
      message: p.message,
      answer: p.answer,
      decisionReason: p.decisionReason,
      firstTime: p.firstTime,
      meetRequest: p.meetRequest,
      waitlistPosition: null,
      decidedAt: p.decidedAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  }
}

/** Добавляет к публичной карточке только состояние текущего пользователя. */
export class EventDetailsDto extends EventDto {
  @ApiProperty({ type: "boolean" })
  isBanned!: boolean;

  @ApiProperty({ type: ParticipationDto, nullable: true })
  myParticipation!: ParticipationDto | null;
}

export class OrganizerParticipationDto extends ParticipationDto {
  @ApiProperty({ type: ParticipantDto })
  user!: ParticipantDto;
  @ApiProperty({ type: "integer", nullable: true })
  inviteId!: number | null;
}

/** Дополняет закрытый состав уровнем и ролями из интереса к виду спорта мероприятия. */
export class EventParticipantDto extends OrganizerParticipationDto {
  @ApiProperty({ enum: SkillLevel, enumName: "SkillLevel", nullable: true })
  level!: SkillLevel | null;
  @ApiProperty({ type: "string", isArray: true })
  roleCodes!: string[];
}

export class MyParticipationDto extends ParticipationDto {
  @ApiProperty({
    type: "string",
    enum: [FeedbackType.Liked, FeedbackType.Disliked],
    nullable: true,
    description:
      "Оценка текущего участника; null, если мероприятие ещё не оценено",
  })
  rating!: FeedbackType.Liked | FeedbackType.Disliked | null;

  @ApiProperty({ type: EventDto })
  event!: EventDto;
}

export class ParticipationPageDto {
  @ApiProperty({ type: EventParticipantDto, isArray: true })
  items!: EventParticipantDto[];
  @ApiProperty({ type: "integer" })
  total!: number;
  @ApiProperty({ type: "integer" })
  page!: number;
  @ApiProperty({ type: "integer" })
  limit!: number;
}

export class MyParticipationPageDto {
  @ApiProperty({ type: MyParticipationDto, isArray: true })
  items!: MyParticipationDto[];
  @ApiProperty({ type: "integer" })
  total!: number;
  @ApiProperty({ type: "integer" })
  page!: number;
  @ApiProperty({ type: "integer" })
  limit!: number;
}

export class PublicParticipantDto extends ParticipantDto {
  @ApiProperty({ type: "integer", nullable: true })
  teamId!: number | null;
  @ApiProperty({ type: "integer", nullable: true })
  roleSlotId!: number | null;
}
