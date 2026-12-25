import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { UserRole } from "../users/user-role.enum";
import { signJwt, verifyJwt } from "./jwt";

const SECRET = "jwt-test-secret";
const NOW = new Date("2026-10-19T12:00:00.000Z");
const SID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const SUBJECT = { sub: "42", role: UserRole.Organization, sid: SID };

function b64(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signRaw(header: object, payload: object, secret = SECRET): string {
  const input = `${b64(header)}.${b64(payload)}`;
  return `${input}.${createHmac("sha256", secret).update(input).digest("base64url")}`;
}

describe("JWT HS256", () => {
  it("выпускает стандартный JWT, который декодируется без библиотек и проходит проверку", () => {
    const token = signJwt(SECRET, { ...SUBJECT, typ: "access" }, 900, NOW);
    const [header, payload, signature] = token.split(".");
    assert.deepEqual(JSON.parse(Buffer.from(header, "base64url").toString()), {
      alg: "HS256",
      typ: "JWT",
    });
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString());
    assert.equal(claims.sub, "42");
    assert.equal(claims.role, "organization");
    assert.equal(claims.sid, SID);
    assert.equal(claims.typ, "access");
    assert.equal(claims.iat, NOW.getTime() / 1000);
    assert.equal(claims.exp, NOW.getTime() / 1000 + 900);
    assert.match(claims.jti, /^[0-9a-f]{32}$/);
    assert.equal(
      signature,
      createHmac("sha256", SECRET)
        .update(`${header}.${payload}`)
        .digest("base64url"),
    );

    assert.deepEqual(verifyJwt(SECRET, token, "access", NOW), claims);
  });

  it("каждый токен получает уникальный jti", () => {
    const first = signJwt(SECRET, { ...SUBJECT, typ: "access" }, 900, NOW);
    const second = signJwt(SECRET, { ...SUBJECT, typ: "access" }, 900, NOW);
    assert.notEqual(first, second);
  });

  it("отклоняет истёкший токен, в том числе ровно в момент exp", () => {
    const token = signJwt(SECRET, { ...SUBJECT, typ: "access" }, 60, NOW);
    assert.ok(
      verifyJwt(SECRET, token, "access", new Date(NOW.getTime() + 59_000)),
    );
    assert.equal(
      verifyJwt(SECRET, token, "access", new Date(NOW.getTime() + 60_000)),
      null,
    );
  });

  it("отклоняет токен другого типа", () => {
    const refresh = signJwt(SECRET, { ...SUBJECT, typ: "refresh" }, 60, NOW);
    assert.equal(verifyJwt(SECRET, refresh, "access", NOW), null);
    assert.ok(verifyJwt(SECRET, refresh, "refresh", NOW));
  });

  it("отклоняет подменённый payload и подпись чужим секретом", () => {
    const token = signJwt(SECRET, { ...SUBJECT, typ: "access" }, 60, NOW);
    const [header, , signature] = token.split(".");
    const forgedPayload = b64({
      ...SUBJECT,
      role: "admin",
      typ: "access",
      iat: 0,
      exp: 9_999_999_999,
      jti: "x",
    });
    assert.equal(
      verifyJwt(
        SECRET,
        `${header}.${forgedPayload}.${signature}`,
        "access",
        NOW,
      ),
      null,
    );
    assert.equal(verifyJwt("other-secret", token, "access", NOW), null);
    const truncated = token.slice(0, -2);
    assert.equal(verifyJwt(SECRET, truncated, "access", NOW), null);
  });

  it("принимает только alg=HS256: none и другие алгоритмы отклоняются даже с верной подписью", () => {
    const payload = {
      ...SUBJECT,
      typ: "access",
      iat: 1,
      exp: 9_999_999_999,
      jti: "abc",
    };
    assert.equal(
      verifyJwt(
        SECRET,
        signRaw({ alg: "HS512", typ: "JWT" }, payload),
        "access",
        NOW,
      ),
      null,
    );
    assert.equal(
      verifyJwt(
        SECRET,
        signRaw({ alg: "none", typ: "JWT" }, payload),
        "access",
        NOW,
      ),
      null,
    );
    assert.equal(
      verifyJwt(
        SECRET,
        `${b64({ alg: "none" })}.${b64(payload)}.`,
        "access",
        NOW,
      ),
      null,
    );
    assert.ok(
      verifyJwt(
        SECRET,
        signRaw({ alg: "HS256", typ: "JWT" }, payload),
        "access",
        NOW,
      ),
    );
  });

  it("отклоняет токены с неполными или неверными claims", () => {
    const base = {
      ...SUBJECT,
      typ: "access",
      iat: 1,
      exp: 9_999_999_999,
      jti: "abc",
    };
    const header = { alg: "HS256", typ: "JWT" };
    for (const payload of [
      { ...base, sub: 42 },
      { ...base, sub: "0" },
      { ...base, role: "root" },
      { ...base, sid: "not-a-uuid" },
      { ...base, typ: "id" },
      { ...base, exp: "soon" },
      { ...base, jti: "" },
    ]) {
      assert.equal(
        verifyJwt(SECRET, signRaw(header, payload), "access", NOW),
        null,
        JSON.stringify(payload),
      );
    }
  });

  it("отклоняет строки, которые не являются JWT", () => {
    for (const token of ["", "abc", "a.b", "a.b.c.d", "a..c", "!!.@@.##"]) {
      assert.equal(verifyJwt(SECRET, token, "access", NOW), null, token);
    }
  });
});
