import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as authService from './auth.service';
import { LoginInput, SignupInput } from './auth.validation';

export const signup = async (req: Request, res: Response): Promise<Response> => {
  const user = await authService.registerUser(req.body as SignupInput);
  return sendSuccess(res, 201, 'User registered successfully', user);
};

export const login = async (req: Request, res: Response): Promise<Response> => {
  const result = await authService.loginUser(req.body as LoginInput);
  return sendSuccess(res, 200, 'Login successful', result);
};
