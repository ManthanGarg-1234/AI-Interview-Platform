const express = require('express');
const { body, param } = require('express-validator');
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
const validate = require('../middleware/validate');

router.use(protect, restrictTo('candidate'));

router.get('/', getMySessions);
router.get('/insights', getInterviewInsights);
router.post('/start', body('interviewId').isMongoId().withMessage('Valid interviewId is required'), validate, startSession);
router.get('/:id', param('id').isMongoId().withMessage('Valid session ID is required'), validate, getSessionById);
router.patch('/:id/state', param('id').isMongoId(), body('currentQuestionIndex').optional().isInt({ min: 0 }), validate, syncSessionState);
router.post('/:id/answer', param('id').isMongoId(), body('questionId').isMongoId(), body('answerText').optional().isString().isLength({ max: 12000 }), body('timeTaken').optional().isInt({ min: 0 }), body('skipped').optional().isBoolean(), validate, submitAnswer);
router.post('/:id/complete', param('id').isMongoId(), validate, completeSession);
router.patch('/:id/answers/:answerId/notes', updateAnswerNotes);
router.post('/:id/answers/:answerId/retry', retryQuestion);
router.post('/:id/retry-evaluations', retryFailedEvaluations);
router.post('/:id/answers/:answerId/retry-evaluation', retryEvaluation);
router.post('/:id/answers/:answerId/feedback-correction', flagAnswerFeedback);
router.post('/:id/follow-ups', createAdaptiveFollowUp);

module.exports = router;
