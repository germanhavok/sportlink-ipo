import { applyDecorators } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptions } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";

export const INT4_MAX = 2_147_483_647;

interface PresenceOptions {
  optional?: boolean;
  nullable?: boolean;
}

export interface StringFieldOptions extends PresenceOptions {
  minLength?: number;
  maxLength: number;
  pattern?: { regex: RegExp; message: string };
  format?: "email" | "uri";
  trim?: boolean;
  example?: string;
  description?: string;
}

export interface IntFieldOptions extends PresenceOptions {
  minimum?: number;
  maximum?: number;
  default?: number;
  fromQuery?: boolean;
}

export interface NumberFieldOptions extends PresenceOptions {
  minimum: number;
  maximum: number;
}

export interface IntArrayFieldOptions extends PresenceOptions {
  minimum: number;
  maxItems: number;
  uniqueItems?: boolean;
}

export interface StringArrayFieldOptions extends PresenceOptions {
  minLength: number;
  maxLength: number;
  maxItems: number;
  trim?: boolean;
  uniqueItems?: boolean;
}

export interface NestedArrayFieldOptions extends PresenceOptions {
  maxItems: number;
}

export interface EnumFieldOptions extends PresenceOptions {
  enum: Record<string, string>;
  enumName: string;
}

const EACH_PREFIX = "каждый элемент: ";

function pluralize(count: number, one: string, many: string): string {
  return count % 10 === 1 && count % 100 !== 11 ? one : many;
}

const messages = {
  required: "обязательное поле",
  string: "ожидается строка",
  minLength: (count: number) =>
    `длина должна быть не меньше ${count} ${pluralize(count, "символа", "символов")}`,
  maxLength: (count: number) =>
    `длина должна быть не больше ${count} ${pluralize(count, "символа", "символов")}`,
  email: "некорректный адрес электронной почты",
  url: "некорректная ссылка (нужен адрес с протоколом http или https)",
  int: "ожидается целое число",
  min: (value: number) => `значение должно быть не меньше ${value}`,
  max: (value: number) => `значение должно быть не больше ${value}`,
  array: "ожидается массив",
  arrayMaxSize: (count: number) =>
    `должно быть не больше ${count} ${pluralize(count, "элемента", "элементов")}`,
  arrayUnique: "значения не должны повторяться",
  object: "ожидается объект",
  boolean: "ожидается true или false",
  enum: (values: readonly string[]) =>
    `допустимые значения: ${values.join(", ")}`,
};

function each(message: string): string {
  return `${EACH_PREFIX}${message}`;
}

function trimString(value: unknown): unknown {
  return typeof value === "string" ? value.trim() : value;
}

function compact(options: ApiPropertyOptions): ApiPropertyOptions {
  return Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined),
  ) as ApiPropertyOptions;
}

function presence({
  optional,
  nullable,
}: PresenceOptions): PropertyDecorator[] {
  if (!optional) {
    return [IsDefined({ message: messages.required })];
  }
  if (nullable) {
    return [IsOptional()];
  }
  return [ValidateIf((_object: object, value: unknown) => value !== undefined)];
}

/**
 * Описывает строковое поле DTO одним декоратором: схему OpenAPI и правила
 * `class-validator` с русскими сообщениями. Ограничения длины и шаблон
 * попадают в документ и проверку из одного источника. Необязательное поле
 * пропускает `undefined`, а `null` — только при `nullable`.
 */
export function StringField(options: StringFieldOptions): PropertyDecorator {
  const decorators: PropertyDecorator[] = [
    ApiProperty(
      compact({
        type: "string",
        required: !options.optional,
        nullable: options.nullable || undefined,
        minLength: options.minLength,
        maxLength: options.maxLength,
        pattern: options.pattern?.regex.source,
        format: options.format,
        example: options.example,
        description: options.description,
      }),
    ),
    ...presence(options),
    IsString({ message: messages.string }),
  ];
  if (options.trim) {
    decorators.push(Transform(({ value }) => trimString(value)));
  }
  if (options.minLength !== undefined) {
    decorators.push(
      MinLength(options.minLength, {
        message: messages.minLength(options.minLength),
      }),
    );
  }
  decorators.push(
    MaxLength(options.maxLength, {
      message: messages.maxLength(options.maxLength),
    }),
  );
  if (options.pattern) {
    decorators.push(
      Matches(options.pattern.regex, { message: options.pattern.message }),
    );
  }
  if (options.format === "email") {
    decorators.push(IsEmail({}, { message: messages.email }));
  }
  if (options.format === "uri") {
    decorators.push(
      IsUrl(
        { protocols: ["http", "https"], require_protocol: true },
        { message: messages.url },
      ),
    );
  }
  return applyDecorators(...decorators);
}

/**
 * Описывает целочисленное поле DTO. Для параметров query (`fromQuery`)
 * строка приводится к числу до проверки. Верхняя граница проверки без
 * `maximum` — `INT4_MAX`, чтобы значение не выходило за тип колонки; в схему
 * OpenAPI она не попадает.
 */
export function IntField(options: IntFieldOptions = {}): PropertyDecorator {
  const decorators: PropertyDecorator[] = [
    ApiProperty(
      compact({
        type: "integer",
        required: !options.optional,
        nullable: options.nullable || undefined,
        minimum: options.minimum,
        maximum: options.maximum,
        default: options.default,
      }),
    ),
    ...presence(options),
  ];
  if (options.fromQuery) {
    decorators.push(Type(() => Number));
  }
  decorators.push(IsInt({ message: messages.int }));
  if (options.minimum !== undefined) {
    decorators.push(
      Min(options.minimum, { message: messages.min(options.minimum) }),
    );
  }
  const maximum = options.maximum ?? INT4_MAX;
  decorators.push(Max(maximum, { message: messages.max(maximum) }));
  return applyDecorators(...decorators);
}

/** Проверяет числовую координату без приведения строк к числу и описывает её диапазон в OpenAPI. */
export function NumberField(options: NumberFieldOptions): PropertyDecorator {
  return applyDecorators(
    ApiProperty({
      type: "number",
      required: !options.optional,
      nullable: options.nullable || undefined,
      minimum: options.minimum,
      maximum: options.maximum,
    }),
    ...presence(options),
    IsNumber(
      { allowNaN: false, allowInfinity: false },
      { message: "ожидается число" },
    ),
    Min(options.minimum, { message: messages.min(options.minimum) }),
    Max(options.maximum, { message: messages.max(options.maximum) }),
  );
}

/**
 * Описывает массив целых чисел: ограничения элементов, размер и уникальность.
 */
export function IntArrayField(
  options: IntArrayFieldOptions,
): PropertyDecorator {
  const decorators: PropertyDecorator[] = [
    ApiProperty(
      compact({
        type: "integer",
        isArray: true,
        required: !options.optional,
        nullable: options.nullable || undefined,
        minimum: options.minimum,
        maxItems: options.maxItems,
        uniqueItems: options.uniqueItems || undefined,
      }),
    ),
    ...presence(options),
    IsArray({ message: messages.array }),
    ArrayMaxSize(options.maxItems, {
      message: messages.arrayMaxSize(options.maxItems),
    }),
  ];
  if (options.uniqueItems) {
    decorators.push(ArrayUnique({ message: messages.arrayUnique }));
  }
  decorators.push(
    IsInt({ each: true, message: each(messages.int) }),
    Min(options.minimum, {
      each: true,
      message: each(messages.min(options.minimum)),
    }),
    Max(INT4_MAX, { each: true, message: each(messages.max(INT4_MAX)) }),
  );
  return applyDecorators(...decorators);
}

/**
 * Описывает массив строк с ограничением длины каждого элемента. При `trim`
 * элементы обрезаются до проверки длины.
 */
export function StringArrayField(
  options: StringArrayFieldOptions,
): PropertyDecorator {
  const decorators: PropertyDecorator[] = [
    ApiProperty(
      compact({
        type: "string",
        isArray: true,
        required: !options.optional,
        nullable: options.nullable || undefined,
        minLength: options.minLength,
        maxLength: options.maxLength,
        maxItems: options.maxItems,
        uniqueItems: options.uniqueItems || undefined,
      }),
    ),
    ...presence(options),
    IsArray({ message: messages.array }),
    ArrayMaxSize(options.maxItems, {
      message: messages.arrayMaxSize(options.maxItems),
    }),
    ...(options.uniqueItems
      ? [ArrayUnique({ message: messages.arrayUnique })]
      : []),
    IsString({ each: true, message: each(messages.string) }),
    MinLength(options.minLength, {
      each: true,
      message: each(messages.minLength(options.minLength)),
    }),
    MaxLength(options.maxLength, {
      each: true,
      message: each(messages.maxLength(options.maxLength)),
    }),
  ];
  if (options.trim) {
    decorators.push(
      Transform(({ value }) =>
        Array.isArray(value) ? value.map(trimString) : value,
      ),
    );
  }
  return applyDecorators(...decorators);
}

/**
 * Описывает поле-перечисление. `enumName` выносит перечисление в отдельную
 * схему OpenAPI, на которую ссылаются все использующие его DTO.
 */
export function EnumField(options: EnumFieldOptions): PropertyDecorator {
  const values = Object.values(options.enum);
  return applyDecorators(
    ApiProperty(
      compact({
        enum: options.enum,
        enumName: options.enumName,
        required: !options.optional,
        nullable: options.nullable || undefined,
      }),
    ),
    ...presence(options),
    IsEnum(options.enum, { message: messages.enum(values) }),
  );
}

/**
 * Описывает вложенный объект, который проверяется по правилам
 * своего DTO-класса. Swagger распознаёт ленивый тип только по функции с
 * именем `type`, поэтому резолвер оборачивается в свойство объекта.
 * По умолчанию объект обязателен; optional разрешает только отсутствие поля.
 */
export function NestedField(
  resolveType: () => new () => object,
  options: PresenceOptions = {},
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ type: () => resolveType(), required: !options.optional }),
    ...presence(options),
    IsObject({ message: messages.object }),
    ValidateNested(),
    Type(resolveType),
  );
}

/** Проверяет массив значений перечисления и публикует его именованную схему. */
export function EnumArrayField(
  options: EnumFieldOptions & { maxItems: number },
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({
      enum: options.enum,
      enumName: options.enumName,
      isArray: true,
      required: !options.optional,
      maxItems: options.maxItems,
      uniqueItems: true,
    }),
    ...presence(options),
    IsArray({ message: messages.array }),
    ArrayMaxSize(options.maxItems, {
      message: messages.arrayMaxSize(options.maxItems),
    }),
    ArrayUnique({ message: messages.arrayUnique }),
    IsEnum(options.enum, {
      each: true,
      message: each(messages.enum(Object.values(options.enum))),
    }),
  );
}

export function PageQueryField(): PropertyDecorator {
  return IntField({ optional: true, fromQuery: true, minimum: 1, default: 1 });
}

export function LimitQueryField(): PropertyDecorator {
  return IntField({
    optional: true,
    fromQuery: true,
    minimum: 1,
    maximum: 100,
    default: 20,
  });
}

/**
 * Описывает логическое поле DTO: принимает только JSON `true`/`false`.
 */
export function BooleanField(options: PresenceOptions = {}): PropertyDecorator {
  return applyDecorators(
    ApiProperty(
      compact({
        type: "boolean",
        required: !options.optional,
        nullable: options.nullable || undefined,
      }),
    ),
    ...presence(options),
    IsBoolean({ message: messages.boolean }),
  );
}

/**
 * Описывает массив вложенных объектов, каждый из которых проверяется по
 * правилам своего DTO-класса. Резолвер типа ленивый, как у `NestedField`.
 */
export function NestedArrayField(
  resolveType: () => new () => object,
  options: NestedArrayFieldOptions,
): PropertyDecorator {
  return applyDecorators(
    ApiProperty(
      compact({
        type: () => resolveType(),
        isArray: true,
        required: !options.optional,
        nullable: options.nullable || undefined,
        maxItems: options.maxItems,
      }),
    ),
    ...presence(options),
    IsArray({ message: messages.array }),
    ArrayMaxSize(options.maxItems, {
      message: messages.arrayMaxSize(options.maxItems),
    }),
    IsObject({ each: true, message: each(messages.object) }),
    ValidateNested({ each: true }),
    Type(resolveType),
  );
}
