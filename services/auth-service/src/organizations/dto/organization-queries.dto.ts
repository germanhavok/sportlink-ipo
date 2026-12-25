import {
  EnumField,
  IntField,
  LimitQueryField,
  PageQueryField,
  StringField,
} from "../../common/dto-fields";
import { OrganizationStatus } from "../organization-status.enum";

/**
 * Параметры `GET /organizations`.
 */
export class ListPublicOrganizationsQueryDto {
  @StringField({ optional: true, maxLength: 100 })
  search?: string;

  @IntField({ optional: true, fromQuery: true, minimum: 1 })
  sportId?: number;

  @PageQueryField()
  page?: number;

  @LimitQueryField()
  limit?: number;
}

/**
 * Параметры `GET /admin/organizations`.
 */
export class AdminListOrganizationsQueryDto {
  @EnumField({
    optional: true,
    enum: OrganizationStatus,
    enumName: "OrganizationStatus",
  })
  status?: OrganizationStatus;

  @StringField({ optional: true, maxLength: 100 })
  search?: string;

  @PageQueryField()
  page?: number;

  @LimitQueryField()
  limit?: number;
}
