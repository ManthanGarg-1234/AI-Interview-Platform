const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const {
  uploadResume,
  getMyResumes,
  deleteResume,
  setDefaultResume,
  parseResume,
  chunkPreview,
} = require('../controllers/resume.controller');
const { evaluateResumeAts, compareResumes, downloadAnalysisReport } = require('../controllers/resumeAts.controller');

router.use(protect, restrictTo('candidate'));

router.post('/upload', upload.single('resume'), uploadResume);
if (process.env.NODE_ENV !== 'production') {
  router.post('/chunk-preview', chunkPreview);
}
router.post('/ats-score', evaluateResumeAts);
router.get('/compare', compareResumes);
router.get('/', getMyResumes);
router.delete('/:id', deleteResume);
router.patch('/:id/default', setDefaultResume);
router.post('/:id/parse', parseResume);
router.post('/:id/ats-score', evaluateResumeAts);
router.get('/:id/report', downloadAnalysisReport);

module.exports = router;
