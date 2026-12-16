const express = require('express');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/assessment.controller');

const router = express.Router();

router.use(protect, restrictTo('candidate'));

router.get('/subjects', controller.getSubjects);
router.get('/history', controller.getHistory);
router.post('/start', controller.startAssessment);
router.post('/:id/submit', controller.submitAssessment);

module.exports = router;
