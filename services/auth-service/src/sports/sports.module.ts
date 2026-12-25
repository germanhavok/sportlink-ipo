import {
  SportTermsController,
  AdminSportTermsController,
} from "./sport-terms.controller";
import { SportTermsService } from "./sport-terms.service";
import { CustomSportsController } from "./custom-sports.controller";
import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SportsController } from "./sports.controller";
import { AdminSportsController } from "./admin-sports.controller";
import { SportsService } from "./sports.service";
import { AdminCustomSportsController } from "./admin-custom-sports.controller";

/** Предоставляет официальный справочник и отдельный список вариантов пользователей. */
@Module({
  imports: [AuthModule],
  controllers: [
    SportsController,
    AdminSportsController,
    SportTermsController,
    AdminSportTermsController,
    CustomSportsController,
    AdminCustomSportsController,
  ],
  providers: [SportsService, SportTermsService],
})
export class SportsModule {}
