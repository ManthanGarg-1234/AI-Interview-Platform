import type { PracticeQuestion } from './practiceCatalog.types';

const { mcqQuestion } = require('./internalQuestion.helpers');
const questions: PracticeQuestion[] = [];
const add = (sheet: string, topic: string, title: string, content: string, choices: string[], correctIndex: number, explanation: string, difficulty = 'Easy'): void => {
  questions.push(mcqQuestion({ category: 'verbal', sheet, topic, title, content, choices, correctIndex, explanation, difficulty, minutes: 3 }));
};
type VerbalQuestionRow = [string, string[], number, string];
type JumbleQuestionRow = [string, string, string];

const passage = 'A neighborhood library began lending small tool kits as well as books. Residents could borrow a kit for a weekend, then return it clean for the next borrower. The program did not replace professional repair services; instead, it helped people complete simple household tasks and learn basic skills. After six months, the library found that the most requested kits were for gardening and bicycle maintenance. Volunteers used that information to schedule short demonstrations before the spring season.';
const comprehension: VerbalQuestionRow[] = [
  ['What was the main purpose of lending tool kits?', ['To replace professional repair workers', 'To help residents handle simple tasks and learn skills', 'To sell gardening equipment', 'To reduce the number of library books'], 1, 'The passage says the kits helped with simple household tasks and basic skills, while explicitly stating that they did not replace professionals.'],
  ['For how long could a resident borrow a kit?', ['One day', 'A weekend', 'Six months', 'A full season'], 1, 'The stated loan period was a weekend.'],
  ['Which kits were requested most often?', ['Painting and plumbing', 'Gardening and bicycle maintenance', 'Cooking and sewing', 'Electrical and woodworking'], 1, 'The passage identifies gardening and bicycle maintenance.'],
  ['Why did volunteers schedule demonstrations before spring?', ['The library was closing', 'The most requested kits suggested seasonal interest', 'Residents asked for longer loans', 'Professional services were unavailable'], 1, 'The library used request patterns to schedule demonstrations before the spring season.'],
  ['Which statement is supported by the passage?', ['The program offered only books.', 'Borrowers were asked to return kits clean.', 'Every borrower received professional repair.', 'The program ended after six weeks.'], 1, 'The passage says each kit should be returned clean for the next borrower.'],
];
comprehension.forEach(([title, choices, correct, explanation], i) => add('Reading Comprehension', 'Main idea and detail', `Library passage ${i + 1}`, `Read the passage, then answer the question.\n\n${passage}\n\n${title}`, choices, correct, explanation));

const grammar: VerbalQuestionRow[] = [
  ['Choose the grammatically correct sentence.', ['Each of the reports are complete.', 'Each of the reports is complete.', 'Each reports is complete.', 'Each of reports are complete.'], 1, '“Each” is singular and takes the singular verb “is.”'],
  ['Choose the correct verb: “By the time we arrived, the speaker ___ the introduction.”', ['finishes', 'has finished', 'had finished', 'will finish'], 2, 'The earlier past action takes past perfect: “had finished.”'],
  ['Choose the correct article: “She is ___ honest reviewer.”', ['a', 'an', 'the', 'no article'], 1, '“Honest” begins with a vowel sound, so use “an.”'],
  ['Choose the correct preposition: “The team is responsible ___ maintaining the archive.”', ['of', 'for', 'at', 'with'], 1, 'The standard construction is “responsible for.”'],
  ['Choose the correct sentence.', ['Neither of the answers were convincing.', 'Neither of the answers was convincing.', 'Neither answers was convincing.', 'Neither of answers were convincing.'], 1, '“Neither” is singular in this construction and takes “was.”'],
];
grammar.forEach(([content, choices, correct, explanation], i) => add('Grammar Fundamentals', 'Grammar and usage', `Grammar check ${i + 1}`, content, choices, correct, explanation));

const corrections: VerbalQuestionRow[] = [
  ['Choose the corrected version: “She do not agree with the proposal.”', ['She does not agree with the proposal.', 'She did not agrees with the proposal.', 'She do not agrees with the proposal.', 'She does not agrees with the proposal.'], 0, 'The singular subject “she” takes “does”; the main verb stays in its base form after “does not.”'],
  ['Choose the corrected version: “The equipment in these rooms are new.”', ['The equipment in these rooms is new.', 'The equipments in these rooms are new.', 'The equipment in these rooms were new.', 'The equipment in this rooms are new.'], 0, '“Equipment” is an uncountable singular noun, so it takes “is.”'],
  ['Choose the corrected version: “He has went to the client site.”', ['He has gone to the client site.', 'He have gone to the client site.', 'He has go to the client site.', 'He had went to the client site.'], 0, 'The present perfect uses has/have plus the past participle “gone.”'],
  ['Choose the corrected version: “There are less errors in this draft.”', ['There are fewer errors in this draft.', 'There is fewer errors in this draft.', 'There are lesser errors in this draft.', 'There is less errors in this draft.'], 0, 'Use “fewer” with countable plural nouns such as “errors.”'],
  ['Choose the corrected version: “Between you and I, the schedule is tight.”', ['Between you and me, the schedule is tight.', 'Between I and you, the schedule is tight.', 'Between you and myself, the schedule is tight.', 'Between you and mine, the schedule is tight.'], 0, 'A preposition takes the object pronoun “me.”'],
];
corrections.forEach(([content, choices, correct, explanation], i) => add('Sentence Correction', 'Agreement and usage', `Sentence correction ${i + 1}`, content, choices, correct, explanation, 'Medium'));

const errors: VerbalQuestionRow[] = [
  ['Identify the part containing an error: (A) The list of pending tasks / (B) were shared / (C) with the team / (D) this morning.', ['A', 'B', 'C', 'D'], 1, 'The subject is singular “list,” so the verb should be “was shared.”'],
  ['Identify the part containing an error: (A) Each candidate / (B) must submit / (C) their form / (D) before Friday.', ['A', 'B', 'C', 'D'], 2, 'In formal singular agreement, “each candidate” is singular; use “his or her form” or rewrite in plural.'],
  ['Identify the part containing an error: (A) The manager asked / (B) that the report / (C) is ready / (D) by noon.', ['A', 'B', 'C', 'D'], 2, 'After “asked that” for a requirement, use the subjunctive base form: “be ready.”'],
  ['Identify the part containing an error: (A) We discussed / (B) about the proposal / (C) during the meeting / (D) yesterday.', ['A', 'B', 'C', 'D'], 1, '“Discuss” takes a direct object; remove “about.”'],
  ['Identify the part containing an error: (A) The results / (B) was published / (C) on the portal / (D) last night.', ['A', 'B', 'C', 'D'], 1, 'Plural “results” takes “were published.”'],
];
errors.forEach(([content, choices, correct, explanation], i) => add('Error Spotting', 'Find the faulty segment', `Error spotting ${i + 1}`, content, choices, correct, explanation, 'Medium'));

const jumbles: JumbleQuestionRow[] = [
  ['A. The team reviewed the measurements. B. It then adjusted the prototype. C. A second test confirmed the improvement. D. The first trial revealed uneven pressure.', 'D-A-B-C', 'The first trial reveals the issue, the team reviews it, adjusts the prototype, and then tests the improvement.'],
  ['A. Finally, the seedlings were moved outdoors. B. The gardener placed them near a bright window. C. Once they grew stronger, they were moved to larger pots. D. The seeds were first planted in small trays.', 'D-B-C-A', 'Planting precedes the window stage, then potting, then moving outdoors.'],
  ['A. The editor checked every reference. B. The article was submitted for review. C. Corrections were made to two citations. D. The final version was published.', 'B-A-C-D', 'Submission comes first, followed by reference checking and corrections, then publication.'],
  ['A. The route was changed to avoid the closure. B. A notice reported road work on the bridge. C. The bus reached the station on time. D. The driver checked the travel alert.', 'B-D-A-C', 'The notice prompts the driver to check the alert, change route, and arrive.'],
  ['A. The results were compared with the forecast. B. The analyst collected the weekly figures. C. A short summary was shared with the team. D. The differences were investigated.', 'B-A-D-C', 'Collect, compare, investigate differences, and then share a summary.'],
];
jumbles.forEach(([content, answer, explanation], i) => add('Para Jumbles', 'Paragraph ordering', `Paragraph order ${i + 1}`, `Arrange the sentences into a coherent paragraph. Enter the sequence of letters.\n\n${content}`, [answer, 'A-B-C-D', 'B-D-A-C', 'C-A-B-D'], 0, explanation, 'Medium'));

const blanks: VerbalQuestionRow[] = [
  ['The revised schedule is ___ than the original one.', ['more practical', 'most practical', 'practicaler', 'the practical'], 0, 'For this adjective, the comparative form is “more practical.”'],
  ['Please send the signed form ___ noon tomorrow.', ['by', 'until', 'since', 'during'], 0, '“By noon” expresses a deadline.'],
  ['The device will restart ___ the update is complete.', ['once', 'despite', 'unless of', 'whereas'], 0, '“Once” means after the update has completed.'],
  ['The report was concise, ___ it included every required result.', ['yet', 'because of', 'unless', 'despite of'], 0, '“Yet” correctly joins a contrast.'],
  ['If the data ___ accurate, the estimate will be reliable.', ['is', 'are', 'were being', 'have'], 0, '“Data” is treated as a singular mass noun in this sentence.'],
];
blanks.forEach(([content, choices, correct, explanation], i) => add('Fill in the Blanks', 'Contextual grammar', `Fill in the blank ${i + 1}`, content, choices, correct, explanation));

const synonyms: VerbalQuestionRow[] = [
  ['Choose the closest synonym for “concise.”', ['Brief', 'Unclear', 'Frequent', 'Decorative'], 0, '“Concise” means brief while still expressing the needed information.'],
  ['Choose the antonym of “scarce.”', ['Abundant', 'Rare', 'Limited', 'Insufficient'], 0, '“Abundant” is the opposite of “scarce.”'],
  ['Choose the closest synonym for “diligent.”', ['Careful and hardworking', 'Careless', 'Unwilling', 'Impatient'], 0, 'A diligent person works carefully and persistently.'],
  ['Choose the antonym of “transparent” in the sense of easy to understand.', ['Obscure', 'Clear', 'Plain', 'Direct'], 0, '“Obscure” means difficult to understand, the opposite of transparent in this sense.'],
  ['Choose the closest synonym for “mitigate.”', ['Reduce', 'Expand', 'Predict', 'Delay'], 0, '“Mitigate” means to make something less severe or harmful.'],
];
synonyms.forEach(([content, choices, correct, explanation], i) => add('Synonyms and Antonyms', 'Word meaning', `Word meaning ${i + 1}`, content, choices, correct, explanation));

const vocabulary: VerbalQuestionRow[] = [
  ['In “The auditor found a discrepancy between the two totals,” what does “discrepancy” mean?', ['A difference that should be explained', 'A confirmed agreement', 'A forecast', 'A routine update'], 0, 'A discrepancy is a difference or inconsistency.'],
  ['In “The team reached a consensus after discussion,” what is a “consensus”?', ['A general agreement', 'A formal objection', 'A private note', 'A delay'], 0, 'Consensus means general agreement among a group.'],
  ['In “The instructions are ambiguous,” what does “ambiguous” mean?', ['Open to more than one interpretation', 'Completely accurate', 'Very brief', 'Recently updated'], 0, 'Ambiguous wording can be interpreted in more than one way.'],
  ['In “The new evidence corroborates the witness account,” what does “corroborates” mean?', ['Supports with additional evidence', 'Rejects without review', 'Repeats word for word', 'Hides from view'], 0, 'To corroborate is to support a statement with confirming evidence.'],
  ['In “The manager gave a pragmatic recommendation,” what does “pragmatic” mean?', ['Practical and focused on results', 'Based only on theory', 'Unrelated to the task', 'Impossible to apply'], 0, 'Pragmatic describes a practical, workable approach.'],
];
vocabulary.forEach(([content, choices, correct, explanation], i) => add('Vocabulary', 'Meaning in context', `Vocabulary context ${i + 1}`, content, choices, correct, explanation, 'Medium'));

const completions: VerbalQuestionRow[] = [
  ['The archive was moved to a secure server ___ the old machine was unreliable.', ['because', 'although', 'unless', 'meanwhile'], 0, '“Because” introduces the reason for moving the archive.'],
  ['The test passed on the second run; ___, the team checked the logs before release.', ['nevertheless', 'for example', 'instead of', 'similarly'], 0, '“Nevertheless” signals that the team still took a precaution despite the passing test.'],
  ['The instructions were rewritten ___ new users could follow them without help.', ['so that', 'even though', 'as if', 'rather than'], 0, '“So that” introduces the intended purpose.'],
  ['The shipment arrived late, ___ the receiving team completed the inspection that day.', ['but', 'since', 'unless', 'therefore'], 0, '“But” joins the delay with the contrasting outcome.'],
  ['The analyst checked the source data ___ publishing the chart.', ['before', 'despite', 'whereas', 'unless'], 0, '“Before” correctly places the check earlier in time.'],
];
completions.forEach(([content, choices, correct, explanation], i) => add('Sentence Completion', 'Meaning and connectors', `Sentence completion ${i + 1}`, content, choices, correct, explanation));

const voice: VerbalQuestionRow[] = [
  ['Choose the passive form of: “The technician repaired the scanner.”', ['The scanner was repaired by the technician.', 'The scanner repaired the technician.', 'The technician was repaired by the scanner.', 'The scanner is repairing the technician.'], 0, 'The object becomes the subject; past simple passive is “was repaired.”'],
  ['Choose the passive form of: “The committee will announce the result.”', ['The result will be announced by the committee.', 'The result was announced by the committee.', 'The committee will be announced by the result.', 'The result announces the committee.'], 0, 'Future passive uses “will be” plus the past participle.'],
  ['Choose the active form of: “The files were organized by Noor.”', ['Noor organized the files.', 'Noor was organized by the files.', 'The files organized Noor.', 'Noor organizes the files tomorrow.'], 0, 'The agent “Noor” becomes the active subject and “organized” retains past tense.'],
  ['Choose the passive form of: “People speak Spanish in this region.”', ['Spanish is spoken in this region.', 'Spanish was speaking in this region.', 'This region speaks Spanish.', 'Spanish has speak in this region.'], 0, 'Present simple passive is “is spoken.”'],
  ['Choose the active form of: “The final draft has been approved by the editor.”', ['The editor has approved the final draft.', 'The editor approved by the final draft.', 'The final draft has approved the editor.', 'The editor is approving yesterday.'], 0, 'Present perfect active is subject + has + past participle + object.'],
];
voice.forEach(([content, choices, correct, explanation], i) => add('Active and Passive Voice', 'Voice transformation', `Voice transformation ${i + 1}`, content, choices, correct, explanation, 'Medium'));

const reported: VerbalQuestionRow[] = [
  ['Change to reported speech: Lina said, “I am preparing the slides.”', ['Lina said that she was preparing the slides.', 'Lina said that I am preparing the slides.', 'Lina says she prepared the slides tomorrow.', 'Lina said that she is prepare the slides.'], 0, 'With a past reporting verb, present continuous typically shifts to past continuous; “I” shifts to “she.”'],
  ['Change to reported speech: Omar said, “I finished the test yesterday.”', ['Omar said that he had finished the test the previous day.', 'Omar said that I finish the test tomorrow.', 'Omar says he finished yesterday.', 'Omar said he has finish the test.'], 0, 'Past simple shifts to past perfect, and “yesterday” changes to “the previous day.”'],
  ['Change to indirect speech: The guide said, “Do not touch the display.”', ['The guide warned us not to touch the display.', 'The guide said us do not touch the display.', 'The guide warned us to not touched the display.', 'The guide asks not touch the display.'], 0, 'A negative command can be reported with “warned/told + object + not to.”'],
  ['Change to reported speech: Maya asked, “Where is the station?”', ['Maya asked where the station was.', 'Maya asked where was the station.', 'Maya asked where the station is yesterday.', 'Maya asks where is station.'], 0, 'Reported questions use statement word order and usually backshift the tense.'],
  ['Change to reported speech: Ravi said, “We will review the plan.”', ['Ravi said that they would review the plan.', 'Ravi said that we will reviewed the plan.', 'Ravi says they review the plan.', 'Ravi said they will reviewing the plan.'], 0, '“Will” usually shifts to “would,” and “we” changes according to the speaker context.'],
];
reported.forEach(([content, choices, correct, explanation], i) => add('Direct and Indirect Speech', 'Reported speech', `Reported speech ${i + 1}`, content, choices, correct, explanation, 'Medium'));

const analogies: VerbalQuestionRow[] = [
  ['Complete the analogy: Thermometer is to temperature as barometer is to ___.', ['Atmospheric pressure', 'Distance', 'Electric current', 'Sound'], 0, 'A thermometer measures temperature; a barometer measures atmospheric pressure.'],
  ['Complete the analogy: Seed is to plant as egg is to ___.', ['Bird', 'Nest', 'Feather', 'Wing'], 0, 'A seed can develop into a plant; an egg can develop into a bird.'],
  ['Complete the analogy: Editor is to manuscript as proofreader is to ___.', ['Proofs', 'Printer', 'Author', 'Library'], 0, 'An editor works on a manuscript; a proofreader checks proofs.'],
  ['Complete the analogy: Compass is to direction as clock is to ___.', ['Time', 'Weather', 'Weight', 'Speed'], 0, 'A compass indicates direction; a clock indicates time.'],
  ['Complete the analogy: Kilogram is to mass as litre is to ___.', ['Volume', 'Length', 'Temperature', 'Area'], 0, 'A kilogram measures mass; a litre measures volume.'],
];
analogies.forEach(([content, choices, correct, explanation], i) => add('Verbal Analogies', 'Functional relationships', `Verbal analogy ${i + 1}`, content, choices, correct, explanation));

module.exports = { verbalQuestions: questions };
