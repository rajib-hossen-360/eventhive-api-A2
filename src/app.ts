import cors from 'cors';
import express, { Request, Response } from 'express';
import { errorMiddleware, notFoundHandler } from './middleware/error.middleware';
import authRouter from './modules/auth/auth.route';
import bookingRouter from './modules/booking/booking.route';
import eventRouter from './modules/event/event.route';
import { sendSuccess } from './utils/response';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (_req: Request, res: Response) => {
  return sendSuccess(res, 200, 'EventHive API is running', {
    status: 'ok',
  });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/events', eventRouter);
app.use('/api/v1/bookings', bookingRouter);

app.use(notFoundHandler);
app.use(errorMiddleware);

export default app;
