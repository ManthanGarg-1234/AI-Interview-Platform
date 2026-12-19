const { analyzeResumeAgainstJd } = require('./resumeAtsEngine.service');

async function scoreResumeAgainstJd({ resumeText, jobDescription, jobTitle = '' }) {
  return analyzeResumeAgainstJd({
    resumeText,
    jobDescription,
    jobTitle,
  });
}

module.exports = { scoreResumeAgainstJd };
