import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from './auth';

const validSignUp = {
  name: 'Ishan',
  email: 'ishan@gmail.com',
  password: 'password123',
  confirmPassword: 'password123',
};

describe('signUpSchema', () => {
  it('accepts a valid sign-up payload', () => {
    expect(signUpSchema.safeParse(validSignUp).success).toBe(true);
  });

  it.each(['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com'])(
    'accepts %s addresses',
    (domain) => {
      expect(
        signUpSchema.safeParse({ ...validSignUp, email: `user@${domain}` })
          .success,
      ).toBe(true);
    },
  );

  it('accepts subdomains of an allowed domain', () => {
    expect(
      signUpSchema.safeParse({ ...validSignUp, email: 'user@sub.gmail.com' })
        .success,
    ).toBe(true);
  });

  it('rejects other email domains', () => {
    expect(
      signUpSchema.safeParse({ ...validSignUp, email: 'user@example.com' })
        .success,
    ).toBe(false);
  });

  it('rejects a name shorter than 3 characters', () => {
    expect(signUpSchema.safeParse({ ...validSignUp, name: 'ab' }).success).toBe(
      false,
    );
  });

  it('rejects a password shorter than 8 characters', () => {
    expect(
      signUpSchema.safeParse({ ...validSignUp, password: 'short' }).success,
    ).toBe(false);
  });

  it('rejects a password containing whitespace', () => {
    expect(
      signUpSchema.safeParse({ ...validSignUp, password: 'pass word' }).success,
    ).toBe(false);
  });

  it('does not compare the confirmation field', () => {
    // Equality is checked in AuthForm's onSubmit, not in the schema
    expect(
      signUpSchema.safeParse({ ...validSignUp, confirmPassword: 'different1' })
        .success,
    ).toBe(true);
  });
});

describe('signInSchema', () => {
  it('accepts credentials without a name', () => {
    expect(
      signInSchema.safeParse({
        email: 'user@gmail.com',
        password: 'password123',
      }).success,
    ).toBe(true);
  });

  it('rejects invalid emails', () => {
    expect(
      signInSchema.safeParse({
        email: 'user@example.com',
        password: 'password123',
      }).success,
    ).toBe(false);
  });

  it('rejects short passwords', () => {
    expect(
      signInSchema.safeParse({
        email: 'user@gmail.com',
        password: 'short',
      }).success,
    ).toBe(false);
  });
});
