import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '../errors.js';
import type { SessionRepository } from '../repositories/session.repository.js';
import type { UserRepository } from '../repositories/user.repository.js';
import {
  displayNameSchema,
  emailSchema,
  passwordSchema,
  SYSTEM_USER_ID,
  type User
} from '../schemas/user.js';
import { hashPassword, verifyPassword } from './password.js';
import { newUserId } from './ids.js';

export interface LoginContext {
  ip?: string;
  userAgent?: string;
}

export interface LoginResult {
  user: User;
  sessionId: string;
  expiresAt: number;
}

export interface BootstrapResult {
  created: boolean;
}

export interface AuthServiceOptions {
  userRepository: UserRepository;
  sessionRepository: SessionRepository;
  ttlMinutes: number;
  throttle?: LoginThrottle;
  now?: () => Date;
}

interface ThrottleEntry {
  count: number;
  resetAt: number;
}

/**
 * Throttle local de intentos de autenticación. Vive en memoria del proceso y
 * no es distribuido; se documenta así para el entorno local de F2.2.
 */
export class LoginThrottle {
  private readonly attempts = new Map<string, ThrottleEntry>();

  constructor(
    private readonly maxAttempts = 5,
    private readonly windowMs = 15 * 60 * 1000
  ) {}

  assertAllowed(key: string): void {
    const entry = this.attempts.get(key);
    const now = Date.now();

    if (!entry) {
      return;
    }

    if (entry.resetAt <= now) {
      this.attempts.delete(key);
      return;
    }

    if (entry.count >= this.maxAttempts) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        'Demasiados intentos de autenticación. Inténtelo de nuevo más tarde.'
      );
    }
  }

  recordFailure(key: string): void {
    const now = Date.now();
    const entry = this.attempts.get(key);

    if (!entry || entry.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + this.windowMs });
      return;
    }

    entry.count += 1;
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  clear(): void {
    this.attempts.clear();
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export class AuthService {
  private readonly userRepository: UserRepository;
  private readonly sessionRepository: SessionRepository;
  private readonly ttlMinutes: number;
  private readonly throttle: LoginThrottle;
  private readonly now: () => Date;
  private dummyHash?: Promise<string>;

  constructor(options: AuthServiceOptions) {
    this.userRepository = options.userRepository;
    this.sessionRepository = options.sessionRepository;
    this.ttlMinutes = options.ttlMinutes;
    this.throttle = options.throttle ?? new LoginThrottle();
    this.now = options.now ?? (() => new Date());
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword('techstore-dummy-password-not-real');
    return this.dummyHash;
  }

  private epochSeconds(date: Date): number {
    return Math.floor(date.getTime() / 1000);
  }

  private throttleKey(email: string, context: LoginContext): string {
    return `${email}|${context.ip ?? 'unknown'}`;
  }

  async login(
    email: string,
    password: string,
    context: LoginContext = {}
  ): Promise<LoginResult> {
    const normalized = email.trim().toLowerCase();
    const key = this.throttleKey(normalized, context);
    this.throttle.assertAllowed(key);

    const user = await this.userRepository.getByEmail(normalized, {
      consistentRead: true
    });

    if (!user) {
      // Verificación contra un hash ficticio para no distinguir por tiempo
      // entre email inexistente y contraseña incorrecta.
      await verifyPassword(await this.getDummyHash(), password);
      this.throttle.recordFailure(key);
      throw new AppError(401, 'UNAUTHENTICATED', 'Credenciales inválidas.');
    }

    const valid = await verifyPassword(user.passwordHash, password);

    if (!valid || user.status !== 'ACTIVE') {
      this.throttle.recordFailure(key);
      throw new AppError(401, 'UNAUTHENTICATED', 'Credenciales inválidas.');
    }

    this.throttle.reset(key);

    const now = this.now();
    const sessionId = randomBytes(32).toString('base64url');
    const expiresAt = this.epochSeconds(now) + this.ttlMinutes * 60;
    const userAgent = context.userAgent;
    const ip = context.ip;

    await this.sessionRepository.create({
      sessionId,
      userId: user.userId,
      email: user.email,
      createdAt: now.toISOString(),
      expiresAt,
      entity: 'session',
      ...(userAgent ? { userAgentHash: sha256(userAgent) } : {}),
      ...(ip ? { ipHash: sha256(ip) } : {})
    });

    try {
      await this.userRepository.touchLastLogin(user.email, now.toISOString());
    } catch {
      // El inicio de sesión ya está concedido; el fallo de metadatos no debe
      // tumbar la autenticación.
    }

    return {
      user: { ...user, lastLoginAt: now.toISOString() },
      sessionId,
      expiresAt
    };
  }

  async logout(sessionId?: string): Promise<void> {
    if (!sessionId) {
      return;
    }

    await this.sessionRepository.revoke(sessionId, this.now().toISOString());
  }

  async authenticate(sessionId?: string): Promise<User> {
    if (!sessionId) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Sesión requerida.');
    }

    const session = await this.sessionRepository.getById(sessionId);
    const now = this.epochSeconds(this.now());

    if (
      !session ||
      session.revokedAt !== undefined ||
      session.expiresAt <= now
    ) {
      throw new AppError(
        401,
        'UNAUTHENTICATED',
        'Sesión inválida o expirada.'
      );
    }

    const user = await this.userRepository.getByUserId(session.userId);

    if (!user) {
      throw new AppError(
        401,
        'UNAUTHENTICATED',
        'Sesión inválida o expirada.'
      );
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(403, 'FORBIDDEN', 'La cuenta está deshabilitada.');
    }

    return user;
  }

  /**
   * Bootstrap idempotente y protegido contra concurrencia. La transacción del
   * repositorio garantiza que solo una ejecución cree al primer ADMIN.
   */
  async bootstrap(
    email: string,
    password: string,
    displayName: string
  ): Promise<BootstrapResult> {
    const normalizedEmail = emailSchema.parse(email);
    const validPassword = passwordSchema.parse(password);
    const validName = displayNameSchema.parse(displayName);

    const activeAdmins = await this.userRepository.getActiveAdminCount();

    if (activeAdmins > 0) {
      return { created: false };
    }

    const now = this.now().toISOString();
    const user: User = {
      email: normalizedEmail,
      userId: newUserId(),
      displayName: validName,
      passwordHash: await hashPassword(validPassword),
      role: 'ADMIN',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
      createdBy: SYSTEM_USER_ID,
      updatedBy: SYSTEM_USER_ID,
      version: 0,
      entity: 'user'
    };

    const created = await this.userRepository.bootstrapAdmin(user);
    return { created };
  }
}
