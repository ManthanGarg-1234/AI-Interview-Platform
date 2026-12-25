const express = require('express');
const { body, param } = require('express-validator');
const { protect, restrictTo } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate');
const controller = require('../controllers/phase3.controller');

const router = express.Router();
router.use(protect, restrictTo('candidate'));

router.get('/system-design/problems', controller.listSystemDesignProblems);
router.post('/system-design/sessions', [
  body('problemKey').isString().isLength({ min: 2, max: 80 }),
  body('title').optional().isString().isLength({ min: 2, max: 160 }),
], validate, controller.createSystemDesignSession);
router.get('/system-design/sessions', controller.listSystemDesignSessions);
router.get('/system-design/sessions/:id', param('id').isMongoId(), validate, controller.getSystemDesignSession);
router.patch('/system-design/sessions/:id', param('id').isMongoId(), validate, controller.updateSystemDesignSession);
router.post('/system-design/sessions/:id/evaluate', param('id').isMongoId(), validate, controller.evaluateAndCompleteSystemDesign);

router.get('/github/status', controller.getGithubConnection);
router.get('/github/start', controller.startGithubOAuth);
router.get('/github/callback', controller.githubOAuthCallback);
router.delete('/github/disconnect', controller.disconnectGithub);
router.get('/github/repositories', controller.listGithubRepositories);
router.post('/github/analyze', [
  body('repositoryFullName').matches(/^[^/\s]+\/[^/\s]+$/).withMessage('Repository must use owner/name format'),
  body('consent').equals(true).withMessage('Repository analysis consent is required'),
], validate, controller.analyzeGithubRepository);
router.get('/github/reports', controller.listGithubAnalyses);

router.get('/stories', controller.listStories);
router.post('/stories', [
  body('title').isString().isLength({ min: 3, max: 160 }),
  body('category').optional().isIn(['project', 'internship', 'leadership', 'teamwork', 'conflict', 'problem_solving', 'other']),
  body('situation').optional().isString().isLength({ max: 4000 }),
  body('task').optional().isString().isLength({ max: 4000 }),
  body('action').optional().isString().isLength({ max: 8000 }),
  body('result').optional().isString().isLength({ max: 4000 }),
  body('tags').optional().isArray(),
], validate, controller.createStory);
router.patch('/stories/:id', param('id').isMongoId(), validate, controller.updateStory);
router.post('/stories/:id/analyze', param('id').isMongoId(), validate, controller.analyzeStory);
router.post('/stories/:id/generate-interview', param('id').isMongoId(), validate, controller.generateBehavioralInterview);
router.delete('/stories/:id', param('id').isMongoId(), validate, controller.deleteStory);

router.get('/packs', controller.listPreparationPacks);
router.get('/packs/:roleKey', param('roleKey').isString().isLength({ min: 2, max: 80 }), validate, controller.getPersonalizedPreparationPack);

module.exports = router;
