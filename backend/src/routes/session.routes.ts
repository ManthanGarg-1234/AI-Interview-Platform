const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth.middleware');
const {
  startSession,
  submitAnswer,
  syncSessionState,
  completeSession,
  getMySessions,
  getSessionById,
  updateAnswerNotes,
  retryQuestion,
  retryFailedEvaluations,
  retryEvaluation,
  flagAnswerFeedback,
  createAdaptiveFollowUp,
  getInterviewInsights,
} = require('../controllers/session.controller');

router.use(protect, restrictTo('candidate'));

router.get('/', getMySessions);
router.get('/insights', getInterviewInsights);
router.post('/start', startSession);
router.get('/:id', getSessionById);
router.patch('/:id/state', syncSessionState);
router.post('/:id/answer', submitAnswer);
router.post('/:id/complete', completeSession);
router.patch('/:id/answers/:answerId/notes', updateAnswerNotes);
router.post('/:id/answers/:answerId/retry', retryQuestion);
router.post('/:id/retry-evaluations', retryFailedEvaluations);
router.post('/:id/answers/:answerId/retry-evaluation', retryEvaluation);
router.post('/:id/answers/:answerId/feedback-correction', flagAnswerFeedback);
router.post('/:id/follow-ups', createAdaptiveFollowUp);

module.exports = router;
