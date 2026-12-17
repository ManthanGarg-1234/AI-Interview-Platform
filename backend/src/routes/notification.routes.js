const express = require('express');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/notification.controller');

const router = express.Router();

router.use(protect, restrictTo('candidate'));

router.get('/', controller.getNotifications);
router.patch('/read-all', controller.markAllNotificationsRead);
router.patch('/:id/read', controller.markNotificationRead);

module.exports = router;
