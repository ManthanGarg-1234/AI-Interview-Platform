const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const upload = require('../middleware/upload.middleware');
const {
  uploadResume,
  getMyResumes,
  deleteResume,
  setDefaultResume,
  parseResume,
  chunkPreview,
} = require('../controllers/resume.controller');
const { evaluateResumeAts } = require('../controllers/resumeAts.controller');

router.use(protect);

router.post('/upload', upload.single('resume'), uploadResume);
router.post('/chunk-preview', chunkPreview);      // ← debug: test chunker output
router.post('/ats-score', evaluateResumeAts);
router.get('/', getMyResumes);
router.delete('/:id', deleteResume);
router.patch('/:id/default', setDefaultResume);
router.post('/:id/parse', parseResume);
router.post('/:id/ats-score', evaluateResumeAts);

module.exports = router;
