const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/copilot.controller');

const router = express.Router();

const copilotChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Ask Pulse rate limit reached. Please wait a few minutes.' },
});

router.use(protect, restrictTo('candidate'));

router.get('/suggestions', controller.getSuggestions);
router.get('/conversations', controller.listConversations);
router.get('/conversations/:id', controller.getConversation);
router.post('/chat', copilotChatLimiter, controller.sendMessage);
router.post('/conversations/:id/confirm-action', controller.confirmPendingAction);

module.exports = router;
