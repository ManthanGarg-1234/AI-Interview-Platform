import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const crypto = require("crypto");
const mongoose = require("mongoose");
const Resume = require("../models/Resume.model");
const AppError = require("../utils/AppError");
const { scoreResumeAgainstJd } = require("../services/resumeAts.service");

type ScoreDimension = { label: string; score: number; summary: string };
type ResumePoint = { title: string; detail: string };
type ResumeAction = { title: string; detail: string };
type Requirement = { requirement: string; priority: string; evidence?: string };
type BulletRewrite = { original: string; rewritten: string; rationale: string };
type ResumeAtsAnalysis = {
  targetRole?: string;
  score?: number;
  atsScore?: number;
  overallScore?: number;
  roleMatchScore?: number;
  atsReadabilityScore?: number;
  confidence?: string;
  summary?: string;
  dimensions?: ScoreDimension[];
  strengths?: ResumePoint[];
  weaknesses?: ResumePoint[];
  priorityActions?: ResumeAction[];
  matchedRequirements?: Requirement[];
  missingRequirements?: Requirement[];
  matchedKeywords?: string[];
  matchingSkills?: string[];
  missingKeywords?: string[];
  missingSkills?: string[];
  bulletRewrites?: BulletRewrite[];
  atsIssues?: string[];
};

exports.evaluateResumeAts = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const { id } = req.params;
    const {
      jobDescription,
      jobTitle = "",
      resumeText: directText = "",
    } = req.body || {};

    if (!jobDescription || !String(jobDescription).trim()) {
      return next(
        new AppError("Job description is required for ATS scoring.", 400),
      );
    }

    let resumeDoc = null;
    let sourceText = String(directText || "").trim();

    if (id) {
      if (!mongoose.isValidObjectId(id)) {
        return next(new AppError("Invalid resume ID.", 400));
      }
      resumeDoc = await Resume.findOne({ _id: id, userId: req.user._id });
      if (!resumeDoc) {
        return next(new AppError("Resume not found.", 404));
      }
      sourceText =
        resumeDoc.extractedText ||
        resumeDoc.parsedText ||
        resumeDoc.rawText ||
        resumeDoc.text ||
        sourceText;
    }

    if (!sourceText || sourceText.length < 30) {
      return next(
        new AppError(
          "Resume text is too short or missing. Ensure the resume was parsed first.",
          400,
        ),
      );
    }

    const effectiveTitle = jobTitle || resumeDoc?.targetRole || "";
    const analysis = await scoreResumeAgainstJd({
      resumeText: sourceText,
      jobDescription,
      jobTitle: effectiveTitle,
    });

    if (resumeDoc) {
      const evaluatedAt = new Date();
      const jdHash = crypto
        .createHash("sha256")
        .update(String(jobDescription).trim())
        .digest("hex")
        .slice(0, 16);

      resumeDoc.atsAnalysis = {
        ...analysis,
        score: analysis.atsScore,
        scoreType: "job_match",
        targetRole: effectiveTitle,
        jobTitle: effectiveTitle,
        evaluatedAt,
      };
      resumeDoc.analysisHistory = [
        ...(resumeDoc.analysisHistory || []).slice(-19),
        {
          jobTitle: effectiveTitle,
          jobDescriptionHash: jdHash,
          atsScore: analysis.atsScore,
          matchedKeywords: analysis.matchedKeywords || [],
          missingKeywords: analysis.missingKeywords || [],
          summary: analysis.summary || "",
          bulletRewrites: analysis.bulletRewrites || [],
          evaluatedAt,
        },
      ];
      await resumeDoc.save();
    }

    return res.status(200).json({
      success: true,
      data: analysis,
    });
  } catch (err) {
    next(err);
  }
};

exports.compareResumes = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { leftId, rightId } = req.query;
  if (typeof leftId !== 'string' || typeof rightId !== 'string' || !mongoose.isValidObjectId(leftId) || !mongoose.isValidObjectId(rightId)) {
    return next(new AppError("Valid leftId and rightId are required.", 400));
  }

  const [left, right] = await Promise.all([
    Resume.findOne({ _id: leftId, userId: req.user._id }).lean(),
    Resume.findOne({ _id: rightId, userId: req.user._id }).lean(),
  ]);
  if (!left || !right) {
    return next(new AppError("One or both resumes were not found.", 404));
  }

  const leftSkills = new Set(((left.parsedData?.skills || []) as string[]).map((s: string) => String(s).toLowerCase()));
  const rightSkills = new Set(((right.parsedData?.skills || []) as string[]).map((s: string) => String(s).toLowerCase()));
  const addedSkills = [...rightSkills].filter((s) => !leftSkills.has(s));
  const removedSkills = [...leftSkills].filter((s) => !rightSkills.has(s));

  const leftScore = Number(left.atsAnalysis?.score ?? left.atsAnalysis?.atsScore);
  const rightScore = Number(right.atsAnalysis?.score ?? right.atsAnalysis?.atsScore);
  const scoreDelta = Number.isFinite(leftScore) && Number.isFinite(rightScore)
    ? Math.round(rightScore - leftScore)
    : null;

  res.status(200).json({
    success: true,
    comparison: {
      left: {
        _id: left._id,
        originalName: left.originalName,
        versionNumber: left.versionNumber || 1,
        versionLabel: left.versionLabel || "v1",
        atsScore: Number.isFinite(leftScore) ? leftScore : null,
      },
      right: {
        _id: right._id,
        originalName: right.originalName,
        versionNumber: right.versionNumber || 1,
        versionLabel: right.versionLabel || "v1",
        atsScore: Number.isFinite(rightScore) ? rightScore : null,
      },
      scoreDelta,
      addedSkills,
      removedSkills,
      analysisHistoryCount: (right.analysisHistory || []).length,
    },
  });
};

exports.downloadAnalysisReport = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError("Invalid resume ID.", 400));
  }
  const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id }).lean();
  if (!resume) return next(new AppError("Resume not found.", 404));

  const ats = (resume.atsAnalysis || {}) as ResumeAtsAnalysis;
  const scoreDimensions = ats.dimensions || [];
  const strengths = ats.strengths || [];
  const weaknesses = ats.weaknesses || [];
  const priorityActions = ats.priorityActions || [];
  const matchedRequirements = ats.matchedRequirements || [];
  const missingRequirements = ats.missingRequirements || [];
  const lines = [
    `# HirePulseAI Resume Analysis Report`,
    ``,
    `- **File:** ${resume.originalName}`,
    `- **Version:** ${resume.versionLabel || `v${resume.versionNumber || 1}`}`,
    `- **Target Role:** ${ats.targetRole || resume.targetRole || "General"}`,
    `- **Overall ATS Estimate:** ${ats.score ?? ats.atsScore ?? ats.overallScore ?? "Not scored yet"}/100`,
    `- **Role Match:** ${ats.roleMatchScore ?? "Not available"}/100`,
    `- **ATS Readability:** ${ats.atsReadabilityScore ?? "Not available"}/100`,
    `- **Confidence:** ${ats.confidence || "not available"}`,
    `- **Generated At:** ${new Date().toISOString()}`,
    ``,
    `> Note: Keyword coverage estimates highlight text alignment and do not prove a candidate lacks a skill.`,
    ``,
    `## Summary`,
    ats.summary || "No ATS summary generated yet.",
    ``,
    `## Score Dimensions`,
    ...(scoreDimensions.length
      ? scoreDimensions.map((item) => `- **${item.label}:** ${item.score}/100 — ${item.summary}`)
      : ["No score dimensions were recorded."]),
    ``,
    `## Best Points`,
    ...(strengths.length
      ? strengths.map((item) => `- **${item.title}:** ${item.detail}`)
      : ["No strong points were recorded."]),
    ``,
    `## Weak Points`,
    ...(weaknesses.length
      ? weaknesses.map((item) => `- **${item.title}:** ${item.detail}`)
      : ["No weak points were recorded."]),
    ``,
    `## Priority Improvement Plan`,
    ...(priorityActions.length
      ? priorityActions.map((item, idx) => `${idx + 1}. **${item.title}:** ${item.detail}`)
      : ["No priority actions were recorded."]),
    ``,
    `## Evidence-Based Requirement Match`,
    ...(matchedRequirements.length
      ? matchedRequirements.map((item) => `- **${item.requirement}** (${item.priority}) — ${item.evidence || "Evidence found."}`)
      : ["No matched requirements were recorded."]),
    ``,
    `## Missing Requirements`,
    ...(missingRequirements.length
      ? missingRequirements.map((item) => `- **${item.requirement}** (${item.priority}) — Add only if you genuinely have this experience.`)
      : ["No missing requirements were recorded."]),
    ``,
    `## Matched Keywords`,
    (ats.matchedKeywords || ats.matchingSkills || []).join(", ") || "None recorded.",
    ``,
    `## Missing Keywords to Consider`,
    (ats.missingKeywords || ats.missingSkills || []).join(", ") || "None recorded.",
    ``,
    `## Bullet Improvement Suggestions`,
    ...(ats.bulletRewrites || []).map((b, idx) =>
      `${idx + 1}. **Original:** ${b.original}\n   **Improved:** ${b.rewritten}\n   **Rationale:** ${b.rationale}`
    ),
    ``,
    `## ATS Parsing Issues`,
    ...(ats.atsIssues?.length
      ? ats.atsIssues.map((issue) => `- ${issue}`)
      : ["No parsing issues were recorded."]),
  ];

  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="resume-analysis-${resume._id}.md"`);
  res.status(200).send(lines.join("\n"));
};
