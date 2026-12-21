jest.mock('../models/Resume.model', () => ({ findOne: jest.fn() }));
jest.mock('../services/resumeAts.service', () => ({ scoreResumeAgainstJd: jest.fn() }));

const Resume = require('../models/Resume.model');
const { scoreResumeAgainstJd } = require('../services/resumeAts.service');
const { evaluateResumeAts, compareResumes, downloadAnalysisReport } = require('./resumeAts.controller');

describe('resumeAts.controller', () => {
  beforeEach(() => jest.clearAllMocks());

  test('saves ATS analysis and appends to analysisHistory for owned resume', async () => {
    const resumeDoc = {
      _id: '507f1f77bcf86cd799439011',
      extractedText: 'Built React and Node.js services with MongoDB and Redis.',
      analysisHistory: [],
      atsAnalysis: undefined as { score?: number } | undefined,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Resume.findOne.mockResolvedValue(resumeDoc);
    scoreResumeAgainstJd.mockResolvedValue({
      atsScore: 82,
      summary: 'Strong backend alignment.',
      matchedKeywords: ['node.js', 'mongodb'],
      missingKeywords: ['kubernetes'],
      bulletRewrites: [{ original: 'Built APIs', rewritten: 'Architected Node.js APIs', rationale: 'Stronger verb' }],
    });

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { _id: 'user-1' },
      body: { jobTitle: 'Backend Engineer', jobDescription: 'Looking for Node.js, MongoDB, and Kubernetes experience.'.repeat(2) },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await evaluateResumeAts(req, res, jest.fn());

    expect(resumeDoc.atsAnalysis?.score).toBe(82);
    expect(resumeDoc.analysisHistory).toHaveLength(1);
    expect(resumeDoc.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('compares two owned resume versions', async () => {
    const left = { _id: '507f1f77bcf86cd799439011', originalName: 'v1.pdf', versionNumber: 1, parsedData: { skills: ['React'] }, atsAnalysis: { score: 68 } };
    const right = { _id: '507f1f77bcf86cd799439012', originalName: 'v2.pdf', versionNumber: 2, parsedData: { skills: ['React', 'TypeScript'] }, atsAnalysis: { score: 81 }, analysisHistory: [{}] };
    Resume.findOne
      .mockReturnValueOnce({ lean: jest.fn().mockResolvedValue(left) })
      .mockReturnValueOnce({ lean: jest.fn().mockResolvedValue(right) });

    const req = { query: { leftId: left._id, rightId: right._id }, user: { _id: 'user-1' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await compareResumes(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      comparison: expect.objectContaining({
        scoreDelta: 13,
        addedSkills: ['typescript'],
      }),
    }));
  });

  test('downloads markdown analysis report for owned resume', async () => {
    Resume.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        originalName: 'cv.pdf',
        versionLabel: 'v2',
        atsAnalysis: {
          score: 79,
          roleMatchScore: 76,
          atsReadabilityScore: 86,
          confidence: 'high',
          summary: 'Good match',
          matchedKeywords: ['react'],
          missingKeywords: ['graphql'],
          dimensions: [{ label: 'Required skill coverage', score: 75, summary: 'Most required skills have evidence.' }],
          strengths: [{ title: 'Role alignment', detail: 'Strong React evidence.' }],
          weaknesses: [{ title: 'Quantified impact', detail: 'Add measurable outcomes.' }],
          priorityActions: [{ title: 'Add metrics', detail: 'Only use known metrics.' }],
          matchedRequirements: [{ requirement: 'React', priority: 'required', evidence: 'Built React dashboards.' }],
          missingRequirements: [{ requirement: 'GraphQL', priority: 'required' }],
          atsIssues: ['Add measurable outcomes.'],
          bulletRewrites: [],
        },
      }),
    });
    const req = { params: { id: '507f1f77bcf86cd799439011' }, user: { _id: 'user-1' } };
    const res = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), send: jest.fn() };

    await downloadAnalysisReport(req, res, jest.fn());

    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('resume-analysis-'));
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('79/100'));
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('Evidence-Based Requirement Match'));
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('Priority Improvement Plan'));
  });
});
