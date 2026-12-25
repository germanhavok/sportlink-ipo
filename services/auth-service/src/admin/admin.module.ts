import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { OrganizationsModule } from "../organizations/organizations.module";
import { AdminController } from "./admin.controller";
import { AdminUsersService } from "./admin-users.service";

@Module({
  imports: [AuthModule, OrganizationsModule],
  controllers: [AdminController],
  providers: [AdminUsersService],
})
export class AdminModule {}
