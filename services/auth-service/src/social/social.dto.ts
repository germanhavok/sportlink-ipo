import { ApiProperty } from "@nestjs/swagger";
import {
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../common/dto-fields";
import { PostStatus } from "./post.entity";
export const MAX_POST_TEXT = 5000;
export const MAX_POST_PHOTO_BYTES = 1024 * 1024;
export class AuthorDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: "string" }) name!: string;
  @ApiProperty({ enum: ["user", "organization"] }) kind!:
    "user" | "organization";
  @ApiProperty({ type: "integer", nullable: true }) organizationId!:
    number | null;
  @ApiProperty({ type: "string" }) profileUrl!: string;
}
export class PostDto {
  @ApiProperty({ type: "integer" }) id!: number;
  @ApiProperty({ type: () => AuthorDto }) author!: AuthorDto;
  @ApiProperty({ type: "string" }) text!: string;
  @ApiProperty({ type: "string", nullable: true }) photoUrl!: string | null;
  @ApiProperty({ type: "string", format: "date-time" }) createdAt!: string;
}
export class AdminPostDto extends PostDto {
  @ApiProperty({ enum: PostStatus, enumName: "PostStatus" })
  status!: PostStatus;
  @ApiProperty({ type: "string", nullable: true }) hiddenReason!: string | null;
  @ApiProperty({ type: "string", format: "date-time", nullable: true })
  hiddenAt!: string | null;
}
export class PostsQueryDto {
  @LimitQueryField() limit?: number;
  @IntField({ optional: true, fromQuery: true, minimum: 1 }) beforeId?: number;
}
export class PostPageDto {
  @ApiProperty({ type: () => PostDto, isArray: true }) items!: PostDto[];
  @ApiProperty({ type: "integer", nullable: true }) nextCursor!: number | null;
}
export class AdminPostsQueryDto {
  @PageQueryField() page?: number;
  @LimitQueryField() limit?: number;
}
export class AdminPostPageDto {
  @ApiProperty({ type: () => AdminPostDto, isArray: true })
  items!: AdminPostDto[];
  @ApiProperty({ type: "integer" }) total!: number;
  @ApiProperty({ type: "integer" }) page!: number;
  @ApiProperty({ type: "integer" }) limit!: number;
}
export class CreatePostDto {
  @StringField({ optional: true, maxLength: MAX_POST_TEXT, trim: true })
  text?: string;
  @StringField({
    optional: true,
    maxLength: 1398104,
    description:
      "Одно фото JPEG/PNG/WebP, base64 без data URL, до 1048576 байт",
  })
  photoBase64?: string;
}
export class HidePostDto {
  @StringField({ minLength: 5, maxLength: 1000, trim: true }) reason!: string;
}
export class SubscriptionDto {
  @ApiProperty({ type: "boolean" }) subscribed!: boolean;
}
export class AuthorPageDto {
  @ApiProperty({ type: () => AuthorDto, isArray: true }) items!: AuthorDto[];
  @ApiProperty({ type: "integer", nullable: true }) nextCursor!: number | null;
}
