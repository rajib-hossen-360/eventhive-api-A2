import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import {
  createUser,
  findUserByEmail,
  SafeUserRecord,
} from './auth.repository';
import { LoginInput, SignupInput } from './auth.validation';
import { UserRole } from '../../types/express';

const BCRYPT_SALT_ROUNDS = 10;

export interface LoginResponseData {
  token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
}

export const registerUser = async (
  input: SignupInput
): Promise<SafeUserRecord> => {
  const existingUser = await findUserByEmail(input.email);
  if (existingUser) {
    throw new AppError(409, 'Email is already registered');
  }

  const hashedPassword = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  return createUser({
    name: input.name,
    email: input.email,
    password: hashedPassword,
    role: input.role,
  });
};

export const loginUser = async (
  input: LoginInput
): Promise<LoginResponseData> => {
  const user = await findUserByEmail(input.email);
  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.password);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = jwt.sign(
    { id: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};
