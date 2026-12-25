import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AuthorsService } from "./authors.service";
import { AuthorsController } from "./authors.controller";
@Module({
  imports: [AuthModule],
  controllers: [AuthorsController],
  providers: [AuthorsService],
  exports: [AuthorsService],
})
export class SocialModule {}
