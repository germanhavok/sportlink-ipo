import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CandidatesService } from "./candidates.service";
import { RecommendationsController } from "./recommendations.controller";
import { RecommendationsService } from "./recommendations.service";

/** Подборка мероприятий по профилю, отзывы «Не подходит» и подбор людей организатору. */
@Module({
  imports: [AuthModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, CandidatesService],
})
export class RecommendationsModule {}
