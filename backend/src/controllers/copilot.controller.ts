import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const CopilotConversation = require('../models/CopilotConversation.model');
const AppError = require('../utils/AppError');
const {
  assembleCandidateContext,
  generateCopilotReply,
  applyConfirmedLearningTasks,
  summarizeOldMessages,
} = require('../services/copilot.service');

const SUGGESTED_PROMPTS = [
  'Analyze my weakest interview areas and build a 3-task study plan for this week.',
  'Explain my placement readiness score and what I should focus on next.',
  'Which DSA topics should I revise based on my progress?',
  'How can I improve my resume ATS alignment for my target role?',
];

exports.getSuggestions = async (req: ExpressRequest, res: ExpressResponse) => {
  const context = await assembleCandidateContext(req.user._id);
  res.status(200).json({
    success: true,
    suggestedPrompts: SUGGESTED_PROMPTS,
    contextSummary: {
      overallReadiness: context.readiness?.overallScore ?? null,
      targetRoles: context.candidate.targetRoles,
      missingAssessments: context.readiness?.missingAssessments || [],
    },
  });
};

exports.listConversations = async (req: ExpressRequest, res: ExpressResponse) => {
  const conversations = await CopilotConversation.find({ userId: req.user._id })
    .sort({ updatedAt: -1 })
    .limit(20)
    .select('title updatedAt usageStats.totalMessages pendingAction.status')
    .lean();
  res.status(200).json({ success: true, conversations });
};

exports.getConversation = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const conversation = await CopilotConversation.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!conversation) return next(new AppError('Conversation not found.', 404));
  res.status(200).json({ success: true, conversation });
};

exports.sendMessage = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const message = String(req.body?.message || '').trim();
  if (!message || message.length > 2000) {
    return next(new AppError('Message must be between 1 and 2000 characters.', 400));
  }

  let conversation = null;
  if (req.body?.conversationId) {
    conversation = await CopilotConversation.findOne({
      _id: req.body.conversationId,
      userId: req.user._id,
    });
    if (!conversation) return next(new AppError('Conversation not found.', 404));
  } else {
    conversation = await CopilotConversation.create({
      userId: req.user._id,
      title: message.slice(0, 60),
      messages: [],
    });
  }

  try {
    const result = await generateCopilotReply({
      userId: req.user._id,
      conversation,
      userMessage: message,
    });

    conversation.messages.push(
      { role: 'user', content: message },
      {
        role: 'assistant',
        content: result.reply,
        suggestedActions: result.suggestedActions,
        proposedTasks: result.proposedTasks,
      }
    );

    if (conversation.messages.length > 12) {
      conversation.summary = summarizeOldMessages(conversation.messages);
    }

    if (result.proposedTasks.length) {
      conversation.pendingAction = {
        actionType: 'create_learning_tasks',
        tasks: result.proposedTasks,
        status: 'pending',
        createdAt: new Date(),
      };
    }

    conversation.usageStats = {
      totalMessages: conversation.messages.length,
      lastModel: result.model,
      lastUsedAt: new Date(),
    };
    await conversation.save();

    res.status(200).json({
      success: true,
      conversation,
      reply: conversation.messages[conversation.messages.length - 1],
    });
  } catch (err) {
    return next(new AppError(err instanceof Error ? err.message : 'Ask Pulse is temporarily unavailable.', 503));
  }
};

exports.confirmPendingAction = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const decision = req.body?.decision === 'reject' ? 'reject' : 'confirm';
  if (decision === 'reject') {
    const conversation = await CopilotConversation.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!conversation) return next(new AppError('Conversation not found.', 404));
    if (conversation.pendingAction) {
      conversation.pendingAction.status = 'rejected';
      await conversation.save();
    }
    return res.status(200).json({ success: true, message: 'Proposed tasks dismissed.' });
  }

  const outcome = await applyConfirmedLearningTasks(req.user._id, req.params.id);
  if (outcome.error) {
    return next(new AppError(outcome.error, outcome.status || 400));
  }
  return res.status(200).json({
    success: true,
    message: `Added ${outcome.addedCount} task(s) to your weekly preparation plan.`,
    plan: outcome.plan,
  });
};
