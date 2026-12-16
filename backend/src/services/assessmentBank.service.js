const SUBJECTS = [
  'DBMS',
  'Operating Systems',
  'Computer Networks',
  'OOP',
  'SQL',
  'System Design',
];

const QUESTION_BANK = {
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

function selectQuestions({ subject, difficulty = 'Intermediate', count = 4 }) {
  const pool = QUESTION_BANK[subject] || [];
  const matching = pool.filter((q) => q.difficulty === difficulty);
  const rest = pool.filter((q) => q.difficulty !== difficulty);
  return [...matching, ...rest].slice(0, Math.min(count, pool.length));
}

module.exports = {
  SUBJECTS,
  QUESTION_BANK,
  selectQuestions,
};
