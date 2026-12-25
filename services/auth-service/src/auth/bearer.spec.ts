import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractBearerToken } from "./bearer";

describe("extractBearerToken", () => {
  it("достаёт токен из заголовка Bearer без учёта регистра схемы", () => {
    assert.equal(extractBearerToken("Bearer abc.def.ghi"), "abc.def.ghi");
    assert.equal(extractBearerToken("bearer   token "), "token");
  });

  it("возвращает null для отсутствующего, пустого или чужого заголовка", () => {
    for (const header of [
      undefined,
      "",
      "Bearer",
      "Bearer ",
      "Basic abc",
      "Bearer a b",
      ["Bearer a"],
    ]) {
      assert.equal(extractBearerToken(header), null, String(header));
    }
  });
});
