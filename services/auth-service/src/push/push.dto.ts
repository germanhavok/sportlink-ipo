import { ApiProperty } from "@nestjs/swagger";
import { StringField } from "../common/dto-fields";

export class RegisterPushTokenDto {
  @StringField({
    minLength: 1,
    maxLength: 4096,
    trim: true,
    description: "Токен FCM, полученный браузером через `getToken`",
  })
  token!: string;
}

export class PushTokenStatusDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      "Токен FCM текущей сессии или `null`, если пуши для неё не подключены",
  })
  token!: string | null;
}
