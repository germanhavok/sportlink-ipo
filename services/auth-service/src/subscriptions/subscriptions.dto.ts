import { ApiProperty } from "@nestjs/swagger";
import { AuthorDto } from "../social/social.dto";

export class SubscribedAuthorDto extends AuthorDto {
  @ApiProperty({ type: "boolean" }) available!: boolean;
}

export class SubscribedAuthorPageDto {
  @ApiProperty({ type: () => SubscribedAuthorDto, isArray: true })
  items!: SubscribedAuthorDto[];
  @ApiProperty({ type: "integer", nullable: true })
  nextCursor!: number | null;
}

/** Сохраняет только уже известный ID подписки, не раскрывая закрытый профиль. */
export function unavailableSubscribedAuthor(id: number): SubscribedAuthorDto {
  return {
    id,
    available: false,
    name: "Автор больше недоступен",
    profileUrl: `/people/${id}`,
    kind: "user",
    organizationId: null,
  };
}
