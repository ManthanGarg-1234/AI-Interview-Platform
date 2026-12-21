const express = require('express');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/practice.controller');

const router = express.Router();
router.use(protect, restrictTo('candidate'));
router.get('/dashboard', controller.getDashboard);
router.get('/analytics', controller.getDsaAnalytics);
router.get('/categories', controller.getCategories);
router.get('/questions', controller.getQuestions);
router.post('/questions/:id/submit', controller.submitAnswer);
router.post('/questions/:id/reveal', controller.revealAnswer);
router.post('/questions/:id/hint', controller.getQuestionHint);
router.patch('/questions/:id/progress', controller.updateProgress);
module.exports = router;
