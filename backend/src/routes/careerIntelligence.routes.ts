const express = require('express');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/careerIntelligence.controller');

const router = express.Router();

router.use(protect, restrictTo('candidate'));

router.get('/readiness', controller.getReadiness);
router.post('/refresh', controller.refreshReadiness);
router.get('/skills', controller.getSkills);

module.exports = router;
