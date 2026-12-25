import {
  BooleanField,
  EnumField,
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { ParticipationStatus } from "../participation-status.enum";

export class JoinEventDto {
  @IntField({ optional: true, minimum: 1 })
  teamId?: number;
  @IntField({ optional: true, minimum: 1 })
  roleSlotId?: number;
  @StringField({ optional: true, trim: true, maxLength: 500 })
  message?: string;
  @StringField({ optional: true, trim: true, maxLength: 500 })
  answer?: string;
  @BooleanField({ optional: true })
  firstTime?: boolean;
  @BooleanField({ optional: true })
  meetRequest?: boolean;
}

export class RejectParticipationDto {
  @StringField({ optional: true, trim: true, maxLength: 500 })
  reason?: string;
}

export class ParticipationQueryDto {
  @EnumField({
    enum: ParticipationStatus,
    enumName: "ParticipationStatus",
    optional: true,
  })
  status?: ParticipationStatus;
  @PageQueryField()
  page?: number;
  @LimitQueryField()
  limit?: number;
}

export enum ParticipationScope {
  Upcoming = "upcoming",
  Past = "past",
}

export class MyParticipationsQueryDto extends ParticipationQueryDto {
  @EnumField({
    enum: ParticipationScope,
    enumName: "ParticipationScope",
    optional: true,
  })
  scope?: ParticipationScope;
}
