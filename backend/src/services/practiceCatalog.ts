// Category and sheet taxonomy is metadata, not a question count. Counts shown
// in the UI are always computed from the published question collection.
const categories = [
  ['dsa', 'Data Structures & Algorithms', 'Build strong problem-solving fundamentals with curated interview questions.', 'Code2', [
    'Arrays', 'Strings', 'Binary Search', 'Linked Lists', 'Stack and Queue', 'Recursion and Backtracking', 'Trees and Binary Trees', 'Heaps and Priority Queues', 'Greedy Algorithms', 'Graphs', 'Dynamic Programming', 'Bit Manipulation', 'Tries', 'Advanced DSA and Mixed Interview Problems']],
  ['sql', 'SQL & Database Queries', 'Practice query writing, joins, aggregation, and interview SQL patterns.', 'Database', ['SQL Basics', 'SQL Aggregation', 'SQL Joins', 'Subqueries and CTEs', 'Window Functions', 'Advanced SQL', 'SQL Interview Challenges']],
  ['aptitude', 'Quantitative Aptitude', 'Prepare for common numerical reasoning topics in placement assessments.', 'Calculator', ['Number System', 'HCF and LCM', 'Percentages', 'Profit and Loss', 'Simple and Compound Interest', 'Ratio and Proportion', 'Average', 'Time and Work', 'Pipes and Cisterns', 'Time, Speed and Distance', 'Trains', 'Boats and Streams', 'Mixtures and Alligation', 'Permutation and Combination', 'Probability', 'Problems on Ages', 'Partnership', 'Mensuration', 'Data Interpretation']],
  ['reasoning', 'Logical Reasoning', 'Work through structured reasoning topics used in aptitude rounds.', 'Brain', ['Number Series', 'Alphabet Series', 'Coding and Decoding', 'Blood Relations', 'Direction Sense', 'Seating Arrangements', 'Linear and Circular Puzzles', 'Puzzles', 'Syllogisms', 'Statement and Conclusion', 'Statement and Assumption', 'Inequalities', 'Ranking', 'Ranking and Ordering', 'Data Sufficiency', 'Clocks and Calendars', 'Logical Sequences', 'Analytical Reasoning']],
  ['verbal', 'Verbal Ability', 'Practice grammar, vocabulary, and comprehension for placement tests.', 'BookOpen', ['Reading Comprehension', 'Grammar Fundamentals', 'Sentence Correction', 'Error Spotting', 'Para Jumbles', 'Fill in the Blanks', 'Synonyms and Antonyms', 'Vocabulary', 'Sentence Completion', 'Active and Passive Voice', 'Direct and Indirect Speech', 'Verbal Analogies']],
  ['core-cs', 'Core Computer Science', 'Review core concepts across databases, operating systems, networks, and OOP.', 'Cpu', ['DBMS', 'Operating Systems', 'Computer Networks', 'OOPs', 'Computer Architecture', 'Software Engineering', 'Linux and System Fundamentals']],
  ['fundamentals', 'Programming Fundamentals', 'Revisit programming languages and foundational coding exercises.', 'Braces', ['C Programming', 'C++ Programming', 'Java Programming', 'Python Programming', 'JavaScript Programming', 'Programming Logic', 'Loops and Conditions', 'Functions', 'Arrays and Strings', 'Recursion', 'OOP Programming', 'Exception Handling', 'Collections and Data Structures', 'Basic Algorithms']],
  ['patterns', 'Coding Interview Patterns', 'Learn to recognize reusable approaches and connect them to practice.', 'Workflow', ['Two pointers', 'Sliding window', 'Fast and slow pointers', 'Prefix sum', 'Hashing', 'Binary search', 'Monotonic stack', 'Backtracking', 'BFS and DFS', 'Greedy', 'Dynamic programming', 'Top K elements', 'Intervals', 'Union Find', 'Trie', 'Bit manipulation']],
  ['company', 'Company Preparation', 'Organize practice around target companies and commonly assessed skills.', 'Building2', ['TCS', 'Infosys', 'Wipro', 'Accenture', 'Cognizant', 'Capgemini', 'Deloitte', 'Amazon', 'Microsoft', 'Google']],
  ['challenges', 'Interview Coding Challenges', 'A focused set of widely used coding interview exercises.', 'Trophy', ['Arrays', 'Strings', 'Trees', 'Graphs', 'Dynamic Programming']],
];

const { knownDsaQuestions } = require('./practiceCatalog.dsa');
const { knownSqlQuestions } = require('./practiceCatalog.sql');
const { aptitudeQuestions } = require('./practiceCatalog.aptitude');
const { reasoningQuestions } = require('./practiceCatalog.reasoning');
const { verbalQuestions } = require('./practiceCatalog.verbal');
const { coreCsQuestions } = require('./practiceCatalog.coreCs');
const { fundamentalsQuestions } = require('./practiceCatalog.fundamentals');

const knownQuestions = [
  { slug:'two-sum', title:'Two Sum', category:'dsa', sheet:'Arrays', topic:'Hashing', difficulty:'Easy', type:'Coding', tags:['array','hash map'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/two-sum/'}] },
  { slug:'best-time-to-buy-and-sell-stock', title:'Best Time to Buy and Sell Stock', category:'dsa', sheet:'Arrays', topic:'Array traversal', difficulty:'Easy', type:'Coding', tags:['array','single pass'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/'}] },
  { slug:'maximum-subarray', title:'Maximum Subarray', category:'dsa', sheet:'Arrays', topic:"Kadane's algorithm", difficulty:'Medium', type:'Coding', tags:['array','dynamic programming'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/maximum-subarray/'}] },
  { slug:'container-with-most-water', title:'Container With Most Water', category:'dsa', sheet:'Arrays', topic:'Two pointers', difficulty:'Medium', type:'Coding', tags:['array','two pointers'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/container-with-most-water/'}] },
  { slug:'longest-substring-without-repeating-characters', title:'Longest Substring Without Repeating Characters', category:'dsa', sheet:'Strings', topic:'Sliding window', difficulty:'Medium', type:'Coding', tags:['string','sliding window'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/longest-substring-without-repeating-characters/'}] },
  { slug:'valid-parentheses', title:'Valid Parentheses', category:'dsa', sheet:'Stack and Queue', topic:'Balanced parentheses', difficulty:'Easy', type:'Coding', tags:['stack','string'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/valid-parentheses/'}] },
  { slug:'binary-tree-level-order-traversal', title:'Binary Tree Level Order Traversal', category:'dsa', sheet:'Trees and Binary Trees', topic:'Level order traversal', difficulty:'Medium', type:'Coding', tags:['tree','bfs'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/binary-tree-level-order-traversal/'}] },
  { slug:'number-of-islands', title:'Number of Islands', category:'dsa', sheet:'Graphs', topic:'BFS', difficulty:'Medium', type:'Coding', tags:['graph','dfs','bfs'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/number-of-islands/'}] },
  { slug:'climbing-stairs', title:'Climbing Stairs', category:'dsa', sheet:'Dynamic Programming', topic:'One-dimensional DP', difficulty:'Easy', type:'Coding', tags:['dynamic programming'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/climbing-stairs/'}] },
  { slug:'coin-change', title:'Coin Change', category:'dsa', sheet:'Dynamic Programming', topic:'Knapsack patterns', difficulty:'Medium', type:'Coding', tags:['dynamic programming'], destinations:[{platform:'LeetCode',url:'https://leetcode.com/problems/coin-change/'}] },
  { slug:'second-highest-salary', title:'Second Highest Salary', category:'sql', sheet:'SQL Interview Challenges', topic:'Ranking problems', difficulty:'Medium', type:'SQL', tags:['subquery','distinct'], destinations:[{platform:'LeetCode Database',url:'https://leetcode.com/problems/second-highest-salary/'}] },
  { slug:'duplicate-emails', title:'Duplicate Emails', category:'sql', sheet:'SQL Aggregation', topic:'GROUP BY', difficulty:'Easy', type:'SQL', tags:['group by','having'], destinations:[{platform:'LeetCode Database',url:'https://leetcode.com/problems/duplicate-emails/'}] },
  { slug:'department-highest-salary', title:'Department Highest Salary', category:'sql', sheet:'Window Functions', topic:'RANK', difficulty:'Hard', type:'SQL', tags:['window functions','join'], destinations:[{platform:'LeetCode Database',url:'https://leetcode.com/problems/department-highest-salary/'}] },
  { slug:'employees-earning-more-than-managers', title:'Employees Earning More Than Their Managers', category:'sql', sheet:'SQL Joins', topic:'SELF JOIN', difficulty:'Easy', type:'SQL', tags:['join','self join'], destinations:[{platform:'LeetCode Database',url:'https://leetcode.com/problems/employees-earning-more-than-their-managers/'}] },
  { slug:'sql-select-practice', title:'Select By ID', category:'sql', sheet:'SQL Basics', topic:'SELECT and WHERE', difficulty:'Easy', type:'SQL', tags:['select','where'], destinations:[{platform:'HackerRank SQL',url:'https://www.hackerrank.com/challenges/select-by-id/problem'}] },
  ...knownDsaQuestions,
  ...knownSqlQuestions,
  ...aptitudeQuestions,
  ...reasoningQuestions,
  ...verbalQuestions,
  ...coreCsQuestions,
  ...fundamentalsQuestions,
];

const companyPrep = ['TCS', 'Infosys', 'Wipro', 'Accenture', 'Cognizant', 'Capgemini', 'Deloitte', 'Amazon', 'Microsoft', 'Google'];
for (const question of knownQuestions) {
  question.mode ||= 'EXTERNAL';
  question.practiceType ||= 'external_resource';
  if (!question.companyAssociations) question.companyAssociations = companyPrep.map((company) => ({ company, classification: 'company_relevant_preparation' }));
}

const patternRules = {
  'Two pointers': /two pointers/i,
  'Sliding window': /sliding window/i,
  'Fast and slow pointers': /fast and slow|cycle detection/i,
  'Prefix sum': /prefix|suffix products/i,
  Hashing: /hash|frequency buckets/i,
  'Binary search': /binary search|search on answer|boundary search|lower bound/i,
  'Monotonic stack': /monotonic stack|monotonic queue/i,
  Backtracking: /backtracking|backtrack|constraint search|partition search/i,
  'BFS and DFS': /\bbfs\b|\bdfs\b|breadth-first|depth-first|graph traversal/i,
  Greedy: /greedy|interval scheduling/i,
  'Dynamic programming': /dynamic programming|\bDP\b|knapsack|subsequence DP|grid DP/i,
  'Top K elements': /top k|kth|heap selection|priority queue/i,
  Intervals: /interval|scheduling/i,
  'Union Find': /union find/i,
  Trie: /trie/i,
  'Bit manipulation': /bit|xor/i,
};

const challengeRules = {
  Arrays: /^(Arrays|Advanced DSA and Mixed Interview Problems)$/,
  Strings: /^Strings$/,
  Trees: /^Trees and Binary Trees$/,
  Graphs: /^Graphs$/,
  'Dynamic Programming': /^Dynamic Programming$/,
};

module.exports = { categories, knownQuestions, patternRules, challengeRules };
