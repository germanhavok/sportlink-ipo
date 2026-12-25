import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { UserRole } from "../users/user-role.enum";

export type TokenType = "access" | "refresh";

export interface JwtClaims {
  sub: string;
  role: UserRole;
  sid: string;
  typ: TokenType;
  iat: number;
  exp: number;
  jti: string;
}

export type JwtSubjectClaims = Pick<JwtClaims, "sub" | "role" | "sid" | "typ">;

const HEADER = { alg: "HS256", typ: "JWT" } as const;
const BASE64URL_SEGMENT = /^[A-Za-z0-9_-]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES: ReadonlySet<string> = new Set(Object.values(UserRole));

function encodeSegment(value: object): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeSegment(segment: string): unknown {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
  } catch {
    return undefined;
  }
}

function sign(secret: string, signingInput: string): Buffer {
  return createHmac("sha256", secret).update(signingInput).digest();
}

/**
 * Подписывает стандартный JWT HS256 (`header.payload.signature` в base64url).
 * Добавляет `iat`, `exp = iat + ttlSeconds` и случайный `jti`.
 *
 * @param claims субъект, роль, сессия и тип токена
 * @param ttlSeconds срок жизни токена в секундах
 * @param now момент выпуска; по умолчанию текущее время
 */
export function signJwt(
  secret: string,
  claims: JwtSubjectClaims,
  ttlSeconds: number,
  now = new Date(),
): string {
  const iat = Math.floor(now.getTime() / 1000);
  const payload: JwtClaims = {
    sub: claims.sub,
    role: claims.role,
    sid: claims.sid,
    typ: claims.typ,
    iat,
    exp: iat + ttlSeconds,
    jti: randomBytes(16).toString("hex"),
  };
  const signingInput = `${encodeSegment(HEADER)}.${encodeSegment(payload)}`;
  return `${signingInput}.${sign(secret, signingInput).toString("base64url")}`;
}

/**
 * Проверяет JWT и возвращает его claims. Принимает только заголовок с
 * `alg: HS256`, сравнивает подпись за постоянное время, требует
 * ожидаемый `typ`, полный набор claims и неистёкший `exp`.
 *
 * @param expectedType тип токена, допустимый в этом месте (`access` или `refresh`)
 * @param now момент проверки; по умолчанию текущее время
 * @returns claims или `null`, если токен недействителен по любой причине
 */
export function verifyJwt(
  secret: string,
  token: string,
  expectedType: TokenType,
  now = new Date(),
): JwtClaims | null {
  const segments = token.split(".");
  if (
    segments.length !== 3 ||
    !segments.every((segment) => BASE64URL_SEGMENT.test(segment))
  ) {
    return null;
  }
  const [encodedHeader, encodedPayload, encodedSignature] = segments;
  const header = decodeSegment(encodedHeader);
  if (!isHs256Header(header)) {
    return null;
  }
  const expected = Buffer.from(
    sign(secret, `${encodedHeader}.${encodedPayload}`).toString("base64url"),
    "ascii",
  );
  const actual = Buffer.from(encodedSignature, "ascii");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }
  const payload = decodeSegment(encodedPayload);
  if (!isJwtClaims(payload) || payload.typ !== expectedType) {
    return null;
  }
  if (payload.exp <= Math.floor(now.getTime() / 1000)) {
    return null;
  }
  return payload;
}

function isHs256Header(value: unknown): boolean {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const header = value as Record<string, unknown>;
  return (
    header.alg === HEADER.alg &&
    (header.typ === undefined || header.typ === HEADER.typ)
  );
}

function isJwtClaims(value: unknown): value is JwtClaims {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const claims = value as Record<string, unknown>;
  return (
    typeof claims.sub === "string" &&
    /^[1-9]\d*$/.test(claims.sub) &&
    typeof claims.role === "string" &&
    ROLES.has(claims.role) &&
    typeof claims.sid === "string" &&
    UUID.test(claims.sid) &&
    (claims.typ === "access" || claims.typ === "refresh") &&
    Number.isSafeInteger(claims.iat) &&
    Number.isSafeInteger(claims.exp) &&
    typeof claims.jti === "string" &&
    claims.jti.length > 0
  );
}
