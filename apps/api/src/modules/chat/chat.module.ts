import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminChatController, ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ChatController, AdminChatController],
  providers: [ChatService, ChatGateway],
})
export class ChatModule {}
