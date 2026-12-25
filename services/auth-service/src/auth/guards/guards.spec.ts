import assert from "node:assert/strict";
import { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { beforeEach, describe, it } from "node:test";
import { ApiException } from "../../common/api-exception";
import { createTestContext, TestContext } from "../../testing/fixtures";
import { UserRole } from "../../users/user-role.enum";
import { AuthenticatedRequest } from "../authenticated-user";
import { Roles } from "../roles.decorator";
import { AccessTokenGuard } from "./access-token.guard";
import { RolesGuard } from "./roles.guard";

@Roles(UserRole.Admin)
class AdminOnlyController {
  list(): void {}

  @Roles(UserRole.Organization)
  organizationAction(): void {}
}

class OpenController {
  anyone(): void {}
}

function contextFor(
  request: AuthenticatedRequest,
  controller: new () => object,
  method: string,
): ExecutionContext {
  const handler = (controller.prototype as Record<string, () => void>)[method];
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

function isApiError(status: number) {
  return (error: unknown) =>
    error instanceof ApiException && error.getStatus() === status;
}

describe("RolesGuard", () => {
  const guard = new RolesGuard(new Reflector());
  const user = (role: UserRole): AuthenticatedRequest => ({
    headers: {},
    user: { id: 1, role, sessionId: "s" },
  });

  it("пропускает роль из @Roles контроллера и отказывает остальным с 403", () => {
    assert.equal(
      guard.canActivate(
        contextFor(user(UserRole.Admin), AdminOnlyController, "list"),
      ),
      true,
    );
    assert.throws(
      () =>
        guard.canActivate(
          contextFor(user(UserRole.User), AdminOnlyController, "list"),
        ),
      isApiError(403),
    );
  });

  it("@Roles метода переопределяет роли контроллера", () => {
    const context = (role: UserRole) =>
      contextFor(user(role), AdminOnlyController, "organizationAction");
    assert.equal(guard.canActivate(context(UserRole.Organization)), true);
    assert.throws(
      () => guard.canActivate(context(UserRole.Admin)),
      isApiError(403),
    );
  });

  it("без @Roles пропускает любую роль", () => {
    assert.equal(
      guard.canActivate(
        contextFor(user(UserRole.User), OpenController, "anyone"),
      ),
      true,
    );
  });

  it("без пользователя в запросе даёт 401", () => {
    assert.throws(
      () =>
        guard.canActivate(
          contextFor({ headers: {} }, AdminOnlyController, "list"),
        ),
      isApiError(401),
    );
  });
});

describe("AccessTokenGuard", () => {
  let ctx: TestContext;
  let guard: AccessTokenGuard;

  beforeEach(() => {
    ctx = createTestContext();
    guard = new AccessTokenGuard(ctx.auth);
  });

  it("кладёт пользователя из действующего access-токена в request.user", async () => {
    const tokens = await ctx.auth.registerUser({
      login: "ivan",
      password: "s3cret-pass",
      name: "Иван",
    });
    const request: AuthenticatedRequest = {
      headers: { authorization: `Bearer ${tokens.access_token}` },
    };
    assert.equal(
      await guard.canActivate(contextFor(request, OpenController, "anyone")),
      true,
    );
    assert.equal(request.user?.role, UserRole.User);
    assert.equal(request.user?.id, 1);
  });

  it("без заголовка, с чужой схемой или недействительным токеном даёт 401", async () => {
    const tokens = await ctx.auth.registerUser({
      login: "ivan",
      password: "s3cret-pass",
      name: "Иван",
    });
    for (const authorization of [
      undefined,
      `Basic ${tokens.access_token}`,
      "Bearer garbage",
      `Bearer ${tokens.refresh_token}`,
    ]) {
      await assert.rejects(
        guard.canActivate(
          contextFor({ headers: { authorization } }, OpenController, "anyone"),
        ),
        isApiError(401),
        String(authorization),
      );
    }
  });
});
