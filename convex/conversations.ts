import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { action, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { CRISIS_ESCALATION_MESSAGE, detectHighRiskCrisis } from './lib/crisisGuard';
import { AIService, type AIJsonValue } from './services/aiService';

const conversationTypeValidator = v.union(
  v.literal('coach'),
  v.literal('morning_checkin'),
  v.literal('night_reflection'),
  v.literal('weekly_review'),
);

const messageRoleValidator = v.union(
  v.literal('user'),
  v.literal('assistant'),
  v.literal('system'),
);

const conversationValidator = v.object({
  _id: v.id('conversations'),
  _creationTime: v.number(),
  userId: v.id('users'),
  type: v.union(
    v.literal('onboarding'),
    v.literal('morning_checkin'),
    v.literal('night_reflection'),
    v.literal('coach'),
    v.literal('weekly_review'),
  ),
  title: v.string(),
  summary: v.optional(v.string()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

const messageValidator = v.object({
  _id: v.id('messages'),
  _creationTime: v.number(),
  conversationId: v.id('conversations'),
  userId: v.id('users'),
  role: messageRoleValidator,
  content: v.string(),
  createdAt: v.number(),
  tokenEstimate: v.optional(v.number()),
});

const conversationTitles: Record<Exclude<Doc<'conversations'>['type'], 'onboarding'>, string> = {
  coach: 'Hablar con Evo',
  morning_checkin: 'Check-in de mañana',
  night_reflection: 'Reflexión nocturna',
  weekly_review: 'Revisión semanal',
};

type DatabaseContext = Pick<QueryCtx | MutationCtx, 'db'>;

async function requireConversation(
  ctx: DatabaseContext,
  userId: Id<'users'>,
  conversationId: Id<'conversations'>,
) {
  const conversation = await ctx.db.get(conversationId);
  if (!conversation || conversation.userId !== userId) {
    throw new ConvexError({ code: 'CONVERSATION_NOT_FOUND' });
  }
  return conversation;
}

function normalizeContent(content: string) {
  const normalized = content.trim().replace(/\s+/g, ' ');
  if (normalized.length < 1 || normalized.length > 1_000) {
    throw new ConvexError({ code: 'INVALID_MESSAGE_CONTENT' });
  }
  return normalized;
}

function estimateTokens(content: string) {
  return Math.max(1, Math.ceil(content.length / 4));
}

function extractAssistantMessage(data: AIJsonValue) {
  if (data && !Array.isArray(data) && typeof data === 'object') {
    const message = data.message;
    if (typeof message === 'string') return normalizeContent(message);
  }
  throw new ConvexError({ code: 'COACH_RESPONSE_INVALID' });
}

function buildMockCoachResponse(
  content: string,
  context: { petName: string; missionTitles: string[] },
): AIJsonValue {
  const normalized = content.toLocaleLowerCase('es');
  const firstMission = context.missionTitles[0] ?? 'tu paso más corto de hoy';

  if (normalized.includes('pequeñ') || normalized.includes('difícil')) {
    return {
      message: `Hagamos “${firstMission}” más liviana: dedica solo dos minutos a abrir el camino. Si al terminar quieres parar, ese inicio ya cuenta.`,
      tone: 'practical',
      suggestedReplies: ['Sí, solo dos minutos', 'Prefiero moverla', 'Dame otra opción'],
    };
  }
  if (normalized.includes('ánimo') || normalized.includes('animo')) {
    return {
      message: `No necesitas sentirte listo para avanzar. Ya hiciste algo importante al decirlo; elige una acción mínima y ${context.petName} se queda contigo.`,
      tone: 'encouraging',
      suggestedReplies: ['Voy a intentarlo', 'Recuérdame mi misión', 'Necesito una pausa'],
    };
  }
  if (normalized.includes('empez')) {
    return {
      message: `Empecemos por “${firstMission}”. Prepara únicamente lo necesario para el primer minuto y dime cuando esté listo.`,
      tone: 'practical',
      suggestedReplies: ['Ya está listo', 'Hazlo más pequeño', 'Cambiar de misión'],
    };
  }
  return {
    message: `Te escucho. Para avanzar con “${firstMission}”, elijamos juntos una acción concreta que puedas hacer ahora sin exigirte de más.`,
    tone: 'calm',
    suggestedReplies: ['Ayúdame a elegir', 'Hazlo más pequeño', 'Necesito ánimo'],
  };
}

export const createConversation = mutation({
  args: { type: conversationTypeValidator },
  returns: conversationValidator,
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const now = Date.now();
    const conversationId = await ctx.db.insert('conversations', {
      userId,
      type: args.type,
      title: conversationTitles[args.type],
      createdAt: now,
      updatedAt: now,
    });
    const conversation = await ctx.db.get(conversationId);
    if (!conversation) throw new ConvexError({ code: 'CONVERSATION_CREATE_FAILED' });
    return conversation;
  },
});

export const getConversationMessages = query({
  args: { conversationId: v.id('conversations') },
  returns: v.array(messageValidator),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    await requireConversation(ctx, userId, args.conversationId);

    const recent = await ctx.db
      .query('messages')
      .withIndex('by_conversationId_and_createdAt', (builder) =>
        builder.eq('conversationId', args.conversationId),
      )
      .order('desc')
      .take(100);
    return recent.reverse();
  },
});

export const saveMessage = mutation({
  args: { conversationId: v.id('conversations'), content: v.string() },
  returns: messageValidator,
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    await requireConversation(ctx, userId, args.conversationId);

    const content = normalizeContent(args.content);
    const createdAt = Date.now();
    const messageId = await ctx.db.insert('messages', {
      conversationId: args.conversationId,
      userId,
      role: 'user',
      content,
      createdAt,
      tokenEstimate: estimateTokens(content),
    });
    await ctx.db.patch(args.conversationId, { updatedAt: createdAt });
    const message = await ctx.db.get(messageId);
    if (!message) throw new ConvexError({ code: 'MESSAGE_CREATE_FAILED' });
    return message;
  },
});

/** Hard-deletes every conversation and message owned by the current user. */
export const deleteConversationHistory = mutation({
  args: {},
  returns: v.object({ deletedConversations: v.number(), deletedMessages: v.number() }),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });

    const messages = await ctx.db
      .query('messages')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect();
    await Promise.all(messages.map((message) => ctx.db.delete(message._id)));

    const conversations = await ctx.db
      .query('conversations')
      .withIndex('by_userId', (builder) => builder.eq('userId', userId))
      .collect();
    await Promise.all(conversations.map((conversation) => ctx.db.delete(conversation._id)));

    return {
      deletedConversations: conversations.length,
      deletedMessages: messages.length,
    };
  },
});

export const getCoachContext = internalQuery({
  args: { conversationId: v.id('conversations'), userId: v.id('users') },
  returns: v.object({
    userName: v.string(),
    petName: v.string(),
    missionTitles: v.array(v.string()),
    messages: v.array(v.object({ role: messageRoleValidator, content: v.string() })),
  }),
  handler: async (ctx, args) => {
    const conversation = await requireConversation(ctx, args.userId, args.conversationId);
    if (conversation.type !== 'coach') {
      throw new ConvexError({ code: 'CONVERSATION_NOT_COACH' });
    }

    const [user, pet, missions, messages] = await Promise.all([
      ctx.db.get(args.userId),
      ctx.db
        .query('petStates')
        .withIndex('by_userId', (builder) => builder.eq('userId', args.userId))
        .unique(),
      ctx.db
        .query('missions')
        .withIndex('by_userId_and_status_and_date', (builder) =>
          builder.eq('userId', args.userId).eq('status', 'active_today'),
        )
        .collect(),
      ctx.db
        .query('messages')
        .withIndex('by_conversationId_and_createdAt', (builder) =>
          builder.eq('conversationId', args.conversationId),
        )
        .order('desc')
        .take(8),
    ]);
    if (!user || !pet) throw new ConvexError({ code: 'PROFILE_NOT_FOUND' });

    return {
      userName: user.name,
      petName: pet.name,
      missionTitles: missions.slice(0, 3).map((mission) => mission.title),
      messages: messages.reverse().map((message) => ({
        role: message.role,
        content: message.content,
      })),
    };
  },
});

export const saveCoachExchange = internalMutation({
  args: {
    conversationId: v.id('conversations'),
    userId: v.id('users'),
    userContent: v.string(),
    assistantContent: v.string(),
  },
  returns: v.object({ userMessage: messageValidator, assistantMessage: messageValidator }),
  handler: async (ctx, args) => {
    await requireConversation(ctx, args.userId, args.conversationId);
    const userContent = normalizeContent(args.userContent);
    const assistantContent = normalizeContent(args.assistantContent);
    const now = Date.now();
    const userMessageId = await ctx.db.insert('messages', {
      conversationId: args.conversationId,
      userId: args.userId,
      role: 'user',
      content: userContent,
      createdAt: now,
      tokenEstimate: estimateTokens(userContent),
    });
    const assistantMessageId = await ctx.db.insert('messages', {
      conversationId: args.conversationId,
      userId: args.userId,
      role: 'assistant',
      content: assistantContent,
      createdAt: now + 1,
      tokenEstimate: estimateTokens(assistantContent),
    });
    await ctx.db.patch(args.conversationId, { updatedAt: now + 1 });
    const [userMessage, assistantMessage] = await Promise.all([
      ctx.db.get(userMessageId),
      ctx.db.get(assistantMessageId),
    ]);
    if (!userMessage || !assistantMessage) {
      throw new ConvexError({ code: 'MESSAGE_CREATE_FAILED' });
    }
    return { userMessage, assistantMessage };
  },
});

export const sendCoachMessage = action({
  args: {
    conversationId: v.id('conversations'),
    content: v.string(),
    requestId: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<
    | { ok: true; assistantMessage: string }
    | { ok: false; error: { code: string; message: string; retryable: boolean } }
  > => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError({ code: 'AUTH_REQUIRED' });
    const content = normalizeContent(args.content);

    // Escalate before any model call when the message shows obvious high risk.
    if (detectHighRiskCrisis(content)) {
      await ctx.runMutation(internal.conversations.saveCoachExchange, {
        conversationId: args.conversationId,
        userId,
        userContent: content,
        assistantContent: CRISIS_ESCALATION_MESSAGE,
      });
      return { ok: true, assistantMessage: CRISIS_ESCALATION_MESSAGE };
    }

    const context = await ctx.runQuery(internal.conversations.getCoachContext, {
      conversationId: args.conversationId,
      userId,
    });

    const history = context.messages
      .map(
        (message) =>
          `${message.role === 'assistant' ? context.petName : context.userName}: ${message.content}`,
      )
      .join('\n');
    const missions = context.missionTitles.length
      ? context.missionTitles.join(' | ')
      : 'No hay misiones activas hoy.';
    const result = await AIService.call(ctx, {
      userId,
      actionType: 'coach_message',
      requestId: args.requestId,
      systemPrompt:
        'Eres Evo, un compañero breve, cálido y práctico. Responde en español con máximo tres oraciones. Ayuda a dar un siguiente paso pequeño; no diagnostiques, no hagas promesas y recuerda que no eres terapia ni un servicio de emergencia.',
      prompt: [
        `Usuario: ${context.userName}`,
        `Misiones de hoy: ${missions}`,
        history ? `Conversación reciente:\n${history}` : '',
        `Mensaje nuevo: ${content}`,
      ]
        .filter(Boolean)
        .join('\n'),
      responseSchema: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          tone: { type: 'string', enum: ['calm', 'encouraging', 'practical'] },
          suggestedReplies: {
            type: 'array',
            items: { type: 'string' },
            minItems: 2,
            maxItems: 3,
          },
        },
        required: ['message', 'tone', 'suggestedReplies'],
      },
      mockResponse: buildMockCoachResponse(content, context),
    });
    if (!result.ok) return { ok: false, error: result.error };

    let assistantMessage: string;
    try {
      assistantMessage = extractAssistantMessage(result.data);
    } catch {
      return {
        ok: false,
        error: {
          code: 'COACH_RESPONSE_INVALID',
          message: 'Evo recibió una respuesta incompleta. Inténtalo de nuevo.',
          retryable: true,
        },
      };
    }
    await ctx.runMutation(internal.conversations.saveCoachExchange, {
      conversationId: args.conversationId,
      userId,
      userContent: content,
      assistantContent: assistantMessage,
    });
    return { ok: true, assistantMessage };
  },
});
