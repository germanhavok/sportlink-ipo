import { ApiProperty } from "@nestjs/swagger";
import { NestedField, StringField } from "../../common/dto-fields";
import { OrganizationProfileInputDto } from "../../organizations/dto/organization-profile-input.dto";
import { OrganizationDto } from "../../organizations/dto/organization.dto";
import { UserRole } from "../../users/user-role.enum";
import { LoginField, PasswordField, PersonNameField } from "./account-fields";

/**
 * Пара токенов, выдаваемая при регистрации, входе и обновлении.
 */
export class TokenPairDto {
  @ApiProperty({ type: "string" })
  access_token!: string;

  @ApiProperty({ type: "string" })
  refresh_token!: string;
}

/**
 * Тело регистрации обычного пользователя.
 */
export class RegisterUserDto {
  @LoginField()
  login!: string;

  @PasswordField()
  password!: string;

  @PersonNameField()
  name!: string;
}

/**
 * Тело регистрации аккаунта организации вместе с профилем-заявкой.
 */
export class RegisterOrganizationDto {
  @LoginField()
  login!: string;

  @PasswordField()
  password!: string;

  @PersonNameField("Имя представителя организации")
  name!: string;

  @NestedField(() => OrganizationProfileInputDto)
  organization!: OrganizationProfileInputDto;
}

/**
 * Частичное изменение своего аккаунта: меняются только переданные поля.
 * Логин приводится к нижнему регистру и должен быть уникален.
 */
export class UpdateMeDto {
  @LoginField({ optional: true })
  login?: string;

  @PersonNameField(undefined, { optional: true })
  name?: string;
}

/**
 * Тело входа. Ограничения мягче регистрационных, чтобы могли войти
 * аккаунты, созданные до введения правил для логина и пароля.
 */
export class LoginDto {
  @StringField({ minLength: 1, maxLength: 64, trim: true })
  login!: string;

  @StringField({ minLength: 1, maxLength: 128 })
  password!: string;
}

/**
 * Текущий аккаунт. Для роли `organization` содержит профиль организации,
 * для остальных ролей `organization = null`.
 */
export class MeDto {
  @ApiProperty({ type: "integer" })
  id!: number;

  @ApiProperty({ type: "string" })
  login!: string;

  @ApiProperty({ type: "string" })
  name!: string;

  @ApiProperty({ enum: UserRole, enumName: "UserRole" })
  role!: UserRole;

  @ApiProperty({ type: "string", format: "date-time" })
  createdAt!: string;

  @ApiProperty({ type: () => OrganizationDto, nullable: true })
  organization!: OrganizationDto | null;
}
