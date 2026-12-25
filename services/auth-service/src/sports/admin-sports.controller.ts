import { Body, Controller, Headers, Param, Patch, Res } from "@nestjs/common";
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Auth } from "../auth/auth.decorators";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { etag, parseResourceVersion } from "../common/resource-version";
import { UserRole } from "../users/user-role.enum";
import { SportDto } from "./dto/sport.dto";
import { UpdateSportDto } from "./dto/update-sport.dto";
import { SportsService } from "./sports.service";

/** Административный путь изменения вида спорта по контракту справочника. */
@ApiTags("admin/sports")
@Auth(UserRole.Admin)
@Controller("api/v1/admin/sports")
export class AdminSportsController {
  constructor(private readonly sports: SportsService) {}

  @Patch(":id")
  @ApiOperation({ operationId: "adminUpdateSport", summary: "Изменить вид спорта" })
  @ApiHeader({ name: "If-Match", required: true, schema: { type: "string", example: '"1"' } })
  @ApiOkResponse({ type: SportDto })
  @ApiErrors([400, 401, 403, 404, 409, 412, 428])
  async update(
    @Param("id", new ParseIdPipe("Вид спорта не найден")) id: number,
    @Headers("if-match") version: string | undefined,
    @Body() dto: UpdateSportDto,
    @Res({ passthrough: true }) response: { setHeader(name: string, value: string): void },
  ): Promise<SportDto> {
    const sport = await this.sports.update(id, parseResourceVersion(version), dto);
    response.setHeader("ETag", etag(sport.version));
    return sport;
  }
}
