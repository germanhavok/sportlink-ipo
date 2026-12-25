import { ApiProperty } from "@nestjs/swagger";
import { StringField } from "../../common/dto-fields";
import { ParticipantDto } from "./participation.dto";

export class RemoveParticipationDto {
  @StringField({ trim: true, minLength: 5, maxLength: 500 })
  reason!: string;
}

export class BanEventUserDto {
  @StringField({ optional: true, trim: true, maxLength: 500 })
  reason?: string;
}

/** Возвращает блокировку с именем пользователя, без логина и других личных данных. */
export class EventBanDto {
  @ApiProperty({ type: ParticipantDto })
  user!: ParticipantDto;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;
}
