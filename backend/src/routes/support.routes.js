const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth.middleware');
const {
  getMySupportCases,
  createSupportCase,
  replyToMySupportCase,
} = require('../controllers/support.controller');

router.use(protect, restrictTo('candidate'));

router.get('/', getMySupportCases);
router.post('/', createSupportCase);
router.post('/:id/messages', replyToMySupportCase);

module.exports = router;
