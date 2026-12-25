import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SocialModule } from "../social/social.module";
import { PostsController } from "./posts.controller";
import { PostsService } from "./posts.service";

@Module({
  imports: [AuthModule, SocialModule],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
