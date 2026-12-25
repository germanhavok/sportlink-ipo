import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SpecialGroupsService } from "./special-groups.service";
import {
  SpecialGroupsController,
  AdminSpecialGroupsController,
} from "./special-groups.controller";
@Module({
  imports: [AuthModule],
  providers: [SpecialGroupsService],
  controllers: [SpecialGroupsController, AdminSpecialGroupsController],
  exports: [SpecialGroupsService],
})
export class SpecialGroupsModule {}
