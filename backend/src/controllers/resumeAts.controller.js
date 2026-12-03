const mongoose = require("mongoose");
const Resume = require("../models/Resume.model");
const AppError = require("../utils/AppError");
const { scoreResumeAgainstJd } = require("../services/resumeAts.service");

exports.evaluateResumeAts = async (req, res, next) => {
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

    const analysis = await scoreResumeAgainstJd({
      resumeText: sourceText,
      jobDescription,
      jobTitle: jobTitle || resumeDoc?.targetRole || "",
    });

    if (resumeDoc) {
      resumeDoc.atsAnalysis = {
        ...analysis,
        jobTitle: jobTitle || resumeDoc.targetRole || "",
        evaluatedAt: new Date(),
      };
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
