const express = require('express');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const controller = require('../controllers/jobApplication.controller');

const router = express.Router();
router.use(protect, restrictTo('candidate'));
router.get('/calendar', controller.getCalendarEvents);
router.get('/calendar/ics', controller.downloadCalendarIcs);
router.route('/')
  .get(controller.getApplications)
  .post(controller.createApplication);
router.route('/:id')
  .get(controller.getApplication)
  .patch(controller.updateApplication)
  .delete(controller.deleteApplication);

module.exports = router;
