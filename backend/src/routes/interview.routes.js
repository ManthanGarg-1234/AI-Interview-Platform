const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate');
const {
  createInterview,
  generateQuestions,
  getMyInterviews,
  getInterviewById,
  deleteInterview,
} = require('../controllers/interview.controller');

const createValidation = [
  body('jobTitle').trim().notEmpty().withMessage('Job title is required'),
  body('jobDescription').trim().notEmpty().withMessage('Job description is required')
    .isLength({ min: 50 }).withMessage('Job description must be at least 50 characters'),
  body('experienceLevel')
    .optional()
    .isIn(['entry', 'mid', 'senior', 'lead', 'executive'])
    .withMessage('Invalid experience level'),
  body('numberOfQuestions')
    .optional()
    .isInt({ min: 3, max: 20 })
    .withMessage('Number of questions must be between 3 and 20'),
  body('jobDescription').isLength({ max: 5000 }).withMessage('Job description cannot exceed 5000 characters'),
  body('difficulty').optional().isIn(['beginner', 'intermediate', 'advanced']),
  body('interviewMode').optional().isIn(['standard', 'deep_dive', 'rapid_fire', 'panel']),
  body('interviewerPersonality').optional().isIn(['balanced', 'friendly_mentor', 'strict_faang', 'pragmatic_lead']),
  body('adaptiveDifficultyEnabled').optional().isBoolean(),
  body('durationMinutes').optional().isInt({ min: 5, max: 120 }),
  body('interviewLanguage').optional().isIn(['English', 'Hindi', 'Punjabi']),
  body('explanationLanguage').optional().isIn(['English', 'Hindi', 'Punjabi']),
  body('questionTypes').optional().isArray({ min: 1, max: 5 }),
  body('questionTypes.*').optional().isIn(['technical', 'behavioral', 'situational', 'hr', 'culture_fit']),
  body('resumeId').optional({ nullable: true }).isMongoId(),
  body('creationRequestId').optional().isUUID(),
];

router.use(protect, restrictTo('candidate'));

router.get('/', getMyInterviews);
router.post('/', createValidation, validate, createInterview);
router.get('/:id', getInterviewById);
router.post('/:id/generate', generateQuestions);
router.delete('/:id', deleteInterview);

module.exports = router;
