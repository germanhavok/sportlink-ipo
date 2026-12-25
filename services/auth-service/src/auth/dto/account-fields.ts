import { StringField } from "../../common/dto-fields";

export const LOGIN_PATTERN = /^[a-zA-Z0-9._-]+$/;

export function LoginField(
  options: { optional?: boolean } = {},
): PropertyDecorator {
  return StringField({
    ...options,
    minLength: 3,
    maxLength: 64,
    trim: true,
    pattern: {
      regex: LOGIN_PATTERN,
      message: "допустимы латинские буквы, цифры, точка, дефис и подчёркивание",
    },
    example: "ivan.petrov",
  });
}

export function PasswordField(): PropertyDecorator {
  return StringField({ minLength: 8, maxLength: 128, example: "s3cret-pass" });
}

export function PersonNameField(
  description?: string,
  options: { optional?: boolean } = {},
): PropertyDecorator {
  return StringField({
    ...options,
    minLength: 1,
    maxLength: 100,
    trim: true,
    example: "Иван Петров",
    description,
  });
}
