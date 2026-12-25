import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { Auth, CurrentUser } from "../auth/auth.decorators";
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from "../auth/authenticated-user";
import { OptionalAccessTokenGuard } from "../auth/guards/optional-access-token.guard";
import { ApiErrors } from "../common/api-responses";
import { ParseIdPipe } from "../common/parse-id.pipe";
import { UserRole } from "../users/user-role.enum";
import { CandidatesService } from "./candidates.service";
import { CandidateDto, ListCandidatesQueryDto } from "./dto/candidate.dto";
import { CreateFeedbackDto, EventFeedbackDto } from "./dto/feedback.dto";
import {
  ListRecommendationsQueryDto,
  RecommendationDto,
} from "./dto/recommendation.dto";
import { RecommendationsService } from "./recommendations.service";

interface CacheResponse {
  setHeader(name: string, value: string): void;
}

/** «Подобрано для вас», «Не подходит» / «Понравилось?» и подбор людей организатору. */
@ApiTags("recommendations")
@Controller("api/v1")
export class RecommendationsController {
  constructor(
    private readonly recommendations: RecommendationsService,
    private readonly candidates: CandidatesService,
  ) {}

  @Get("recommendations/events")
  @UseGuards(OptionalAccessTokenGuard)
  @ApiOperation({
    operationId: "listRecommendedEvents",
    summary: "«Подобрано для вас» с причинами",
    security: [{}, { "access-token": [] }],
  })
  @ApiOkResponse({ type: RecommendationDto, isArray: true })
  @ApiErrors([400, 401])
  list(
    @Query() query: ListRecommendationsQueryDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: CacheResponse,
  ): Promise<RecommendationDto[]> {
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("Vary", "Authorization");
    return this.recommendations.list(query, request.user);
  }

  @Post("events/:id/feedback")
  @Auth(UserRole.User)
  @ApiOperation({
    operationId: "createEventFeedback",
    summary: "«Не подходит» или «Понравилось?»",
  })
  @ApiParam({ name: "id", schema: { type: "integer", minimum: 1 } })
  @ApiCreatedResponse({ type: EventFeedbackDto })
  @ApiErrors([400, 401, 403, 404, 409])
  createFeedback(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateFeedbackDto,
  ): Promise<EventFeedbackDto> {
    return this.recommendations.createFeedback(id, actor, dto);
  }

  @Get("events/:id/candidates")
  @Auth()
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({
    operationId: "listEventCandidates",
    summary: "Подходящие люди для недостающих мест (автору)",
  })
  @ApiParam({ name: "id", schema: { type: "integer", minimum: 1 } })
  @ApiOkResponse({ type: CandidateDto, isArray: true })
  @ApiErrors([400, 401, 403, 404])
  listCandidates(
    @Param("id", new ParseIdPipe("Мероприятие не найдено")) id: number,
    @Query() query: ListCandidatesQueryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CandidateDto[]> {
    return this.candidates.list(id, query, actor);
  }
}
