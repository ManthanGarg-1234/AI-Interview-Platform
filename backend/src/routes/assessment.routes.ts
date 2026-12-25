const express = require('express');
const { body, param } = require('express-validator');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/assessment.controller');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, restrictTo('candidate'));

router.get('/subjects', controller.getSubjects);
router.get('/history', controller.getHistory);
router.post('/start', [
  body('subject').isString().notEmpty(),
  body('difficulty').optional().isIn(['Beginner', 'Intermediate', 'Advanced']),
  body('durationMinutes').optional().isInt({ min: 5, max: 60 }),
  body('topics').optional().isArray(),
  body('questionCount').optional().isIn([4, 6, 8]),
], validate, controller.startAssessment);
router.post('/:id/submit', [
  param('id').isMongoId().withMessage('Valid assessment ID is required'),
  body('answers').isArray().withMessage('Answers must be an array'),
  body('answers.*.questionIndex').isInt({ min: 0 }),
  body('answers.*.selectedIndex').optional({ nullable: true }).isInt({ min: 0 }),
], validate, controller.submitAssessment);

module.exports = router;
