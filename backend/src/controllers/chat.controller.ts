import type { Request, Response } from 'express';
import { chatRequestSchema } from '../schemas/chat.js';
import type { ChatService } from '../services/chat.service.js';

export function createChatController(service: ChatService) {
  return {
    chat: async (req: Request, res: Response): Promise<void> => {
      const request = chatRequestSchema.parse(req.body);
      const response = await service.chat(request);
      res.status(200).json(response);
    }
  };
}
