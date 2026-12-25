import { SpecialGroupsModule } from "../special-groups/special-groups.module";
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { ProfilesController } from "./profiles.controller";
import { ProfilesService } from "./profiles.service";

/** Пошаговый профиль участника поверх справочника видов спорта. */
@Module({
  imports: [AuthModule, SpecialGroupsModule],
  controllers: [ProfilesController],
  providers: [ProfilesService],
})
export class ProfilesModule {}
