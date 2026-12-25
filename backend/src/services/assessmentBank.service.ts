const SUBJECTS = [
  'DBMS',
  'Operating Systems',
  'Computer Networks',
  'OOP',
  'SQL',
  'System Design',
];

type AssessmentQuestion = {
  questionText: string;
  topic: string;
  difficulty: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

const BASE_QUESTION_BANK: Record<string, AssessmentQuestion[]> = {
  DBMS: [
    {
      questionText: 'Which ACID property guarantees that a committed transaction persists even after a power failure?',
      topic: 'Transactions & ACID',
      difficulty: 'Beginner',
      options: ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
      correctIndex: 3,
      explanation: 'Durability ensures committed changes are written to non-volatile storage (e.g., via write-ahead logging) and survive crashes.',
    },
    {
      questionText: 'What anomaly does the Serializable isolation level prevent that Repeatable Read (in standard SQL) may still allow?',
      topic: 'Concurrency & Isolation',
      difficulty: 'Intermediate',
      options: ['Dirty reads', 'Phantom reads', 'Lost updates on a single row', 'Uncommitted rollbacks'],
      correctIndex: 1,
      explanation: 'Standard Repeatable Read locks existing rows but may allow new rows matching a range predicate (phantom reads), which Serializable prevents.',
    },
    {
      questionText: 'Why are B+ Trees preferred over Hash Indexes for range queries in relational databases?',
      topic: 'Indexing & Storage',
      difficulty: 'Intermediate',
      options: [
        'Hash indexes cannot store duplicate keys',
        'B+ Trees maintain sorted order and linked leaf nodes for sequential range scans',
        'B+ Trees always require O(1) disk I/O',
        'Hash indexes do not support equality lookups',
      ],
      correctIndex: 1,
      explanation: 'B+ Trees keep keys sorted and link leaf pages together, making BETWEEN / > / < range scans efficient.',
    },
    {
      questionText: 'A relation is in BCNF if for every non-trivial functional dependency X -> Y:',
      topic: 'Normalization',
      difficulty: 'Advanced',
      options: ['Y is a prime attribute', 'X is a superkey', 'X has no partial dependencies', 'Y is transitively dependent on X'],
      correctIndex: 1,
      explanation: 'Boyce-Codd Normal Form (BCNF) requires the determinant X of every non-trivial functional dependency X -> Y to be a superkey.',
    },
  ],
  'Operating Systems': [
    {
      questionText: 'Which of the following is NOT one of the four Coffman conditions required for a deadlock?',
      topic: 'Deadlocks',
      difficulty: 'Beginner',
      options: ['Mutual Exclusion', 'Hold and Wait', 'Preemption', 'Circular Wait'],
      correctIndex: 2,
      explanation: 'Deadlock requires NO Preemption (resources cannot be forcibly taken away), along with Mutual Exclusion, Hold and Wait, and Circular Wait.',
    },
    {
      questionText: 'What is the primary purpose of the Translation Lookaside Buffer (TLB)?',
      topic: 'Virtual Memory',
      difficulty: 'Intermediate',
      options: [
        'Store swapped-out disk pages',
        'Cache recent virtual-to-physical page translations',
        'Schedule CPU threads across cores',
        'Encrypt kernel memory pages',
      ],
      correctIndex: 1,
      explanation: 'The TLB is a hardware cache inside the MMU that speeds up virtual address translation by caching recent page table entries.',
    },
    {
      questionText: 'What causes thrashing in a virtual memory system?',
      topic: 'Paging & Thrashing',
      difficulty: 'Intermediate',
      options: [
        'Too many free physical frames',
        'Working set of active processes exceeds available physical memory, causing constant page faults',
        'CPU clock speed exceeding bus speed',
        'Using preemptive round-robin scheduling',
      ],
      correctIndex: 1,
      explanation: 'When active processes need more frames than available, the OS spends most of its time swapping pages in and out instead of executing instructions.',
    },
    {
      questionText: 'Compared to processes, threads within the same process share:',
      topic: 'Processes & Threads',
      difficulty: 'Beginner',
      options: [
        'Separate virtual address spaces',
        'Code section, data section, and open file descriptors',
        'The same call stack and CPU registers',
        'Separate heap allocations',
      ],
      correctIndex: 1,
      explanation: 'Threads share the process address space (code, heap, open files) while maintaining their own registers and stack.',
    },
  ],
  'Computer Networks': [
    {
      questionText: 'Which mechanism does TCP use to prevent a fast sender from overwhelming a slow receiver buffer?',
      topic: 'TCP Flow & Congestion Control',
      difficulty: 'Intermediate',
      options: ['ARP', 'Sliding Window Flow Control', 'DNS caching', 'ICMP Redirect'],
      correctIndex: 1,
      explanation: 'TCP uses the receiver-advertised window (rwnd) in a sliding window mechanism for flow control.',
    },
    {
      questionText: 'At which OSI layer does an IP router primarily operate to forward packets between networks?',
      topic: 'OSI & Network Layer',
      difficulty: 'Beginner',
      options: ['Layer 1 (Physical)', 'Layer 2 (Data Link)', 'Layer 3 (Network)', 'Layer 4 (Transport)'],
      correctIndex: 2,
      explanation: 'Routers inspect Layer 3 IP headers and consult routing tables to forward packets across networks.',
    },
    {
      questionText: 'Why does HTTPS perform a TLS handshake before sending HTTP application data?',
      topic: 'TLS & Security',
      difficulty: 'Intermediate',
      options: [
        'To compress HTML responses',
        'To authenticate the server and negotiate symmetric session keys',
        'To bypass TCP three-way handshake',
        'To assign a new IP address to the client',
      ],
      correctIndex: 1,
      explanation: 'The TLS handshake verifies server identity (via certificates) and securely establishes shared symmetric keys for encrypted communication.',
    },
    {
      questionText: 'What is the role of the DNS AAAA record?',
      topic: 'DNS',
      difficulty: 'Beginner',
      options: [
        'Maps a domain name to an IPv4 address',
        'Maps a domain name to an IPv6 address',
        'Specifies the mail exchange server',
        'Aliases one domain to another',
      ],
      correctIndex: 1,
      explanation: 'An A record maps to IPv4, whereas an AAAA record maps a hostname to a 128-bit IPv6 address.',
    },
  ],
  OOP: [
    {
      questionText: 'Which SOLID principle states that subtypes must be substitutable for their base types without altering correctness?',
      topic: 'SOLID Principles',
      difficulty: 'Intermediate',
      options: [
        'Single Responsibility Principle',
        'Open/Closed Principle',
        'Liskov Substitution Principle',
        'Dependency Inversion Principle',
      ],
      correctIndex: 2,
      explanation: 'Liskov Substitution Principle (LSP) requires derived classes to honor the behavioral contracts of their base classes.',
    },
    {
      questionText: 'What is the key difference between composition and inheritance?',
      topic: 'Composition vs Inheritance',
      difficulty: 'Beginner',
      options: [
        'Composition models "is-a" while inheritance models "has-a"',
        'Composition models "has-a" and favors loose coupling at runtime',
        'Inheritance prevents polymorphism',
        'Composition cannot reuse behavior',
      ],
      correctIndex: 1,
      explanation: 'Composition ("has-a") delegates behavior to collaborating objects, avoiding fragile base-class hierarchies.',
    },
    {
      questionText: 'In dynamic (runtime) polymorphism, how is the target method implementation resolved?',
      topic: 'Polymorphism',
      difficulty: 'Intermediate',
      options: [
        'At compile time based on variable declaration type',
        'At runtime based on the actual object instance (e.g., via vtable)',
        'By preprocessor macros',
        'Only for static methods',
      ],
      correctIndex: 1,
      explanation: 'Overridden virtual methods are dispatched at runtime according to the concrete instance type.',
    },
    {
      questionText: 'Which design pattern ensures a class has only one instance and provides a global access point to it?',
      topic: 'Design Patterns',
      difficulty: 'Beginner',
      options: ['Factory Method', 'Observer', 'Singleton', 'Decorator'],
      correctIndex: 2,
      explanation: 'The Singleton pattern restricts instantiation to a single shared instance.',
    },
  ],
  SQL: [
    {
      questionText: 'Which SQL clause filters groups AFTER aggregation has been performed?',
      topic: 'Aggregation & Filtering',
      difficulty: 'Beginner',
      options: ['WHERE', 'HAVING', 'GROUP BY', 'ORDER BY'],
      correctIndex: 1,
      explanation: 'WHERE filters individual rows before grouping, whereas HAVING filters grouped rows after GROUP BY.',
    },
    {
      questionText: 'What is the difference between RANK() and DENSE_RANK() when two rows tie for 1st place?',
      topic: 'Window Functions',
      difficulty: 'Intermediate',
      options: [
        'RANK() assigns 1, 1, 3 while DENSE_RANK() assigns 1, 1, 2',
        'RANK() assigns 1, 2, 3 while DENSE_RANK() assigns 1, 1, 3',
        'DENSE_RANK() cannot be used with PARTITION BY',
        'They return identical results',
      ],
      correctIndex: 0,
      explanation: 'RANK() leaves gaps after ties (1, 1, 3), while DENSE_RANK() produces consecutive ranks (1, 1, 2).',
    },
    {
      questionText: 'In a LEFT JOIN between table A and table B, what happens to rows in A with no matching row in B?',
      topic: 'Joins',
      difficulty: 'Beginner',
      options: [
        'They are excluded from the result',
        'They are retained with NULL values for B columns',
        'They cause a runtime error',
        'They are duplicated',
      ],
      correctIndex: 1,
      explanation: 'LEFT JOIN preserves all rows from the left table and fills unmatched right-table columns with NULL.',
    },
    {
      questionText: 'Why can a non-SARGable predicate like WHERE YEAR(created_at) = 2025 hurt query performance?',
      topic: 'Query Optimization',
      difficulty: 'Advanced',
      options: [
        'SQL does not support YEAR()',
        'Applying a function to an indexed column often prevents an index range seek',
        'It forces a Cartesian join',
        'It locks the entire database',
      ],
      correctIndex: 1,
      explanation: 'Wrapping the indexed column in a function prevents the optimizer from using a B-Tree index seek; a range predicate (>= and <) is SARGable.',
    },
  ],
  'System Design': [
    {
      questionText: 'According to the CAP theorem, during a network partition a distributed data store must choose between:',
      topic: 'Distributed Systems & CAP',
      difficulty: 'Intermediate',
      options: [
        'Caching and Indexing',
        'Consistency and Availability',
        'Latency and Throughput',
        'Sharding and Replication',
      ],
      correctIndex: 1,
      explanation: 'When a network partition (P) occurs, a distributed system must trade off linearizable Consistency (C) against Availability (A).',
    },
    {
      questionText: 'Why is Consistent Hashing used in distributed caches and sharded databases?',
      topic: 'Sharding & Consistent Hashing',
      difficulty: 'Intermediate',
      options: [
        'To encrypt cache keys with SHA-256',
        'To minimize key remapping when nodes are added or removed',
        'To eliminate the need for replication',
        'To guarantee zero cache misses',
      ],
      correctIndex: 1,
      explanation: 'Consistent hashing maps nodes and keys onto a hash ring so adding/removing a node only moves ~1/N of the keys.',
    },
    {
      questionText: 'Which caching strategy writes data to the cache and the backing database synchronously before acknowledging the client?',
      topic: 'Caching Strategies',
      difficulty: 'Intermediate',
      options: ['Write-back (Write-behind)', 'Write-through', 'Cache-aside lazy load', 'Read-through'],
      correctIndex: 1,
      explanation: 'Write-through updates both cache and database synchronously, trading higher write latency for strong cache-DB consistency.',
    },
    {
      questionText: 'What is the primary benefit of placing a message queue (e.g., Kafka/RabbitMQ) between an API service and a heavy worker?',
      topic: 'Asynchronous Processing',
      difficulty: 'Beginner',
      options: [
        'Eliminates all network latency',
        'Decouples producers from consumers and buffers traffic spikes (load leveling)',
        'Replaces the primary database',
        'Guarantees synchronous responses in <1ms',
      ],
      correctIndex: 1,
      explanation: 'Queues decouple services, absorb burst traffic, and allow workers to process tasks asynchronously at a sustainable rate.',
    },
  ],
};

const QUESTION_BANK_EXTENSIONS: Record<string, AssessmentQuestion[]> = {
  DBMS: [
    { questionText: 'Which database constraint prevents duplicate values in a column?', topic: 'Constraints', difficulty: 'Beginner', options: ['CHECK', 'UNIQUE', 'FOREIGN KEY', 'DEFAULT'], correctIndex: 1, explanation: 'UNIQUE ensures that no two rows contain the same value for the constrained column.' },
    { questionText: 'What is the purpose of a database view?', topic: 'Views', difficulty: 'Beginner', options: ['Store a physical copy of every row', 'Expose a saved query as a virtual table', 'Encrypt all table data', 'Replace the query optimizer'], correctIndex: 1, explanation: 'A view is a named query that presents a virtual table without duplicating the underlying data.' },
    { questionText: 'Which lock mode permits concurrent readers but blocks writers?', topic: 'Concurrency & Isolation', difficulty: 'Intermediate', options: ['Shared lock', 'Exclusive lock', 'Intent-none lock', 'Schema lock'], correctIndex: 0, explanation: 'Shared locks allow concurrent reads while preventing incompatible write locks.' },
    { questionText: 'What is the primary goal of write-ahead logging?', topic: 'Recovery', difficulty: 'Advanced', options: ['Reduce table size', 'Record changes before data pages are flushed for crash recovery', 'Avoid all locks', 'Normalize every relation'], correctIndex: 1, explanation: 'Write-ahead logging records redo/undo information before data pages are written, enabling reliable crash recovery.' },
  ],
  'Operating Systems': [
    { questionText: 'Which scheduling algorithm can cause starvation for long jobs?', topic: 'CPU Scheduling', difficulty: 'Beginner', options: ['Round Robin', 'Shortest Job First', 'FCFS', 'Priority scheduling'], correctIndex: 3, explanation: 'Strict priority scheduling can indefinitely postpone low-priority jobs when higher-priority work keeps arriving.' },
    { questionText: 'What is a semaphore used for?', topic: 'Synchronization', difficulty: 'Beginner', options: ['Compress process memory', 'Coordinate access to shared resources', 'Allocate disk blocks', 'Translate virtual addresses'], correctIndex: 1, explanation: 'Semaphores provide synchronization primitives for mutual exclusion and condition coordination.' },
    { questionText: 'Which page replacement policy is optimal but impossible to implement exactly in practice?', topic: 'Paging & Thrashing', difficulty: 'Intermediate', options: ['FIFO', 'LRU', 'Optimal (Belady)', 'Clock'], correctIndex: 2, explanation: 'The Optimal policy evicts the page needed furthest in the future, but this requires knowledge of future accesses.' },
    { questionText: 'What does a copy-on-write fork optimize?', topic: 'Processes & Threads', difficulty: 'Advanced', options: ['Network packet routing', 'Avoid copying address space until a process writes', 'Eliminate context switches', 'Increase disk cache size'], correctIndex: 1, explanation: 'Copy-on-write shares pages after fork and copies only pages that a process modifies.' },
  ],
  'Computer Networks': [
    { questionText: 'Which protocol resolves an IP address to a MAC address on a local network?', topic: 'ARP', difficulty: 'Beginner', options: ['ARP', 'DNS', 'DHCP', 'ICMP'], correctIndex: 0, explanation: 'ARP maps an IPv4 address to the corresponding link-layer MAC address.' },
    { questionText: 'What is the purpose of DHCP?', topic: 'Addressing', difficulty: 'Beginner', options: ['Assign network configuration dynamically', 'Encrypt application traffic', 'Resolve domain names', 'Route packets between autonomous systems'], correctIndex: 0, explanation: 'DHCP dynamically assigns addresses, subnet masks, gateways, and DNS configuration.' },
    { questionText: 'Which TCP feature helps a sender adapt to network congestion?', topic: 'TCP Flow & Congestion Control', difficulty: 'Intermediate', options: ['Congestion window', 'ARP cache', 'DNS TTL', 'MAC flooding'], correctIndex: 0, explanation: 'TCP congestion control adjusts the congestion window based on packet loss and acknowledgements.' },
    { questionText: 'What is a key benefit of QUIC over TCP for web traffic?', topic: 'Transport Protocols', difficulty: 'Advanced', options: ['No encryption', 'Independent stream loss recovery without head-of-line blocking', 'Layer 2 forwarding', 'A fixed IP address'], correctIndex: 1, explanation: 'QUIC multiplexes streams over UDP and isolates packet loss so one stream does not block unrelated streams.' },
  ],
  OOP: [
    { questionText: 'Which OOP concept hides internal state and exposes behavior through a public interface?', topic: 'Encapsulation', difficulty: 'Beginner', options: ['Abstraction', 'Encapsulation', 'Inheritance', 'Overloading'], correctIndex: 1, explanation: 'Encapsulation keeps data and implementation details private while exposing controlled operations.' },
    { questionText: 'What is method overloading?', topic: 'Polymorphism', difficulty: 'Beginner', options: ['Multiple methods with the same name and different parameters', 'A method calling itself', 'Replacing a base method at runtime', 'A private helper method'], correctIndex: 0, explanation: 'Overloading defines multiple methods with the same name but different parameter signatures.' },
    { questionText: 'Which principle favors programming to interfaces rather than concrete classes?', topic: 'SOLID Principles', difficulty: 'Intermediate', options: ['Dependency Inversion', 'Single Responsibility', 'Open/Closed', 'Interface Segregation'], correctIndex: 0, explanation: 'Dependency Inversion encourages high-level modules to depend on abstractions instead of implementations.' },
    { questionText: 'Which pattern is best for adding behavior without changing an object class?', topic: 'Design Patterns', difficulty: 'Advanced', options: ['Decorator', 'Singleton', 'Builder', 'Template Method'], correctIndex: 0, explanation: 'Decorator wraps an object and adds responsibilities dynamically while preserving its interface.' },
  ],
  SQL: [
    { questionText: 'Which join returns only rows that have matches in both tables?', topic: 'Joins', difficulty: 'Beginner', options: ['INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL OUTER JOIN'], correctIndex: 0, explanation: 'INNER JOIN returns rows for which the join predicate matches in both tables.' },
    { questionText: 'Which clause sorts query results?', topic: 'Query Basics', difficulty: 'Beginner', options: ['ORDER BY', 'GROUP BY', 'HAVING', 'LIMIT'], correctIndex: 0, explanation: 'ORDER BY controls the ordering of rows in the final result.' },
    { questionText: 'What does an index primarily optimize?', topic: 'Query Optimization', difficulty: 'Intermediate', options: ['Data type validation', 'Lookup and range scan speed', 'Storage encryption', 'Transaction rollback'], correctIndex: 1, explanation: 'Indexes provide faster lookup and ordered range scans at the cost of additional storage and write overhead.' },
    { questionText: 'Why might a query with OR predicates fail to use one composite index efficiently?', topic: 'Query Optimization', difficulty: 'Advanced', options: ['The database always scans all rows', 'Each OR branch may require a separate access path', 'OR is invalid SQL', 'Indexes only work with GROUP BY'], correctIndex: 1, explanation: 'OR predicates can force separate index probes or a broad scan unless the optimizer can combine access paths.' },
  ],
  'System Design': [
    { questionText: 'What is the main purpose of a load balancer?', topic: 'Load Balancing', difficulty: 'Beginner', options: ['Distribute traffic across healthy instances', 'Store every database row', 'Compile application code', 'Replace DNS'], correctIndex: 0, explanation: 'A load balancer spreads requests across available service instances and removes unhealthy targets.' },
    { questionText: 'Which approach reduces database load by storing frequently accessed responses?', topic: 'Caching Strategies', difficulty: 'Beginner', options: ['Caching', 'Normalization', 'Vertical partitioning', 'Full-table scan'], correctIndex: 0, explanation: 'Caching keeps frequently requested values close to the caller and avoids repeated expensive database reads.' },
    { questionText: 'What is a key advantage of database sharding?', topic: 'Sharding & Consistent Hashing', difficulty: 'Intermediate', options: ['It always guarantees ACID across shards', 'It distributes data and write load across multiple nodes', 'It removes network latency', 'It prevents all failures'], correctIndex: 1, explanation: 'Sharding partitions data across nodes, allowing write and storage load to scale horizontally.' },
    { questionText: 'What should a system use for exactly-once processing semantics?', topic: 'Asynchronous Processing', difficulty: 'Advanced', options: ['Retries alone', 'Idempotency keys and transactional outbox/inbox patterns', 'A larger cache', 'A single oversized server'], correctIndex: 1, explanation: 'Exactly-once behavior is typically achieved with idempotency and transactional state transitions rather than retries alone.' },
  ],
};

const QUESTION_BANK: Record<string, AssessmentQuestion[]> = Object.fromEntries(
  Object.keys(BASE_QUESTION_BANK).map((subject) => [
    subject,
    [...BASE_QUESTION_BANK[subject], ...(QUESTION_BANK_EXTENSIONS[subject] || [])],
  ]),
) as Record<string, AssessmentQuestion[]>;

function shuffle(items: AssessmentQuestion[]): AssessmentQuestion[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function selectQuestions({ subject, difficulty = 'Intermediate', topics = [], count = 4 }: {
  subject: string;
  difficulty?: string;
  topics?: string[];
  count?: number;
}): AssessmentQuestion[] {
  let pool = QUESTION_BANK[subject] || [];
  if (Array.isArray(topics) && topics.length) {
    const topicSet = new Set(topics);
    pool = pool.filter((q) => topicSet.has(q.topic));
  }
  const matching = shuffle(pool.filter((q) => q.difficulty === difficulty));
  const rest = shuffle(pool.filter((q) => q.difficulty !== difficulty));
  return [...matching, ...rest].slice(0, Math.min(count, pool.length));
}

function validateQuestionBank() {
  const issues: Array<{ subject: string; topic: string; type: string; questionText: string }> = [];
  const duplicates = new Set<string>();
  for (const [subject, pool] of Object.entries(QUESTION_BANK)) {
    const seen = new Map<string, AssessmentQuestion>();
    for (const question of pool) {
      const normalized = question.questionText.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const prior = seen.get(normalized);
      if (prior) {
        if (!duplicates.has(`${subject}:${normalized}`)) {
          issues.push({ subject, topic: question.topic, type: 'duplicate_question', questionText: question.questionText });
          duplicates.add(`${subject}:${normalized}`);
        }
      } else {
        seen.set(normalized, question);
      }
      if (!Number.isInteger(question.correctIndex)
        || question.correctIndex < 0
        || question.correctIndex >= question.options.length) {
        issues.push({ subject, topic: question.topic, type: 'invalid_answer_key', questionText: question.questionText });
      }
      if (!question.explanation?.trim() || question.options.length < 2) {
        issues.push({ subject, topic: question.topic, type: 'insufficient_question_metadata', questionText: question.questionText });
      }
    }
  }
  return { valid: issues.length === 0, issueCount: issues.length, issues };
}

module.exports = {
  SUBJECTS,
  QUESTION_BANK,
  selectQuestions,
  validateQuestionBank,
};
