const {
  analyzeResumeAgainstJd,
  extractRequirements,
  scoreReadability,
} = require('./resumeAtsEngine.service');

describe('resumeAtsEngine.service', () => {
  test('calculates evidence-based role match and exposes matched/missing requirements', () => {
    const result = analyzeResumeAgainstJd({
      resumeText: `
        Manthan Garg
        manthan@example.com | 9876543210
        EXPERIENCE
        Backend Engineer - 2022 - Present
        - Developed REST APIs with Node.js and MongoDB.
        - Improved query response time by 30%.
        SKILLS
        JavaScript, Node.js, MongoDB, Git
        EDUCATION
        B.Tech Computer Science
        PROJECTS
        Built a React dashboard using JavaScript.
      `,
      jobDescription: `
        Required: 3 years experience with Node.js, MongoDB, REST API, Docker, and Git.
        Preferred: Kubernetes and AWS.
      `,
      jobTitle: 'Backend Engineer',
    });

    expect(result.overallScore).toBeGreaterThan(0);
    expect(result.roleMatchScore).toBeGreaterThan(0);
    expect(result.matchedRequirements.map((item: { requirement: string }) => item.requirement)).toEqual(
      expect.arrayContaining(['Node.js', 'MongoDB', 'REST API', 'Git']),
    );
    expect(result.missingRequirements.map((item: { requirement: string }) => item.requirement)).toEqual(
      expect.arrayContaining(['Docker', 'Kubernetes', 'AWS']),
    );
    expect(result.dimensions).toHaveLength(4);
    expect(result.priorityActions.length).toBeGreaterThan(0);
  });

  test('extracts preferred requirements separately from required requirements', () => {
    const requirements = extractRequirements(`
      Required: JavaScript, React, and Node.js. Preferred: Docker and AWS.
    `);

    expect(requirements.find((item: { requirement: string; priority: string }) => item.requirement === 'React')?.priority).toBe('required');
    expect(requirements.find((item: { requirement: string; priority: string }) => item.requirement === 'Docker')?.priority).toBe('preferred');
  });

  test('flags ATS readability problems without inventing missing facts', () => {
    const result = scoreReadability('React developer with projects.');

    expect(result.score).toBeLessThan(60);
    expect(result.issues).toEqual(expect.arrayContaining([
      expect.stringMatching(/email/i),
      expect.stringMatching(/standard sections/i),
      expect.stringMatching(/measurable/i),
    ]));
  });

  test('does not match an alias from an unrelated word', () => {
    const result = analyzeResumeAgainstJd({
      resumeText: 'I enjoy using a garden to grow vegetables.',
      jobDescription: 'Required: Go programming experience.',
      jobTitle: 'Go Developer',
    });

    expect(result.matchedRequirements).toHaveLength(0);
  });

  test('provides section analysis and weak bullets without inventing achievements', () => {
    const result = analyzeResumeAgainstJd({
      resumeText: `
        Summary
        EXPERIENCE
        - Responsible for maintaining APIs
        SKILLS
        JavaScript
      `,
      jobDescription: 'Required: JavaScript and Node.js. Preferred: Docker.',
      jobTitle: 'JavaScript Developer',
    });

    expect(result.sectionAnalysis).toBeDefined();
    expect(result.weakResumeBullets.length).toBeGreaterThan(0);
    expect(result.formattingIssues).toBeInstanceOf(Array);
    expect(result.recommendationExplanation).toMatch(/no employment experience|no .*achievements|not invented/i);
  });
});
