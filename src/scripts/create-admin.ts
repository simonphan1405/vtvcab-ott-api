import 'reflect-metadata';
import { Prisma, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../modules/auth/auth.dto.js';

async function createAdmin() {
  const input = plainToInstance(RegisterDto, {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    fullName: process.env.ADMIN_FULL_NAME,
  });
  if ((await validate(input)).length > 0) {
    throw new Error(
      'Set valid ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_FULL_NAME values',
    );
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await bcrypt.hash(input.password, 12);
    const { email } = await prisma.user.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        passwordHash,
        role: UserRole.ADMIN,
      },
      select: { email: true },
    });
    console.log(`ADMIN created: ${email}`);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new Error(
        'Email already registered. Supply a new email for the ADMIN account.',
      );
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

await createAdmin().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Unable to create ADMIN',
  );
  process.exitCode = 1;
});
