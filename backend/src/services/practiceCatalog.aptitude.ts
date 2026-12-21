import type { PracticeQuestion } from './practiceCatalog.types';

const { numericQuestion } = require('./internalQuestion.helpers');

const questions: PracticeQuestion[] = [];
const add = (sheet: string, topic: string, title: string, content: string, answer: number, explanation: string, difficulty = 'Easy', minutes = 2): void => {
  questions.push(numericQuestion({ category: 'aptitude', sheet, topic, title, content, answer, explanation, difficulty, minutes }));
};

for (let i = 0; i < 8; i += 1) {
  const n = 137 + i * 29; const divisor = 7 + i; const remainder = (n * n) % divisor;
  add('Number System', 'Remainders', `Square remainder ${i + 1}`, `What is the remainder when ${n}² is divided by ${divisor}?`, remainder, `${n} = ${Math.floor(n / divisor)} × ${divisor} + ${n % divisor}; therefore the remainder is (${n % divisor})² mod ${divisor} = ${remainder}.`, i < 3 ? 'Easy' : 'Medium');
}

for (let i = 0; i < 5; i += 1) {
  const a = [12, 18, 24, 35, 42][i]; const b = [30, 42, 54, 60, 70][i];
  let x = a; let y = b; while (y) [x, y] = [y, x % y];
  const lcm = a * b / x;
  add('HCF and LCM', 'LCM', `LCM pair ${i + 1}`, `Find the least common multiple of ${a} and ${b}.`, lcm, `The greatest common divisor is ${x}. LCM(a,b) = a × b ÷ GCD = ${a} × ${b} ÷ ${x} = ${lcm}.`);
}

for (let i = 0; i < 7; i += 1) {
  const base = 240 + 80 * i; const pct = [12.5, 15, 20, 25, 30, 40, 7.5][i]; const answer = base * pct / 100;
  add('Percentages', 'Percent of a quantity', `Percentage calculation ${i + 1}`, `What is ${pct}% of ${base}?`, answer, `${base} × ${pct}/100 = ${answer}.`);
}

for (let i = 0; i < 7; i += 1) {
  const cost = 400 + 125 * i; const pct = [10, 12, 15, 20, 25, 8, 30][i]; const answer = cost * (1 + pct / 100);
  add('Profit and Loss', 'Profit percentage', `Selling price ${i + 1}`, `An item costs ₹${cost} and is sold at a profit of ${pct}%. What is its selling price?`, answer, `Profit = ${pct}% of ₹${cost} = ₹${cost * pct / 100}. Selling price = cost + profit = ₹${answer}.`);
}

for (let i = 0; i < 6; i += 1) {
  const principal = 1000 + 500 * i; const rate = [5, 8, 10, 12, 6, 4][i]; const years = [2, 3, 2, 2, 4, 5][i];
  const compound = i % 2 === 1; const amount = compound ? principal * (1 + rate / 100) ** years : principal * (1 + rate * years / 100);
  const rounded = Math.round(amount * 100) / 100;
  add('Simple and Compound Interest', compound ? 'Compound interest' : 'Simple interest', `${compound ? 'Compound' : 'Simple'} interest ${i + 1}`, `Find the amount on ₹${principal} invested at ${rate}% per year for ${years} years, ${compound ? 'compounded annually' : 'using simple interest'}.`, rounded, compound ? `A = P(1 + r/100)^t = ${principal}(1 + ${rate}/100)^${years} = ₹${rounded}.` : `I = Prt/100 = ₹${principal * rate * years / 100}; amount = principal + interest = ₹${rounded}.`, i < 2 ? 'Easy' : 'Medium');
}

for (let i = 0; i < 6; i += 1) {
  const [a, b] = [[2, 3], [3, 5], [4, 7], [5, 8], [7, 9], [5, 11]][i]; const total = 80 + i * 35; const answer = total * a / (a + b);
  add('Ratio and Proportion', 'Dividing in a ratio', `Ratio share ${i + 1}`, `A fund of ₹${total} is divided between A and B in the ratio ${a}:${b}. How much does A receive?`, answer, `The total number of ratio parts is ${a + b}. A receives ${a}/${a + b} of ₹${total}, which is ₹${answer}.`);
}

for (let i = 0; i < 6; i += 1) {
  const count = 5 + i; const avg = 18 + i * 3; const next = avg + 2 * (i + 1); const answer = (count * avg + next) / (count + 1);
  add('Average', 'Combined average', `Combined average ${i + 1}`, `The average score of ${count} students is ${avg}. A student scoring ${next} joins them. What is the new average?`, Math.round(answer * 100) / 100, `Original total = ${count} × ${avg} = ${count * avg}. New total = ${count * avg + next}; divide by ${count + 1} students to get ${Math.round(answer * 100) / 100}.`);
}

for (let i = 0; i < 7; i += 1) {
  const a = [6, 8, 10, 12, 15, 18, 20][i]; const b = [12, 24, 15, 20, 10, 12, 30][i]; const answer = a * b / (a + b);
  add('Time and Work', 'Combined work rates', `Workers together ${i + 1}`, `A can complete a job in ${a} days and B can complete the same job in ${b} days. How many days do they need working together?`, Math.round(answer * 100) / 100, `Their daily rates are 1/${a} and 1/${b}. Combined rate = 1/${a} + 1/${b} = ${(a + b)}/${a * b}; time = ${a * b}/${a + b} = ${Math.round(answer * 100) / 100} days.`, i < 2 ? 'Easy' : 'Medium');
}

for (let i = 0; i < 4; i += 1) {
  const fill = [6, 8, 10, 12][i]; const drain = [12, 24, 30, 36][i]; const answer = fill * drain / (drain - fill);
  add('Pipes and Cisterns', 'Inlet and outlet rates', `Tank with outlet ${i + 1}`, `An inlet fills a tank in ${fill} hours and an outlet empties it in ${drain} hours. If both are open, how long does an empty tank take to fill?`, Math.round(answer * 100) / 100, `Net hourly rate = 1/${fill} − 1/${drain} = ${(drain - fill)}/${fill * drain}. The filling time is ${fill * drain}/${drain - fill} = ${Math.round(answer * 100) / 100} hours.`, 'Medium');
}

for (let i = 0; i < 7; i += 1) {
  const speed = 36 + i * 9; const time = 2 + i; const answer = speed * time;
  add('Time, Speed and Distance', 'Distance = speed × time', `Distance calculation ${i + 1}`, `A vehicle travels at ${speed} km/h for ${time} hours. How far does it travel?`, answer, `Distance = speed × time = ${speed} × ${time} = ${answer} km.`);
}

for (let i = 0; i < 5; i += 1) {
  const type = i % 2 === 0 ? 'train' : 'boat';
  if (type === 'train') {
    const length = 120 + 30 * i; const speed = 36 + 18 * i; const answer = length / (speed * 1000 / 3600);
    add('Trains', 'Passing a pole', `Train passing pole ${i + 1}`, `A ${length} m train travels at ${speed} km/h. How many seconds does it take to pass a pole?`, Math.round(answer * 100) / 100, `Convert speed to m/s: ${speed} × 5/18 = ${speed * 5 / 18}. Time = distance/speed = ${length}/${speed * 5 / 18} = ${Math.round(answer * 100) / 100} seconds.`);
  } else {
    const still = 8 + 2 * i; const stream = 2 + i; const answer = still - stream;
    add('Boats and Streams', 'Upstream speed', `Boat upstream ${i + 1}`, `A boat moves at ${still} km/h in still water and the stream flows at ${stream} km/h. What is its upstream speed?`, answer, `Upstream speed = speed in still water − stream speed = ${still} − ${stream} = ${answer} km/h.`);
  }
}

for (let i = 0; i < 5; i += 1) {
  const v1 = 20 + 5 * i; const v2 = 50 + 5 * i; const target = [30, 35, 42, 45, 50][i]; const a = v2 - target; const b = target - v1; const gcd = (x: number, y: number): number => y ? gcd(y, x % y) : x; const ratio = `${a / gcd(a, b)}:${b / gcd(a, b)}`;
  const { mcqQuestion } = require('./internalQuestion.helpers');
  questions.push(mcqQuestion({ category: 'aptitude', sheet: 'Mixtures and Alligation', topic: 'Alligation ratio', title: `Mixture ratio ${i + 1}`, content: `A solution at ${v1}% concentration is mixed with one at ${v2}% concentration. What is the ratio of the first solution to the second to obtain ${target}% concentration?`, choices: [ratio, '1:1', '1:2', '2:3'], correctIndex: 0, explanation: `By alligation, first:second = (${v2} − ${target}):(${target} − ${v1}) = ${a}:${b}, which simplifies to ${ratio}.`, difficulty: 'Medium', minutes: 3, tags: ['alligation'] }));
}

const choose = (n: number, r: number): number => { let value = 1; for (let j = 1; j <= r; j += 1) value = value * (n - j + 1) / j; return Math.round(value); };
for (let i = 0; i < 5; i += 1) {
  const n = 5 + i; const r = 2 + (i % 3); const answer = choose(n, r);
  add('Permutation and Combination', 'Combinations', `Committee selection ${i + 1}`, `How many different groups of ${r} people can be selected from ${n} people?`, answer, `Order does not matter, so use C(${n},${r}) = ${n}!/(${r}!(${n-r})!) = ${answer}.`, 'Medium');
}

for (let i = 0; i < 5; i += 1) {
  const target = [7, 8, 5, 9, 6][i]; const favorable = Array.from({ length: 6 }, (_, d) => d + 1).filter((d) => target - d >= 1 && target - d <= 6).length; const answer = favorable / 36;
  add('Probability', 'Two fair dice', `Dice sum ${target}`, `Two fair six-sided dice are rolled. What is the probability that their sum is ${target}?`, answer, `There are 36 equally likely ordered outcomes. ${favorable} outcomes sum to ${target}, so the probability is ${favorable}/36.`);
}

for (let i = 0; i < 4; i += 1) {
  const parent = 30 + 5 * i; const gap = 4 + i; const child = (parent - gap) / 2;
  add('Problems on Ages', 'Age equations', `Parent and child ages ${i + 1}`, `A parent is ${parent} years old and is ${gap} years older than twice their child's age. How old is the child?`, child, `Let the child's age be x. Then ${parent} = 2x + ${gap}; x = (${parent} − ${gap})/2 = ${child}.`);
}

for (let i = 0; i < 3; i += 1) {
  const investmentA = 1000 + i * 500; const investmentB = 1500 + i * 500; const profit = 500 + i * 250; const answer = profit * investmentA / (investmentA + investmentB);
  add('Partnership', 'Profit sharing by investment', `Partner share ${i + 1}`, `A invests ₹${investmentA} and B invests ₹${investmentB} for the same period. If the total profit is ₹${profit}, what is A's share?`, answer, `Their investment ratio is ${investmentA}:${investmentB}. A receives ${investmentA}/${investmentA + investmentB} of ₹${profit} = ₹${answer}.`, 'Medium');
}

for (let i = 0; i < 4; i += 1) {
  if (i < 2) {
    const length = 8 + i * 3; const width = 5 + i * 2; const answer = 2 * (length + width);
    add('Mensuration', 'Rectangle perimeter', `Rectangle perimeter ${i + 1}`, `A rectangle has length ${length} cm and width ${width} cm. Find its perimeter.`, answer, `Perimeter = 2(length + width) = 2(${length} + ${width}) = ${answer} cm.`);
  } else {
    const radius = i === 2 ? 7 : 14; const answer = 22 / 7 * radius * radius;
    add('Mensuration', 'Circle area', `Circle area ${i - 1}`, `Find the area of a circle of radius ${radius} cm. Use π = 22/7.`, answer, `Area = πr² = (22/7) × ${radius}² = ${answer} cm².`, 'Medium');
  }
}

const sales: [string, number, number, number][] = [
  ['North', 120, 150, 180], ['South', 100, 130, 170], ['East', 140, 160, 200],
  ['West', 110, 145, 185], ['Central', 125, 155, 195], ['Coastal', 115, 135, 175],
];
for (let i = 0; i < 6; i += 1) {
  const [region, q1, q2, q3] = sales[i]; const total = q1 + q2 + q3;
  add('Data Interpretation', 'Quarterly sales table', `Quarterly sales ${region}`, `A shop recorded sales (units) for ${region}: Q1 ${q1}, Q2 ${q2}, Q3 ${q3}. What were its total sales across the three quarters?`, total, `Add the three quarters: ${q1} + ${q2} + ${q3} = ${total} units.`, i < 3 ? 'Easy' : 'Medium');
}

module.exports = { aptitudeQuestions: questions };
