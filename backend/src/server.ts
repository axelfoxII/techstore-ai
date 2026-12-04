import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[techstore-ai] API escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
});

function shutdown(signal: string): void {
  console.log(`[techstore-ai] ${signal} recibido, cerrando servidor...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
