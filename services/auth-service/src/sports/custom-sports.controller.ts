import { CustomSportDto } from "./dto/custom-sport.dto";
import { Controller, Get, Query } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiErrors } from "../common/api-responses";
import { ListSportsQueryDto } from "./dto/list-sports-query.dto";
import { SportsService } from "./sports.service";

/** Публикует пользовательские варианты отдельно от официального справочника. */
@ApiTags("sports")
@Controller("api/v1/custom-sports")
export class CustomSportsController {
  constructor(private readonly service: SportsService) {}
  @Get()
  @ApiOperation({
    operationId: "listCustomSports",
    summary: "Свои варианты видов спорта",
  })
  @ApiOkResponse({ type: CustomSportDto, isArray: true })
  @ApiErrors([400])
  list(@Query() query: ListSportsQueryDto): Promise<CustomSportDto[]> {
    return this.service.listCustom(query.search);
  }
}
