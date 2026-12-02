import { z } from 'zod';

export const signUpSchema = z.object({
  name: z.string().min(3, { message: 'Name must have 3 or more characters' }),
  email: z
    .string()
    .email({ message: 'Invalid Email format' })
    .refine(
      (email) => {
        const parts = email.split('@');
        if (parts.length !== 2) return false;
        const domain = parts[1];
        if (!domain) return false;
        const validDomains = [
          'gmail.com',
          'outlook.com',
          'hotmail.com',
          'yahoo.com',
        ];
        return validDomains.some((validDomain) => domain.endsWith(validDomain));
      },
      { message: 'Invalid Email Format' },
    ),
  password: z
    .string()
    .min(8, { message: 'Password must have 8 or more characters' })
    .refine((val) => !/\s/.test(val), {
      message: 'Password must not contain spaces',
    }),
  confirmPassword: z
    .string()
    .min(8, { message: 'Password must have 8 or more characters' }),
});

export const signInSchema = z.object({
  name: z.string().optional(),
  email: z
    .string()
    .email({ message: 'Invalid Email format' })
    .refine(
      (email) => {
        const parts = email.split('@');
        if (parts.length !== 2) return false;
        const domain = parts[1];
        if (!domain) return false;
        const validDomains = [
          'gmail.com',
          'outlook.com',
          'hotmail.com',
          'yahoo.com',
        ];
        return validDomains.some((validDomain) => domain.endsWith(validDomain));
      },
      { message: 'Invalid Email Format' },
    ),
  password: z
    .string()
    .min(8, { message: 'Password must have 8 or more characters' })
    .refine((val) => !/\s/.test(val), {
      message: 'Password must not contain spaces',
    }),
});

export type SignUpValues = z.infer<typeof signUpSchema>;
export type SignInValues = z.infer<typeof signInSchema>;
