import type { PracticeQuestion } from "./practiceCatalog.types";

const { mcqQuestion } = require("./internalQuestion.helpers");
const questions: PracticeQuestion[] = [];
const add = (
  sheet: string,
  topic: string,
  title: string,
  content: string,
  answer: string | number,
  explanation: string,
  difficulty = "Easy",
): void => {
  const answerText = String(answer);
  const directions = ["North-East", "South-East", "South-West", "North-West"];
  const weekdays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const family: Record<string, string[]> = {
    Daughter: ["Son", "Sister", "Aunt"],
    "Maternal uncle": ["Paternal uncle", "Cousin", "Nephew"],
    "Maternal grandfather": ["Paternal grandfather", "Uncle", "Brother"],
    Granddaughter: ["Daughter", "Niece", "Grandmother"],
    "Brother-in-law": ["Cousin", "Father-in-law", "Nephew"],
  };
  let wrong;
  if (directions.includes(answerText))
    wrong = directions.filter((item) => item !== answerText);
  else if (weekdays.includes(answerText))
    wrong = [-1, 1, 2].map(
      (offset) => weekdays[(weekdays.indexOf(answerText) + offset + 7) % 7],
    );
  else if (family[answerText]) wrong = family[answerText];
  else if (/^-?\d+(\.\d+)?/.test(answerText)) {
    const match = answerText.match(/^(-?\d+(?:\.\d+)?)(.*)$/);
    if (!match) throw new Error('Numeric answer could not be parsed.');
    const n = Number(match[1]);
    const unit = match[2];
    wrong = [String(n + 1) + unit, String(n - 2) + unit, String(n * 2) + unit];
  } else if (answerText.length === 1 && /[A-Z]/.test(answerText))
    wrong = [-2, -1, 1].map((offset) =>
      String.fromCharCode(
        65 + ((answerText.charCodeAt(0) - 65 + offset + 26) % 26),
      ),
    );
  else if (/^[A-Z]{3,}$/.test(answerText))
    wrong = [
      `${answerText[0]}${answerText[1]}${String.fromCharCode(answerText.charCodeAt(2) + 1)}`,
      `${answerText.slice(1)}${answerText[0]}`,
      answerText.split("").reverse().join(""),
    ];
  else if (sheet === "Statement and Conclusion")
    wrong = [
      "The conclusion follows.",
      "The conclusion does not follow.",
      "The statement contradicts the conclusion.",
    ];
  else if (sheet === "Data Sufficiency")
    wrong = [
      "Statement (1) alone is sufficient.",
      "Statement (2) alone is sufficient.",
      "Neither statement alone is sufficient.",
    ];
  else
    wrong = [
      "Only statement (1) is sufficient.",
      "Only statement (2) is sufficient.",
      "Neither statement is sufficient.",
    ];
  const choices = [...new Set([answerText, ...wrong])].slice(0, 4);
  questions.push(
    mcqQuestion({
      category: "reasoning",
      sheet,
      topic,
      title,
      content,
      choices,
      correctIndex: 0,
      explanation,
      difficulty,
      minutes: 3,
    }),
  );
};

for (let i = 0; i < 5; i += 1) {
  const start = 2 + i;
  const d = 3 + i;
  const seq = [start];
  for (let j = 0; j < 4; j += 1) seq.push(seq[j] + d + 2 * j);
  const answer = seq[4] + d + 8;
  add(
    "Number Series",
    "Increasing differences",
    `Number series ${i + 1}`,
    `Find the next number: ${seq.join(", ")}, ?`,
    answer,
    `The differences are ${d}, ${d + 2}, ${d + 4}, ${d + 6}; the next difference is ${d + 8}. Add it to ${seq[4]} to get ${answer}.`,
  );
}

for (let i = 0; i < 5; i += 1) {
  const start = 1 + i;
  const offsets = [0, 2, 5, 9, 14, 20];
  const letters = offsets.map((offset) =>
    String.fromCharCode(65 + start - 1 + offset),
  );
  const answer = String.fromCharCode(65 + start - 1 + 20);
  add(
    "Alphabet Series",
    "Increasing alphabet gaps",
    `Alphabet series ${i + 1}`,
    `Find the next letter: ${letters.slice(0, 5).join(", ")}, ?`,
    answer,
    `The letter-position increments are 2, 3, 4, 5, then 6. Starting at position ${start}, the next position is ${start + 20 + 6} = ${start + 26}; alphabet positions wrap after 26, giving ${answer}.`,
  );
}

for (let i = 0; i < 5; i += 1) {
  const shift = i + 1;
  const word = ["CAT", "DOG", "MAP", "SUN", "BOX"][i];
  const encode = (text: string): string =>
    [...text]
      .map((ch) =>
        String.fromCharCode(65 + ((ch.charCodeAt(0) - 65 + shift) % 26)),
      )
      .join("");
  const coded = encode(word);
  const answer = encode("PEN");
  add(
    "Coding and Decoding",
    "Letter shifts",
    `Shift code ${i + 1}`,
    `A code shifts every letter forward by ${shift} place${shift === 1 ? "" : "s"} in the alphabet, wrapping after Z. If ${word} is encoded as ${coded}, how is PEN encoded?`,
    answer,
    `Apply the same +${shift} shift to each letter: P→${answer[0]}, E→${answer[1]}, N→${answer[2]}, so the code is ${answer}.`,
    "Medium",
  );
}

const blood = [
  [
    "Mira is Nikhil’s sister. Nikhil is Pooja’s son. Pooja is Rohan’s wife. How is Mira related to Rohan?",
    "Daughter",
    "Mira and Nikhil are Pooja’s children; Rohan is Pooja’s husband and therefore Mira’s father.",
  ],
  [
    "Arun is Bela’s brother. Bela is Charu’s mother. How is Arun related to Charu?",
    "Maternal uncle",
    "Arun is the brother of Charu’s mother, so he is Charu’s maternal uncle.",
  ],
  [
    "Dev is Esha’s father. Esha is Farah’s mother. How is Dev related to Farah?",
    "Maternal grandfather",
    "Dev is the father of Farah’s mother, making him Farah’s maternal grandfather.",
  ],
  [
    "Gita is Hari’s daughter. Hari is Isha’s son. How is Gita related to Isha?",
    "Granddaughter",
    "Hari is Isha’s son and Gita is Hari’s daughter, so Gita is Isha’s granddaughter.",
  ],
  [
    "Jai is Kiran’s husband. Kiran is Lata’s sister. How is Jai related to Lata?",
    "Brother-in-law",
    "Jai is married to Lata’s sister, making him Lata’s brother-in-law.",
  ],
];
blood.forEach(([content, answer, explanation], i) =>
  add(
    "Blood Relations",
    "Family relationships",
    `Family relation ${i + 1}`,
    content,
    answer,
    explanation,
    "Easy",
  ),
);

for (let i = 0; i < 5; i += 1) {
  const north = 4 + i;
  const east = 7 + 2 * i;
  const south = 1 + i;
  const x = east;
  const y = north - south;
  const dist = Math.sqrt(x * x + y * y);
  const direction = y > 0 ? "North-East" : y < 0 ? "South-East" : "East";
  add(
    "Direction Sense",
    "Coordinates and distance",
    `Direction route ${i + 1}`,
    `A person walks ${north} km north, ${east} km east, and then ${south} km south. In which direction are they from the starting point?`,
    direction,
    `The north-south displacement is ${north} − ${south} = ${y} km north; the east displacement is ${east} km. Both coordinates are positive, so the direction is ${direction}.`,
  );
}

const seating = [
  [
    "A, B, C and D sit in a row. A is immediately left of B, C sits at the right end, and D sits between B and C. Give the order from left to right.",
    "A, B, D, C",
  ],
  [
    "P, Q, R and S sit in a row. S is at the left end, Q sits immediately right of S, and P sits at the right end. Give the order.",
    "S, Q, R, P",
  ],
  [
    "J, K, L and M sit in a row. M is at the right end, J is immediately left of M, and L is left of K. Give the order.",
    "L, K, J, M",
  ],
  [
    "W, X, Y and Z sit in a row. Z is at the left end, X is immediately right of Z, and W is at the right end. Give the order.",
    "Z, X, Y, W",
  ],
  [
    "E, F, G and H sit in a row. H is at the left end, F is immediately right of H, and E is at the right end. Give the order.",
    "H, F, G, E",
  ],
];
seating.forEach(([content, answer], i) =>
  add(
    "Seating Arrangements",
    "Linear seating",
    `Linear seating ${i + 1}`,
    content,
    answer,
    `Place the fixed end positions first, then apply the immediate-neighbour clue. The only order satisfying every clue is ${answer}.`,
    "Medium",
  ),
);

const puzzleItems = [
  [
    "Four tasks A, B, C and D are scheduled one per day from Monday to Thursday. A is Monday, C is Thursday, and B is before D. Which task is Tuesday?",
    "B",
    "With A Monday and C Thursday, B and D occupy Tuesday and Wednesday; B must come first.",
  ],
  [
    "Three boxes are red, blue and green. The red box is heavier than blue; green is lighter than blue. Which box is heaviest?",
    "Red",
    "The clues give red > blue > green, so red is the heaviest.",
  ],
  [
    "Five books A–E are stacked. A is above C, C is above E, and B is below E. Which book is definitely below C?",
    "E",
    "The order clues place A above C above E, so E is definitely below C.",
  ],
  [
    "A, B, C and D sit around a circular table facing the center. A is opposite C, and B is immediately clockwise from A. Who is immediately counterclockwise from A?",
    "D",
    "Fix A; C is opposite. B takes the clockwise neighbour seat, leaving D in the counterclockwise neighbour seat.",
  ],
  [
    "Five runners finish a race. Uma finishes before Vik, Vik before Wen, and Xiu after Wen. Who finishes first among these four?",
    "Uma",
    "The order is Uma, Vik, Wen, Xiu; Uma is first.",
  ],
];
puzzleItems.forEach(([content, answer, explanation], i) =>
  add(
    i === 3 ? "Linear and Circular Puzzles" : "Puzzles",
    "Constraint ordering",
    `Ordering puzzle ${i + 1}`,
    content,
    answer,
    explanation,
    "Medium",
  ),
);

const syllogisms = [
  [
    "All roses are flowers. All flowers are plants. Which conclusion follows?",
    "All roses are plants.",
    "The first statement places roses inside flowers, and the second places flowers inside plants; therefore roses are plants.",
  ],
  [
    "Some artists are teachers. All teachers are readers. Which conclusion must follow?",
    "Some artists are readers.",
    "The artists who are teachers are readers because every teacher is a reader.",
  ],
  [
    "No squares are circles. All coins are circles. Which conclusion follows?",
    "No coins are squares.",
    "Coins are circles, and no circle is a square; hence no coin is a square.",
  ],
  [
    "All pilots are trained. Some trained people are musicians. Does it follow that some pilots are musicians?",
    "No, it does not follow.",
    "The musicians may be trained people outside the pilot group; the premises do not establish overlap.",
  ],
  [
    "Some books are novels. No novels are manuals. Which conclusion follows?",
    "Some books are not manuals.",
    "The books that are novels cannot be manuals, so at least those books are not manuals.",
  ],
];
syllogisms.forEach(([content, answer, explanation], i) =>
  add(
    "Syllogisms",
    "Set relationships",
    `Syllogism ${i + 1}`,
    content,
    answer,
    explanation,
    "Medium",
  ),
);

const statements = [
  [
    "Statement: Every registered applicant receives a confirmation email. Conclusion: Priya received a confirmation email, so she must be registered.",
    "The conclusion does not follow.",
    "The statement gives registered → email; it does not say that only registered people receive email.",
  ],
  [
    "Statement: The library closes at 8 p.m. on weekdays. Conclusion: The library is open at 7 p.m. on Tuesday.",
    "The conclusion does not follow.",
    "A closing time does not establish the opening time or whether an exception applies that day.",
  ],
  [
    "Statement: All entries submitted after noon are reviewed the next day. Conclusion: An entry submitted at 1 p.m. is reviewed the next day.",
    "The conclusion follows.",
    "1 p.m. is after noon, so the rule applies directly.",
  ],
  [
    "Statement: Some interns know Python. Conclusion: All interns know Python.",
    "The conclusion does not follow.",
    "Some members of a group do not imply all members.",
  ],
  [
    "Statement: No electric buses use diesel engines. Vehicle X uses a diesel engine. Conclusion: Vehicle X is not an electric bus.",
    "The conclusion follows.",
    "The categories are disjoint by the statement; a diesel vehicle cannot be an electric bus.",
  ],
];
statements.forEach(([content, answer, explanation], i) =>
  add(
    "Statement and Conclusion",
    "Logical entailment",
    `Conclusion test ${i + 1}`,
    content,
    answer,
    explanation,
  ),
);

const assumptions = [
  [
    "Claim: “Install a smoke alarm to receive an early warning of a fire.” Which assumption is necessary?",
    "A working alarm can detect smoke before a fire becomes harder to respond to.",
    "The recommendation only makes sense if the alarm can provide an earlier warning.",
  ],
  [
    "Claim: “Use the express train to reach the airport faster.” Which assumption is necessary?",
    "The express train serves a route useful for reaching the airport.",
    "Without a useful airport route, the express train cannot help reach the airport faster.",
  ],
  [
    "Claim: “Back up the project files before updating the software.” Which assumption is necessary?",
    "An update could make existing files unavailable or alter them.",
    "A backup is useful as protection against possible file loss or alteration.",
  ],
  [
    "Claim: “Move the meeting online so remote colleagues can participate.” Which assumption is necessary?",
    "Remote colleagues can access the online meeting.",
    "The proposal depends on remote colleagues being able to join online.",
  ],
  [
    "Claim: “Add clear labels to the storage bins to reduce sorting time.” Which assumption is necessary?",
    "People sorting items can read and use the labels.",
    "Labels reduce sorting time only if users can identify and follow them.",
  ],
];
assumptions.forEach(([content, answer, explanation], i) =>
  add(
    "Statement and Assumption",
    "Necessary assumptions",
    `Assumption check ${i + 1}`,
    content,
    answer,
    explanation,
    "Medium",
  ),
);

const inequalities = [
  [
    "Given A > B, B ≥ C, and C > D, which relation must be true?",
    "A > D",
    "A > B ≥ C > D implies A is greater than D.",
  ],
  [
    "Given P ≤ Q, Q < R, and R ≤ S, which relation must be true?",
    "P < S",
    "P ≤ Q < R ≤ S gives P < S.",
  ],
  [
    "Given X = Y, Y > Z, and Z ≥ W, which relation must be true?",
    "X > W",
    "X = Y > Z ≥ W, so X > W.",
  ],
  [
    "Given M < N, N ≤ O, and O < P, which relation must be true?",
    "M < P",
    "M < N ≤ O < P, hence M < P.",
  ],
  [
    "Given H ≥ J, J = K, and K > L, which relation must be true?",
    "H > L",
    "H ≥ J = K > L, so H is greater than L.",
  ],
];
inequalities.forEach(([content, answer, explanation], i) =>
  add(
    "Inequalities",
    "Transitive comparison",
    `Inequality chain ${i + 1}`,
    content,
    answer,
    explanation,
  ),
);

for (let i = 0; i < 5; i += 1) {
  const fromTop = 6 + i * 2;
  const fromBottom = 15 + i * 3;
  const total = fromTop + fromBottom - 1;
  add(
    "Ranking and Ordering",
    "Rank from both ends",
    `Ranking total ${i + 1}`,
    `A student ranks ${fromTop}th from the top and ${fromBottom}th from the bottom. How many students are there?`,
    total,
    `Total = rank from top + rank from bottom − 1 = ${fromTop} + ${fromBottom} − 1 = ${total}.`,
  );
}

const sufficiency = [
  [
    "Is integer n divisible by 6? (1) n is divisible by 2. (2) n is divisible by 3.",
    "Both statements together are sufficient, neither alone is sufficient.",
    "Divisibility by both 2 and 3 implies divisibility by 6; either statement alone permits counterexamples.",
  ],
  [
    "Is x positive? (1) x² = 9. (2) x > 0.",
    "Statement (2) alone is sufficient; statement (1) alone is not.",
    "x² = 9 allows x = −3 or 3. Statement (2) directly establishes positivity.",
  ],
  [
    "Is a > b? (1) a − b = 4. (2) a + b = 10.",
    "Statement (1) alone is sufficient; statement (2) alone is not.",
    "A positive difference directly means a > b. A sum of 10 does not determine their order.",
  ],
  [
    "Is integer k even? (1) k is divisible by 4. (2) k is divisible by 2.",
    "Either statement alone is sufficient.",
    "Every integer divisible by 4 is even, and every integer divisible by 2 is even.",
  ],
  [
    "Is rectangle area greater than 20? (1) Its sides are 5 and 6. (2) Its perimeter is 22.",
    "Statement (1) alone is sufficient; statement (2) alone is not.",
    "Statement 1 gives area 30. A perimeter of 22 allows side pairs such as 1 and 10 (area 10) or 5 and 6 (area 30).",
  ],
];
sufficiency.forEach(([content, answer, explanation], i) =>
  add(
    "Data Sufficiency",
    "Evaluating statements",
    `Data sufficiency ${i + 1}`,
    `${content} Choose: statement (1) alone; statement (2) alone; both together only; either alone; or neither.`,
    answer,
    explanation,
    "Hard",
  ),
);

for (let i = 0; i < 5; i += 1) {
  const start = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][i];
  const days = [45, 100, 250, 365, 1000][i];
  const order = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const answer = order[(order.indexOf(start) + (days % 7)) % 7];
  add(
    "Clocks and Calendars",
    "Day of the week",
    `Calendar offset ${i + 1}`,
    `If today is ${start}, what day of the week will it be ${days} days from today?`,
    answer,
    `${days} mod 7 = ${days % 7}. Advance ${days % 7} days from ${start} to get ${answer}.`,
  );
}

const logicalSequences = [
  [
    "ACE, BDF, CEG, ?",
    "DFH",
    "Each letter in each group advances by one position from the previous group.",
  ],
  [
    "AZ, BY, CX, DW, ?",
    "EV",
    "The first letter moves forward A, B, C, D, E; the second moves backward Z, Y, X, W, V.",
  ],
  [
    "1A, 2C, 3E, 4G, ?",
    "5I",
    "The number increases by 1 and the letter position increases by 2 each step.",
  ],
  [
    "LM, NO, PQ, RS, ?",
    "TU",
    "Each pair contains consecutive letters and the next pair starts two positions later.",
  ],
  [
    "A1, C2, F3, J4, ?",
    "O5",
    "The number increases by 1; letter positions advance by 2, 3, 4, then 5.",
  ],
];
logicalSequences.forEach(([content, answer, explanation], i) =>
  add(
    "Logical Sequences",
    "Interleaved symbols",
    `Symbol sequence ${i + 1}`,
    `Find the next term: ${content}`,
    answer,
    explanation,
    "Medium",
  ),
);

const analytical = [
  [
    "Five machines make five parts in five minutes at a constant rate. How long do 20 machines take to make 20 parts?",
    "5 minutes",
    "Each machine makes one part in five minutes; 20 machines make 20 parts simultaneously in five minutes.",
  ],
  [
    "A drawer has 4 red and 4 blue socks. In darkness, what is the minimum number to take to guarantee a matching-color pair?",
    "3",
    "With two colors, the first two could differ; the third must match one of them.",
  ],
  [
    "A clock shows 3:15. What is the smaller angle between its hands?",
    "7.5 degrees",
    "The minute hand is at 90°. The hour hand is at 3×30° + 15×0.5° = 97.5°. Difference = 7.5°.",
  ],
  [
    "A number is doubled, then 6 is added, giving 20. What was the number?",
    "7",
    "Let x be the number: 2x + 6 = 20, so x = 7.",
  ],
  [
    "A 12 m rope is cut into pieces of 2 m. How many cuts are needed?",
    "5",
    "Each cut increases the number of pieces by one; six pieces require five cuts.",
  ],
];
analytical.forEach(([content, answer, explanation], i) =>
  add(
    "Analytical Reasoning",
    "Deduction and constraints",
    `Analytical reasoning ${i + 1}`,
    content,
    answer,
    explanation,
    "Medium",
  ),
);

module.exports = { reasoningQuestions: questions };
