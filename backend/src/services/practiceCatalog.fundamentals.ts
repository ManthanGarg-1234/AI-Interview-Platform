import type { PracticeQuestion } from "./practiceCatalog.types";

const { mcqQuestion } = require("./internalQuestion.helpers");
const questions: PracticeQuestion[] = [];
function add(
  sheet: string,
  topic: string,
  title: string,
  content: string,
  choices: string[],
  explanation: string,
  difficulty = "Easy",
): void {
  const offset = questions.length % choices.length;
  const rotated = choices.slice(offset).concat(choices.slice(0, offset));
  questions.push(
    mcqQuestion({
      category: "fundamentals",
      sheet,
      topic,
      title,
      content,
      choices: rotated,
      correctIndex: (choices.length - offset) % choices.length,
      explanation,
      difficulty,
      minutes: 3,
    }),
  );
}

type LanguageQuestionRow = [string, string, string[], string];
type CatalogQuestionRow = [string, string[], string];
const languages: Record<string, LanguageQuestionRow[]> = {
  "C Programming": [
    [
      "Output prediction",
      'What does this defined C program print?\n```c\n#include <stdio.h>\nint main(void) { printf("%d", 7 / 2); return 0; }\n```',
      ["3", "3.5", "4", "Undefined"],
      "Both operands are integers, so C integer division truncates toward zero: 7/2 is 3.",
    ],
    [
      "Types and sizes",
      "What is guaranteed by the C standard about `sizeof(char)`?",
      [
        "It is exactly 1 byte (one C byte)",
        "It is always 8 bits",
        "It is 2 bytes",
        "It depends on the pointer size",
      ],
      "sizeof(char) is defined as 1; a C byte is CHAR_BIT bits and is not required to be eight bits.",
    ],
    [
      "Arrays",
      "Given `int a[] = {4, 8, 12};`, what is the value of `a[1]`?",
      ["8", "4", "12", "1"],
      "C arrays are zero-indexed, so a[1] is the second element, 8.",
    ],
    [
      "Loops",
      'What does this program print?\n```c\n#include <stdio.h>\nint main(void) { int s=0; for (int i=1; i<=3; i++) s+=i; printf("%d",s); }\n```',
      ["6", "3", "5", "123"],
      "The loop adds 1 + 2 + 3, producing 6.",
    ],
    [
      "Pointers",
      "What does `*p` mean when `p` is a valid pointer to an integer?",
      [
        "The integer value stored at the pointed-to location",
        "The address of p itself",
        "The size of an integer",
        "A multiplication operation on p",
      ],
      "Unary * dereferences a valid pointer and accesses the object it points to.",
    ],
    [
      "Functions",
      "A C function is declared `int add(int a, int b)`. What should it use to return the sum?",
      ["return a + b;", "break a + b;", "yield a + b;", "printf(a + b);"],
      "A function with return type int returns an integer expression with `return`.",
    ],
  ],
  "C++ Programming": [
    [
      "References",
      "What does this C++ program print?\n```cpp\n#include <iostream>\nint main(){ int x=4; int& r=x; r=9; std::cout<<x; }\n```",
      ["9", "4", "The address of x", "Compilation always fails"],
      "r is an alias for x; assigning through r changes x to 9.",
    ],
    [
      "Collections",
      "What is `v.size()` after this code?\n```cpp\n#include <vector>\nstd::vector<int> v{2,4}; v.push_back(6);\n```",
      ["3", "2", "6", "1"],
      "The vector begins with two elements and push_back adds one.",
    ],
    [
      "Constructors",
      "When is a class constructor normally called?",
      [
        "When an object of the class is initialized",
        "Whenever any method is called",
        "Only when the program exits",
        "When a header is included",
      ],
      "Constructors initialize newly created class objects.",
    ],
    [
      "Polymorphism",
      "Which member function property enables runtime dispatch through a base-class pointer in C++?",
      ["virtual", "static", "friend", "constexpr"],
      "A virtual function can be dynamically dispatched to the derived override.",
    ],
    [
      "Strings",
      'What does `std::string("code").size()` return?',
      [
        "4",
        "3",
        "5 including a null terminator",
        "The allocated capacity only",
      ],
      "The string contains four characters; std::string::size reports its length, not a terminator.",
    ],
    [
      "Output prediction",
      "What does this defined C++ program print?\n```cpp\n#include <iostream>\nint main(){ for(int i=0;i<3;++i) std::cout<<i; }\n```",
      ["012", "123", "321", "000"],
      "The loop prints i for values 0, 1, and 2 in that order.",
    ],
  ],
  "Java Programming": [
    [
      "Output prediction",
      "What does this Java code print?\n```java\nSystem.out.println(9 / 4);\n```",
      ["2", "2.25", "3", "Compilation error"],
      "Both operands are int, so integer division produces 2.",
    ],
    [
      "String operations",
      'What does `System.out.println("x" + 2 + 3);` print?',
      ["x23", "x5", "5x", "Compilation error"],
      'String concatenation proceeds left to right: "x"+2 gives "x2", then +3 gives "x23".',
    ],
    [
      "Immutability",
      "What does the `final` keyword prevent for a local primitive variable after assignment?",
      [
        "Reassignment of that variable",
        "Reading its value",
        "Using it in an expression",
        "Returning from the method",
      ],
      "A final local variable may be assigned once and cannot be reassigned afterward.",
    ],
    [
      "Methods",
      "What is method overloading in Java?",
      [
        "Methods with the same name and different parameter lists",
        "A subclass replacing a virtual method",
        "Calling a method recursively",
        "Using a method from another package",
      ],
      "Overloaded methods share a name but differ in parameter signature.",
    ],
    [
      "Static members",
      "Can a static Java method directly use an instance field without an object reference?",
      [
        "No",
        "Yes, always",
        "Only when the field is private",
        "Only in an interface",
      ],
      "A static method has no implicit current instance and needs an object reference to access instance state.",
    ],
    [
      "Collections",
      'What does `new ArrayList<>(List.of("a","b")).size()` return?',
      ["2", "1", "0", "The list capacity"],
      "The list contains two elements; size counts elements, not backing capacity.",
    ],
  ],
  "Python Programming": [
    [
      "Output prediction",
      "What is printed by `print(list(range(2, 7, 2)))`?",
      ["[2, 4, 6]", "[2, 4, 6, 8]", "[0, 2, 4, 6]", "[2, 7, 2]"],
      "range starts at 2, advances by 2, and stops before 7: 2, 4, 6.",
    ],
    [
      "List references",
      "What is printed?\n```python\na = [1]\nb = a\nb.append(2)\nprint(a)\n```",
      ["[1, 2]", "[1]", "[2]", "An error"],
      "a and b refer to the same list object, so appending through b changes a too.",
    ],
    [
      "Operators",
      "What does `7 // 2` evaluate to in Python?",
      ["3", "3.5", "4", "2"],
      "`//` performs floor division; 7 divided by 2 is 3.5, whose floor is 3.",
    ],
    [
      "Dictionaries",
      'What is `len({"a": 1, "b": 2})`?',
      ["2", "1", "3", "The sum of the values"],
      "A dictionary with two distinct keys has length 2.",
    ],
    [
      "Comprehensions",
      "What does `[x*x for x in range(1,4)]` produce?",
      ["[1, 4, 9]", "[1, 2, 3]", "[0, 1, 4, 9]", "[2, 4, 6]"],
      "The comprehension squares 1, 2, and 3.",
    ],
    [
      "Functions",
      "If a Python function reaches its end without a return statement, what does it return?",
      ["None", "0", "False", "An empty list"],
      "Python implicitly returns None when a function finishes without a return value.",
    ],
  ],
  "JavaScript Programming": [
    [
      "Strict equality",
      'What is the result of `2 === "2"` in JavaScript?',
      ["false", "true", '"2"', "A syntax error"],
      "Strict equality does not coerce types; a number and string are not equal.",
    ],
    [
      "Types",
      "What does `typeof null` evaluate to in JavaScript?",
      ['"object"', '"null"', '"undefined"', '"number"'],
      'For historical compatibility, typeof null returns "object".',
    ],
    [
      "Block scope",
      "Which declaration is block-scoped and cannot be redeclared in the same scope?",
      ["let", "var", "function", "global"],
      "`let` is block-scoped and same-scope redeclaration is an error.",
    ],
    [
      "Array methods",
      "What does `[1,2,3].map(x => x * 2)` return?",
      ["[2, 4, 6]", "[1, 2, 3, 2]", "6", "A boolean"],
      "map creates a new array from each callback result.",
    ],
    [
      "Coercion",
      'What does `"5" == 5` evaluate to in JavaScript?',
      ["true", "false", '"55"', "A syntax error"],
      "Loose equality applies type coercion here, making the string numeral equal to the number.",
    ],
    [
      "const bindings",
      'After `const user = {name: "A"};`, which operation is allowed?',
      [
        'user.name = "B"',
        "user = {}",
        "const user = {} again",
        "Delete the binding",
      ],
      "const prevents rebinding the variable; it does not freeze the object’s properties.",
    ],
  ],
};

for (const [sheet, rows] of Object.entries(languages))
  rows.forEach(([topic, content, choices, explanation], i) =>
    add(
      sheet,
      topic,
      `${sheet} question ${i + 1}`,
      content,
      choices,
      explanation,
    ),
  );

const otherSheets: Record<string, CatalogQuestionRow[]> = {
  "Programming Logic": [
    [
      "A variable starts at 3. Add 4, then multiply the result by 2. What is the final value?",
      ["14", "11", "10", "20"],
      "Apply the operations in order: (3 + 4) × 2 = 14.",
    ],
    [
      "A loop processes indices 0 through 4 inclusive. How many iterations occur?",
      ["5", "4", "6", "10"],
      "The five integer indices are 0, 1, 2, 3, and 4.",
    ],
    [
      "A program checks whether n is divisible by both 2 and 3. Which condition is equivalent for integer n?",
      ["n % 6 == 0", "n % 2 == 0 OR n % 3 == 0", "n / 6 == 0", "n == 6"],
      "Divisibility by both coprime values 2 and 3 is equivalent to divisibility by 6.",
    ],
    [
      "A counter begins at 0 and increases by 2 until it reaches 8, including 8. What values does it take?",
      ["0, 2, 4, 6, 8", "2, 4, 6", "0, 2, 4, 6", "0 through 8 by ones"],
      "Starting at zero and adding two while the value is at most eight gives five values.",
    ],
    [
      "A condition is `score >= 50 && submitted`. When is it true?",
      [
        "Both conditions are true",
        "Either condition is true",
        "Both conditions are false",
        "Only when score equals 50",
      ],
      "Logical AND is true only when both operands are true.",
    ],
  ],
  "Loops and Conditions": [
    [
      "How many times does `for (i=1; i<=4; i++)` execute?",
      ["4", "3", "5", "Infinite"],
      "The loop runs for i = 1, 2, 3, and 4.",
    ],
    [
      "A loop prints i when `i % 2 == 0` for i from 1 through 5. Which values print?",
      ["2 and 4", "1, 3 and 5", "0, 2 and 4", "All values"],
      "Only even values in the inclusive range are 2 and 4.",
    ],
    [
      "What does an `else` branch run when paired with an `if`?",
      [
        "When the if condition is false",
        "Whenever the program starts",
        "Only after a loop",
        "When the condition is true",
      ],
      "The else branch is selected when its paired if condition is false.",
    ],
    [
      "A while-loop condition never changes and remains true. What is the likely result?",
      [
        "The loop does not terminate normally",
        "It runs exactly once",
        "It is skipped",
        "The condition becomes false automatically",
      ],
      "If no break or external change occurs, a permanently true condition produces a non-terminating loop.",
    ],
    [
      "What is the output of a loop that starts at 5 and decrements while i > 2, printing i?",
      ["5, 4, 3", "5, 4, 3, 2", "4, 3, 2", "5, 3"],
      "The condition excludes 2, so the body runs for 5, 4, and 3.",
    ],
    [
      "Which operator is commonly used for short-circuit logical AND?",
      ["&&", "||", "!", "%"],
      "In C-like languages, && is logical AND and short-circuits when the left side is false.",
    ],
  ],
  Functions: [
    [
      "What is a function parameter?",
      [
        "A named input in a function definition",
        "A value returned only by the OS",
        "A compiler warning",
        "A database table",
      ],
      "A parameter names an input that a caller can supply to a function.",
    ],
    [
      "What is a return value?",
      [
        "The result a function gives back to its caller",
        "The function’s source filename",
        "A loop condition",
        "A comment",
      ],
      "A return value is produced for the calling code to use.",
    ],
    [
      "What does recursion require to stop safely?",
      [
        "A reachable base case",
        "A global variable",
        "At least two parameters",
        "A network connection",
      ],
      "A base case terminates recursive calls for sufficiently small/simple inputs.",
    ],
    [
      "In pass-by-value, what does a function receive?",
      [
        "A copy of the argument value",
        "The caller’s variable name",
        "The entire program",
        "A return address only",
      ],
      "Pass-by-value copies the value into the parameter; object/reference semantics vary by language.",
    ],
    [
      "What is a pure function?",
      [
        "A function whose result depends only on inputs and has no observable side effects",
        "A function with no parameters",
        "A function written in C",
        "A function that always returns true",
      ],
      "Purity means same inputs yield same result without changing observable external state.",
    ],
  ],
  "Arrays and Strings": [
    [
      "For a zero-indexed array of length 6, what is the last valid index?",
      ["5", "6", "1", "0"],
      "The valid indices run from 0 through length−1, so the last is 5.",
    ],
    [
      "What is the result of joining characters `c`, `a`, `t` in order?",
      ["cat", "act", "tac", "c a t"],
      "Joining the characters in the given order produces “cat.”",
    ],
    [
      "An array has values [4, 9, 2]. What is its maximum value?",
      ["9", "4", "2", "15"],
      "Comparing the three values, 9 is the largest.",
    ],
    [
      "Why is a string length check useful before reading character index i?",
      [
        "It prevents accessing an index outside the string",
        "It sorts the string",
        "It changes the encoding",
        "It allocates a new array",
      ],
      "Bounds checks prevent invalid indexing when i is not within the string length.",
    ],
    [
      "What does reversing [1, 2, 3, 4] produce?",
      ["[4, 3, 2, 1]", "[2, 1, 4, 3]", "[1, 2, 3, 4]", "[4, 1, 3, 2]"],
      "Reversal changes the order so the last element becomes first.",
    ],
    [
      "How many comparisons are needed in a linear scan to find the maximum of n values?",
      [
        "n−1 comparisons",
        "1 comparison",
        "n² comparisons",
        "log₂ n comparisons",
      ],
      "Keep a running maximum and compare each of the remaining n−1 values once.",
    ],
  ],
  Recursion: [
    [
      "A recursive function returns 1 at n=0 and otherwise returns n × f(n−1). What is f(4)?",
      ["24", "16", "10", "4"],
      "f(4)=4×3×2×1×f(0)=24.",
    ],
    [
      "What is the base case for summing integers from 1 through n recursively?",
      [
        "Return 0 when n is 0",
        "Call the function with n again",
        "Return n² for every n",
        "Increase n forever",
      ],
      "The empty sum at n=0 is 0 and terminates the recurrence.",
    ],
    [
      "If each recursive call reduces n by 1 and starts at n=5, how many calls occur including the base call at n=0?",
      ["6", "5", "4", "10"],
      "The calls are for 5, 4, 3, 2, 1, and 0: six calls.",
    ],
    [
      "What is a common risk when recursion depth grows without bound?",
      [
        "Stack overflow or recursion-depth failure",
        "Automatic sorting",
        "A smaller input",
        "A guaranteed speedup",
      ],
      "Each call consumes stack/resources; excessive depth may exceed runtime limits.",
    ],
    [
      "A function recursively computes fib(n) by calling fib(n−1) and fib(n−2) without memoization. Why can it be slow?",
      [
        "It repeats many subproblems",
        "It uses no function calls",
        "It sorts each result",
        "It has constant total work",
      ],
      "The naive recursion recomputes the same Fibonacci values many times.",
    ],
  ],
  "OOP Programming": [
    [
      "A class has private balance and public deposit/withdraw methods. Which principle is shown?",
      ["Encapsulation", "Recursion", "Iteration", "Normalization"],
      "Private state with controlled operations is encapsulation.",
    ],
    [
      "A `Dog` class extends `Animal`. What relationship is usually intended?",
      [
        "Dog is an Animal",
        "Animal is a Dog only",
        "Dog contains a database",
        "Dog is a function parameter",
      ],
      "Inheritance commonly models a subtype or “is-a” relationship.",
    ],
    [
      "A payment processor accepts a Payment interface, with CardPayment and CashPayment implementations. Which concept is used?",
      ["Polymorphism", "File compression", "Paging", "Tokenization"],
      "The same interface can dispatch to different concrete payment behaviors.",
    ],
    [
      "A Car object contains an Engine object and delegates start behavior to it. What relationship is this?",
      [
        "Composition",
        "Multiple inheritance",
        "Operator precedence",
        "Static typing only",
      ],
      "A car has an engine component, which is a composition relationship.",
    ],
    [
      "Why should a constructor validate required input?",
      [
        "To establish object invariants at creation",
        "To change the class name",
        "To avoid all methods",
        "To create a network socket every time",
      ],
      "Constructor validation helps prevent invalid objects from being created.",
    ],
    [
      "What is an object?",
      [
        "An instance with state and behavior defined by a type/class",
        "A source-code comment",
        "A compiler flag",
        "A loop counter only",
      ],
      "An object is a runtime instance exposing state and operations.",
    ],
  ],
  "Exception Handling": [
    [
      "What is the purpose of a try/catch construct?",
      [
        "Handle or recover from specified exceptional conditions",
        "Guarantee the code cannot fail",
        "Replace normal control flow everywhere",
        "Declare a class",
      ],
      "try/catch allows code to respond to exceptions of supported types.",
    ],
    [
      "Should a program catch an exception it cannot meaningfully handle?",
      [
        "Usually no; allow it to propagate or handle it at an appropriate boundary",
        "Always, and silently ignore it",
        "Only in a loop",
        "Never log any exception",
      ],
      "Catching without a recovery action can hide failures; handling belongs at a suitable boundary.",
    ],
    [
      "What is a finally block commonly used for?",
      [
        "Cleanup that should run whether the operation succeeds or throws",
        "Code that runs only when no exception occurs",
        "Declaring an interface",
        "Returning an exception",
      ],
      "finally supports cleanup such as releasing resources across success and failure paths.",
    ],
    [
      "What should a catch block generally do after handling an error?",
      [
        "Recover, report, or rethrow with useful context",
        "Silently claim success",
        "Delete unrelated data",
        "Repeat the failing operation forever",
      ],
      "A handler should take a defined recovery/reporting action or propagate the problem.",
    ],
    [
      "Why use a specific exception type instead of catching every error?",
      [
        "It avoids accidentally hiding unrelated failures",
        "It makes every error impossible",
        "It disables stack traces",
        "It removes input validation",
      ],
      "Specific handling limits the code to failures it understands.",
    ],
    [
      "What is a checked exception in Java?",
      [
        "An exception the compiler requires code to catch or declare",
        "Any runtime exception",
        "A compiler warning only",
        "A null value",
      ],
      "Checked exceptions must be caught or declared in the method signature.",
    ],
  ],
  "Collections and Data Structures": [
    [
      "Which structure provides average O(1) key lookup with hashing, subject to good hashing?",
      ["Hash map", "Linked list", "Binary tree without balancing", "Queue"],
      "A hash map provides expected constant-time lookup under suitable hashing/load conditions.",
    ],
    [
      "Which structure follows FIFO order?",
      ["Queue", "Stack", "Heap", "Set"],
      "A queue removes the earliest item inserted: first in, first out.",
    ],
    [
      "Which structure follows LIFO order?",
      ["Stack", "Queue", "Graph", "Hash map"],
      "A stack removes the most recently inserted item: last in, first out.",
    ],
    [
      "Which data structure efficiently retrieves the highest-priority item?",
      [
        "Priority queue",
        "Plain unsorted linked list only",
        "String",
        "Disjoint-set forest only",
      ],
      "A priority queue is designed to return the next highest/lowest priority item efficiently.",
    ],
    [
      "What property distinguishes a set from a list?",
      [
        "A set stores unique elements according to its equality rules",
        "A set always preserves duplicates",
        "A list has no ordering",
        "A list only stores numbers",
      ],
      "A set represents unique membership; lists generally allow duplicate positions.",
    ],
    [
      "Which structure is best suited to represent parent-child hierarchy?",
      ["Tree", "Queue", "Flat scalar", "Hash collision"],
      "A tree naturally represents hierarchical parent-child relationships.",
    ],
  ],
};

for (const [sheet, rows] of Object.entries(otherSheets))
  rows.forEach(([content, choices, explanation], i) =>
    add(
      sheet,
      sheet,
      `${sheet} exercise ${i + 1}`,
      content,
      choices,
      explanation,
      "Easy",
    ),
  );

const algorithms: CatalogQuestionRow[] = [
  [
    "What is the time complexity of binary search on a sorted array of n elements?",
    ["O(log n)", "O(n)", "O(n log n)", "O(1)"],
    "Each comparison halves the remaining search interval, giving logarithmic time.",
  ],
  [
    "What is the worst-case time complexity of a standard comparison-based merge sort?",
    ["O(n log n)", "O(n²)", "O(log n)", "O(1)"],
    "Merge sort divides into logarithmic levels and merges O(n) work at each level.",
  ],
  [
    "Which algorithmic strategy solves a problem by making a locally optimal choice at each step?",
    [
      "Greedy method",
      "Exhaustive enumeration only",
      "Random sampling",
      "Hashing",
    ],
    "A greedy strategy chooses a locally optimal step; correctness needs a proof for the problem.",
  ],
  [
    "What is the worst-case time complexity of linear search through n values?",
    ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
    "In the worst case each of n elements is examined.",
  ],
  [
    "Which technique stores solutions to overlapping subproblems to avoid recomputation?",
    [
      "Dynamic programming/memoization",
      "Bubble sorting",
      "Linear probing only",
      "Binary encoding",
    ],
    "Memoization or tabulation saves overlapping subproblem results for reuse.",
  ],
];
algorithms.forEach(([content, choices, explanation], i) =>
  add(
    "Basic Algorithms",
    "Complexity and problem-solving",
    `Algorithm fundamentals ${i + 1}`,
    content,
    choices,
    explanation,
    "Medium",
  ),
);

module.exports = { fundamentalsQuestions: questions };
