import { Router } from 'express';
import { createChatController } from '../controllers/chat.controller.js';
import type { ChatService } from '../services/chat.service.js';

export function createChatRouter(service: ChatService): Router {
  const router = Router();
  const controller = createChatController(service);

  router.post('/', controller.chat);

  return router;
}
