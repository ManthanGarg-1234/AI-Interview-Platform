import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

const {
  getReadinessReport,
  getSkillProficiency,
} = require('../services/careerIntelligence.service');

exports.getReadiness = async (req: ExpressRequest, res: ExpressResponse) => {
  const data = await getReadinessReport(req.user._id, { forceRefresh: false });
  res.status(200).json({ success: true, ...data });
};

exports.refreshReadiness = async (req: ExpressRequest, res: ExpressResponse) => {
  const data = await getReadinessReport(req.user._id, { forceRefresh: true });
  res.status(200).json({ success: true, ...data });
};

exports.getSkills = async (req: ExpressRequest, res: ExpressResponse) => {
  const skills = await getSkillProficiency(req.user._id);
  res.status(200).json({ success: true, skills });
};
