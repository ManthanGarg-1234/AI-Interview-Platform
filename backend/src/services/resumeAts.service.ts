const { analyzeResumeAgainstJd } = require('./resumeAtsEngine.service');

async function scoreResumeAgainstJd({ resumeText, jobDescription, jobTitle = '' }: {
  resumeText: string;
  jobDescription: string;
  jobTitle?: string;
}) {
  return analyzeResumeAgainstJd({
    resumeText,
    jobDescription,
    jobTitle,
  });
}

module.exports = { scoreResumeAgainstJd };
