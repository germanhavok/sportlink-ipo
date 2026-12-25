import assert from "node:assert/strict";
import { ArgumentMetadata } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, it } from "node:test";
import {
  LoginDto,
  RegisterOrganizationDto,
  RegisterUserDto,
} from "../auth/dto/auth.dto";
import {
  AdminListOrganizationsQueryDto,
  ListPublicOrganizationsQueryDto,
} from "../organizations/dto/organization-queries.dto";
import { RejectOrganizationDto } from "../organizations/dto/reject-organization.dto";
import { UpdateOrganizationDto } from "../organizations/dto/update-organization.dto";
import { CreateSportDto } from "../sports/dto/create-sport.dto";
import { AdminListUsersQueryDto } from "../users/dto/admin-users.dto";
import { ApiException } from "./api-exception";
import { createValidationPipe, VALIDATION_FAILED_MESSAGE } from "./validation";

const pipe = createValidationPipe();

async function transform<T>(
  type: new () => T,
  value: unknown,
  kind: ArgumentMetadata["type"] = "body",
): Promise<T> {
  return (await pipe.transform(value, { type: kind, metatype: type })) as T;
}

async function detailsOf(
  type: new () => object,
  value: unknown,
  kind: ArgumentMetadata["type"] = "body",
): Promise<string[]> {
  try {
    await transform(type, value, kind);
  } catch (error) {
    assert.ok(error instanceof ApiException);
    assert.equal(error.getStatus(), 400);
    assert.equal(error.message, VALIDATION_FAILED_MESSAGE);
    return error.details ?? [];
  }
  assert.fail("ожидалась ошибка валидации");
}

const validOrganization = {
  login: "chess.club",
  password: "s3cret-pass",
  name: "Пётр",
  organization: {
    name: "Клуб",
    description: "Описание клуба любителей",
    sportIds: [1, 2],
  },
};

describe("валидация DTO", () => {
  it("class-validator validate(): корректная регистрация без ошибок, нарушения — по полям", async () => {
    const valid = plainToInstance(RegisterUserDto, {
      login: "ivan.petrov",
      password: "s3cret-pass",
      name: "Иван",
    });
    assert.deepEqual(await validate(valid), []);

    const invalid = plainToInstance(RegisterUserDto, {
      login: "иван!",
      password: "short",
      name: "",
    });
    const errors = await validate(invalid, { stopAtFirstError: true });
    assert.deepEqual(errors.map((error) => error.property).sort(), [
      "login",
      "name",
      "password",
    ]);
  });

  it("обрезает пробелы в логине и имени, пароль не трогает", async () => {
    const dto = await transform(RegisterUserDto, {
      login: "  Ivan  ",
      password: " s3cret-pass ",
      name: "  Иван  ",
    });
    assert.ok(dto instanceof RegisterUserDto);
    assert.deepEqual(
      { ...dto },
      { login: "Ivan", password: " s3cret-pass ", name: "Иван" },
    );
  });

  it("сообщает русские причины по каждому полю", async () => {
    assert.deepEqual(
      await detailsOf(RegisterUserDto, {
        login: "ab",
        password: "1234567",
        name: "   ",
      }),
      [
        "login: длина должна быть не меньше 3 символов",
        "password: длина должна быть не меньше 8 символов",
        "name: длина должна быть не меньше 1 символа",
      ],
    );
    assert.deepEqual(
      await detailsOf(RegisterUserDto, {
        login: "ivan petrov",
        password: "s3cret-pass",
        name: "И",
      }),
      ["login: допустимы латинские буквы, цифры, точка, дефис и подчёркивание"],
    );
    assert.deepEqual(await detailsOf(RegisterUserDto, {}), [
      "login: обязательное поле",
      "password: обязательное поле",
      "name: обязательное поле",
    ]);
    assert.deepEqual(
      await detailsOf(LoginDto, { login: 5, password: "x".repeat(129) }),
      [
        "login: ожидается строка",
        "password: длина должна быть не больше 128 символов",
      ],
    );
  });

  it("запрещает неописанные поля", async () => {
    assert.deepEqual(
      await detailsOf(RegisterUserDto, {
        login: "ivan",
        password: "s3cret-pass",
        name: "Иван",
        role: "admin",
      }),
      ["role: неизвестное поле"],
    );
  });

  it("проверяет вложенный профиль организации с путями полей", async () => {
    const dto = await transform(RegisterOrganizationDto, validOrganization);
    assert.equal(
      dto.organization.constructor.name,
      "OrganizationProfileInputDto",
    );

    assert.deepEqual(
      await detailsOf(RegisterOrganizationDto, {
        ...validOrganization,
        organization: {
          name: "К",
          description: "коротко",
          sportIds: [1, 1, 0],
          newSportNames: ["x", 5],
          contactEmail: "not-email",
          website: "ftp://club",
          extra: true,
        },
      }),
      [
        "organization.extra: неизвестное поле",
        "organization.name: длина должна быть не меньше 2 символов",
        "organization.description: длина должна быть не меньше 10 символов",
        "organization.sportIds: значения не должны повторяться",
        "organization.newSportNames: каждый элемент: ожидается строка",
        "organization.contactEmail: некорректный адрес электронной почты",
        "organization.website: некорректная ссылка (нужен адрес с протоколом http или https)",
      ],
    );
    assert.deepEqual(
      await detailsOf(RegisterOrganizationDto, {
        ...validOrganization,
        organization: "x",
      }),
      ["organization: ожидается объект"],
    );
    assert.deepEqual(
      await detailsOf(RegisterOrganizationDto, {
        ...validOrganization,
        organization: {
          ...validOrganization.organization,
          sportIds: Array.from({ length: 21 }, (_, i) => i + 1),
        },
      }),
      ["organization.sportIds: должно быть не больше 20 элементов"],
    );
    assert.deepEqual(
      await detailsOf(RegisterOrganizationDto, {
        ...validOrganization,
        organization: {
          ...validOrganization.organization,
          sportIds: ["1"],
          city: null,
        },
      }),
      [
        "organization.sportIds: каждый элемент: ожидается целое число",
        "organization.city: ожидается строка",
      ],
    );
  });

  it("в правке профиля null допустим только для контактов", async () => {
    const dto = await transform(UpdateOrganizationDto, {
      city: null,
      contactEmail: null,
      website: null,
      contactPhone: null,
    });
    assert.equal(dto.city, null);
    assert.equal(dto.name, undefined);
    assert.deepEqual(
      await transform(UpdateOrganizationDto, {}),
      new UpdateOrganizationDto(),
    );
    assert.deepEqual(
      await detailsOf(UpdateOrganizationDto, { name: null, description: null }),
      ["name: ожидается строка", "description: ожидается строка"],
    );
  });

  it("проверяет причину отказа и название вида спорта после обрезки пробелов", async () => {
    assert.deepEqual(
      await detailsOf(RejectOrganizationDto, { reason: "   abc   " }),
      ["reason: длина должна быть не меньше 5 символов"],
    );
    assert.equal(
      (await transform(CreateSportDto, { name: "  Падел " })).name,
      "Падел",
    );
    assert.deepEqual(
      await detailsOf(CreateSportDto, { name: "x".repeat(61) }),
      ["name: длина должна быть не больше 60 символов"],
    );
  });

  it("приводит параметры query к числам и проверяет границы пагинации и enum", async () => {
    const query = await transform(
      ListPublicOrganizationsQueryDto,
      { page: "2", limit: "50", sportId: "3" },
      "query",
    );
    assert.deepEqual(
      {
        page: query.page,
        limit: query.limit,
        sportId: query.sportId,
        search: query.search,
      },
      { page: 2, limit: 50, sportId: 3, search: undefined },
    );
    assert.deepEqual(
      await detailsOf(
        ListPublicOrganizationsQueryDto,
        { page: "0", limit: "101" },
        "query",
      ),
      [
        "page: значение должно быть не меньше 1",
        "limit: значение должно быть не больше 100",
      ],
    );
    assert.deepEqual(
      await detailsOf(
        ListPublicOrganizationsQueryDto,
        { sportId: "abc" },
        "query",
      ),
      ["sportId: ожидается целое число"],
    );
    assert.deepEqual(
      await detailsOf(
        ListPublicOrganizationsQueryDto,
        { sportId: "99999999999" },
        "query",
      ),
      ["sportId: значение должно быть не больше 2147483647"],
    );
    assert.deepEqual(
      await detailsOf(
        AdminListOrganizationsQueryDto,
        { status: "deleted" },
        "query",
      ),
      ["status: допустимые значения: pending, approved, rejected"],
    );
    assert.deepEqual(
      await detailsOf(
        AdminListUsersQueryDto,
        { role: "root", foo: "1" },
        "query",
      ),
      [
        "foo: неизвестное поле",
        "role: допустимые значения: user, organization, admin",
      ],
    );
  });
});
