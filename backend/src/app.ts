import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import type { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { LlmClient } from './ai/deepseek.js';
import { DeepSeekClient } from './ai/deepseek.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import type { SessionCookieOptions } from './middleware/auth.js';
import { createDynamoDbClient } from './repositories/dynamodb.js';
import {
  DynamoCatalogCategoryRepository,
  type CatalogCategoryRepository
} from './repositories/catalog-category.repository.js';
import {
  DynamoProductRepository,
  type ProductRepository
} from './repositories/product.repository.js';
import { CatalogCategoryService } from './services/catalog-category.service.js';
import {
  DynamoSessionRepository,
  type SessionRepository
} from './repositories/session.repository.js';
import {
  DynamoUserRepository,
  type UserRepository
} from './repositories/user.repository.js';
import { createApiRouter } from './routes/index.js';
import { AdminProductService } from './services/admin-product.service.js';
import { AuthService, LoginThrottle } from './services/auth.service.js';
import { ChatService } from './services/chat.service.js';
import {
  createDynamoHealthCheck,
  type HealthCheck
} from './services/health.service.js';
import { createDefaultMediaStorage } from './services/image-storage.factory.js';
import type { MediaStorage } from './services/media-storage.js';
import { ProductImageService } from './services/product-image.service.js';
import { ProductLifecycleService } from './services/product-lifecycle.service.js';
import { ProductService } from './services/product.service.js';
import { UserService } from './services/user.service.js';

export interface AppDependencies {
  productRepository?: ProductRepository;
  catalogCategoryRepository?: CatalogCategoryRepository;
  userRepository?: UserRepository;
  sessionRepository?: SessionRepository;
  llmClient?: LlmClient;
  healthCheck?: HealthCheck;
  cookieOptions?: SessionCookieOptions;
  allowedOrigin?: string;
  mediaStorage?: MediaStorage;
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();

  let client: DynamoDBClient | null = null;
  const getClient = (): DynamoDBClient => {
    client ??= createDynamoDbClient();
    return client;
  };

  const repository =
    dependencies.productRepository ?? new DynamoProductRepository(getClient());
  const catalogCategoryRepository =
    dependencies.catalogCategoryRepository ??
    new DynamoCatalogCategoryRepository(getClient());
  const catalogCategoryService = new CatalogCategoryService(
    catalogCategoryRepository,
    repository
  );
  const userRepository =
    dependencies.userRepository ?? new DynamoUserRepository(getClient());
  const sessionRepository =
    dependencies.sessionRepository ?? new DynamoSessionRepository(getClient());
  const llmClient = dependencies.llmClient ?? new DeepSeekClient();
  const healthCheck =
    dependencies.healthCheck ?? createDynamoHealthCheck(getClient());

  const mediaStorage =
    dependencies.mediaStorage ?? createDefaultMediaStorage();

  const productService = new ProductService(repository);
  const adminProductService = new AdminProductService(repository);
  const productImageService = new ProductImageService(
    repository,
    mediaStorage
  );
  const productLifecycleService = new ProductLifecycleService(
    repository,
    mediaStorage,
    () => new Date(),
    catalogCategoryService
  );
  const chatService = new ChatService({
    repository,
    llm: llmClient,
    socialResponsesEnabled: env.CHAT_SOCIAL_ENABLED,
    generalQuestionsEnabled: env.CHAT_GENERAL_QUESTIONS_ENABLED
  });
  const authService = new AuthService({
    userRepository,
    sessionRepository,
    ttlMinutes: env.SESSION_TTL_MINUTES,
    throttle: new LoginThrottle(
      env.AUTH_MAX_ATTEMPTS,
      env.AUTH_WINDOW_MINUTES * 60 * 1000
    )
  });
  const userService = new UserService(userRepository, sessionRepository);

  const cookieOptions: SessionCookieOptions = dependencies.cookieOptions ?? {
    secure: env.COOKIE_SECURE,
    ttlMs: env.SESSION_TTL_MINUTES * 60 * 1000
  };

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY ? 1 : false);
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  if (mediaStorage.root !== undefined) {
    app.use(
      '/media',
      express.static(mediaStorage.root, {
        dotfiles: 'deny',
        index: false,
        redirect: false,
        setHeaders: (res) => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
        }
      })
    );
  }

  // Las respuestas de autenticación y administración no deben almacenarse en
  // cachés intermedias ni en el navegador.
  app.use(['/api/auth', '/api/admin'], (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('Pragma', 'no-cache');
    next();
  });

  app.use(
    '/api',
    createApiRouter({
      productService,
      adminProductService,
      catalogCategoryService,
      productLifecycleService,
      productImageService,
      chatService,
      healthCheck,
      authService,
      userService,
      cookieOptions,
      allowedOrigin: dependencies.allowedOrigin ?? env.CORS_ORIGIN
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
