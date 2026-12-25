import { Module } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AuthModule } from "../auth/auth.module";
import {
  AdminPublicProfilesController,
  FeaturedPeopleController,
  MyPublicProfileController,
  PublicProfilesController,
} from "./public-profiles.controller";
import { PUBLIC_PROFILES_REPOSITORY } from "./public-profiles.repository";
import { PublicProfilesService } from "./public-profiles.service";
import { TypeOrmPublicProfilesRepository } from "./typeorm-public-profiles.repository";

/** Подключает независимую публикацию профилей, подборку людей и модерацию. */
@Module({
  imports: [AuthModule],
  controllers: [
    MyPublicProfileController,
    PublicProfilesController,
    FeaturedPeopleController,
    AdminPublicProfilesController,
  ],
  providers: [
    PublicProfilesService,
    {
      provide: PUBLIC_PROFILES_REPOSITORY,
      inject: [DataSource],
      useFactory: (source: DataSource) =>
        new TypeOrmPublicProfilesRepository(source.manager),
    },
  ],
})
export class PublicProfilesModule {}
