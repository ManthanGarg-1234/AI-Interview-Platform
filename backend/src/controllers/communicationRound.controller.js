const AppError = require("../utils/AppError");
const {
  generateCommunicationPrompt,
  evaluateCommunicationSubmission,
} = require("../services/communicationRound.service");
const { awardActivity } = require("../services/gamification.service");

exports.getPrompt = async (req, res, next) => {
  try {
    const { mode = "gd", topicHint = "", role = "Software Engineer" } = req.body || {};
    const promptData = await generateCommunicationPrompt({ mode, topicHint, role });
    return res.status(200).json({ success: true, data: promptData });
  } catch (err) {
    next(err);
  }
};

exports.submitResponse = async (req, res, next) => {
  try {
    const { mode = "gd", promptContext = "", submissionText = "" } = req.body || {};
    if (!submissionText || !String(submissionText).trim()) {
      return next(new AppError("Submission text is required.", 400));
    }

    const evaluation = await evaluateCommunicationSubmission({
      mode,
      promptContext,
      submissionText,
    });

    const xpEarned = evaluation.score >= 75 ? 35 : 20;
    const gamification = await awardActivity({
      userId: req.user._id,
      xpEarned,
      source: mode === "email" ? "communication_email" : "communication_gd",
    });

    return res.status(200).json({
      success: true,
      data: {
        evaluation,
        gamification,
      },
    });
  } catch (err) {
    next(err);
  }
};
