import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { buildOpenApiDocument, OPENAPI_FILE_PATH } from "./openapi-document";

describe("openapi.json", () => {
  it("закоммиченный документ совпадает со сгенерированным (иначе запустите pnpm --filter auth-service openapi:generate)", async () => {
    const committed: unknown = JSON.parse(
      readFileSync(OPENAPI_FILE_PATH, "utf8"),
    );
    const generated = await buildOpenApiDocument();
    assert.deepStrictEqual(committed, generated);
  });

  it("содержит схемы безопасности access-token/refresh-token и явные operationId у всех операций", async () => {
    const document = await buildOpenApiDocument();
    assert.deepEqual(
      Object.keys(document.components?.securitySchemes ?? {}).sort(),
      ["access-token", "refresh-token"],
    );
    const operationIds = Object.values(document.paths).flatMap((methods) =>
      Object.values(methods as Record<string, { operationId?: string }>).map(
        (operation) => operation.operationId,
      ),
    );
    assert.ok(operationIds.length >= 29);
    assert.equal(new Set(operationIds).size, operationIds.length);
    assert.ok(operationIds.includes("createEvent"));
    assert.ok(operationIds.includes("queryOwnEvents"));
    assert.ok(
      operationIds.every((id) => id && !id.includes("Controller")),
      operationIds.join(", "),
    );
    assert.equal(document.paths["/health"], undefined);
  });
});
