import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiException } from "./api-exception";
import {
  assertResourceVersion,
  etag,
  parseResourceVersion,
} from "./resource-version";

describe("Версии ресурсов", () => {
  it("круговой разбор ETag не теряет целочисленную версию", () => {
    for (const version of [1, 2, 100, 2147483647])
      assert.equal(parseResourceVersion(etag(version)), version);
  });

  it("различает отсутствие If-Match, неправильный формат и устаревшую версию", () => {
    assert.throws(
      () => parseResourceVersion(undefined),
      (error: unknown) =>
        error instanceof ApiException && error.getStatus() === 428,
    );
    for (const value of [
      "",
      "*",
      "1",
      'W/"1"',
      '"01"',
      '"-1"',
      '"1.1"',
      '"1", "2"',
      '"2147483648"',
    ])
      assert.throws(
        () => parseResourceVersion(value),
        (error: unknown) =>
          error instanceof ApiException && error.getStatus() === 400,
      );
    assert.doesNotThrow(() => assertResourceVersion(5, 5));
    assert.throws(
      () => assertResourceVersion(5, 4),
      (error: unknown) =>
        error instanceof ApiException && error.getStatus() === 412,
    );
  });
});
