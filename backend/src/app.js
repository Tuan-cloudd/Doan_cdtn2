import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.routes.js';
import documentRoutes from './routes/document.routes.js';
import categoryRoutes from './routes/category.routes.js';
import userRoutes from './routes/user.routes.js';
import adminRoutes from './routes/admin.routes.js';
import featureRoutes from './routes/feature.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';
import { connectDatabase } from './config/database.js';
import { asyncHandler } from './utils/asyncHandler.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const corsOrigins = new Set([
  process.env.CLIENT_URL || 'http://localhost:5173',
  ...(process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean)
]);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || corsOrigins.has(origin))
}));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));
app.use('/api', asyncHandler(async (_req, _res, next) => {
  await connectDatabase();
  next();
}));
app.get('/', (_req, res) => res.json({ status: 'ok', message: 'StudyShare API is running' }));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/features', featureRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
