import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import {
  adminChatThreadPageQuerySchema,
  chatPageQuerySchema,
  idParamsSchema,
  type AdminChatThreadView,
  type ChatMessageView,
  type ChatThreadView,
} from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { zodDto } from '../../common/zod-dto.js';
import { ChatService } from './chat.service.js';

class ChatPageQuery extends zodDto(chatPageQuerySchema) {}
class AdminChatThreadPageQuery extends zodDto(adminChatThreadPageQuerySchema) {}
class ThreadIdParams extends zodDto(idParamsSchema) {}

@Controller('chat/thread')
export class ChatController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  @Get()
  @Policy.authenticated()
  thread(@CurrentActor() actor: Actor): Promise<ChatThreadView> {
    return this.chat.ownThread(actor);
  }

  @Get('messages')
  @Policy.authenticated()
  messages(
    @CurrentActor() actor: Actor,
    @Query() query: ChatPageQuery,
  ): Promise<ChatMessageView[]> {
    return this.chat.ownMessages(actor, query);
  }
}

@Controller('admin/chat/threads')
export class AdminChatController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  @Get()
  @Policy.admin()
  list(
    @CurrentActor() actor: Actor,
    @Query() query: AdminChatThreadPageQuery,
  ): Promise<AdminChatThreadView[]> {
    return this.chat.adminThreads(actor, query);
  }

  @Get(':id/messages')
  @Policy.admin()
  messages(
    @CurrentActor() actor: Actor,
    @Param() params: ThreadIdParams,
    @Query() query: ChatPageQuery,
  ): Promise<ChatMessageView[]> {
    return this.chat.adminMessages(actor, params.id, query);
  }
}
