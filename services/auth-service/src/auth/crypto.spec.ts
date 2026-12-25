import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "./crypto";

describe("хеширование паролей (scrypt)", () => {
  it("хеш имеет формат scrypt$соль$ключ и проверяется исходным паролем", async () => {
    const hash = await hashPassword("s3cret-pass");
    assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    assert.equal(await verifyPassword("s3cret-pass", hash), true);
    assert.equal(await verifyPassword("wrong-pass", hash), false);
  });

  it("одинаковые пароли дают разные хеши за счёт соли", async () => {
    assert.notEqual(
      await hashPassword("same-password"),
      await hashPassword("same-password"),
    );
  });

  it("повреждённый хеш не проходит проверку", async () => {
    assert.equal(await verifyPassword("x", "plain"), false);
    assert.equal(await verifyPassword("x", "bcrypt$a$b"), false);
    assert.equal(await verifyPassword("x", "scrypt$00$00"), false);
  });
});
