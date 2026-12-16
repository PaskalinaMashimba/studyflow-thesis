import bcrypt from 'bcryptjs';
import { runMigrations } from './migrate.js';
import { pool, query } from './pool.js';

async function seed() {
  await runMigrations();

  // Check if demo student already exists
  const existing = await query('SELECT id FROM users WHERE email = $1', ['student@studyflow.edu']);
  if (existing.rows.length > 0) {
    console.log('[Seed] Demo data already exists — skipping duplicate insert.');
    return;
  }

  const studentHash = await bcrypt.hash('StudyFlow2026!', 12);
  const peerHash = await bcrypt.hash('StudyFlow2026!', 12);
  const adminHash = await bcrypt.hash('AdminFlow2026!', 12);

  const studentRes = await query<{ id: string }>(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ('Paskalina Mashimba', 'student@studyflow.edu', $1, 'student')
     RETURNING id`,
    [studentHash]
  );
  const peerRes = await query<{ id: string }>(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ('Tomasz Kowalski', 'peer@studyflow.edu', $1, 'student')
     RETURNING id`,
    [peerHash]
  );
  await query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ('System Administrator', 'admin@studyflow.edu', $1, 'admin')`,
    [adminHash]
  );

  const studentId = Number(studentRes.rows[0].id);
  const peerId = Number(peerRes.rows[0].id);

  // Create 3 realistic Computer Science course workspaces
  const dbCourse = (
    await query<{ id: string }>(
      `INSERT INTO courses (user_id, name, code, semester, description, color)
       VALUES ($1, 'Relational Database Systems', 'CS-304', '2026/27 Winter',
               'Relational algebra, SQL normalization (1NF-BCNF), indexing, query planning, and ACID transactions in PostgreSQL.',
               '#1B2A4A')
       RETURNING id`,
      [studentId]
    )
  ).rows[0];

  const netCourse = (
    await query<{ id: string }>(
      `INSERT INTO courses (user_id, name, code, semester, description, color)
       VALUES ($1, 'Computer Networks & Security', 'CS-312', '2026/27 Winter',
               'TCP/IP protocol stack, HTTP/TLS transport security, routing algorithms, DNS, and web application threat mitigation.',
               '#1E6B52')
       RETURNING id`,
      [studentId]
    )
  ).rows[0];

  const osCourse = (
    await query<{ id: string }>(
      `INSERT INTO courses (user_id, name, code, semester, description, color)
       VALUES ($1, 'Operating Systems Architecture', 'CS-208', '2026/27 Winter',
               'Process scheduling, thread synchronization, deadlocks, virtual memory paging, and POSIX file systems.',
               '#B8551C')
       RETURNING id`,
      [studentId]
    )
  ).rows[0];

  const dbCourseId = Number(dbCourse.id);
  const netCourseId = Number(netCourse.id);
  const osCourseId = Number(osCourse.id);

  // Materials with explicit teacher attribution (Slide 9)
  const dbText = `Relational Normalization and Indexing in PostgreSQL

Database normalization is a systematic decomposition process that reduces data redundancy and prevents update, insertion, and deletion anomalies. First Normal Form (1NF) requires every column to hold atomic values and eliminates repeating groups. Second Normal Form (2NF) removes partial dependencies on composite primary keys. Third Normal Form (3NF) eliminates transitive dependencies so every non-key attribute depends only on the primary key. Boyce-Codd Normal Form (BCNF) strengthens 3NF by requiring every determinant to be a candidate key.

B-Tree indexes are the default indexing structure in PostgreSQL. They keep keys sorted in a balanced tree hierarchy, enabling logarithmic O(log n) lookup time for equality predicates, range scans, and ORDER BY clauses. Foreign key columns are not indexed automatically in PostgreSQL; explicitly adding B-Tree indexes on foreign key columns dramatically speeds up JOIN operations and ON DELETE CASCADE checks.

ACID transactions guarantee reliable concurrent execution. Atomicity ensures an all-or-nothing commit via Write-Ahead Logging (WAL). Consistency preserves schema constraints and invariants. Isolation controls visibility of concurrent changes using Multi-Version Concurrency Control (MVCC), preventing readers from blocking writers. Durability ensures committed transactions survive crashes once WAL records are flushed to persistent storage.`;

  const dbMat = (
    await query<{ id: string }>(
      `INSERT INTO materials
         (user_id, course_id, title, author_name, source_reference, file_name,
          file_mime_type, file_size_bytes, page_count, word_count, extracted_text)
       VALUES ($1, $2, 'Lecture 04: Normalization, B-Tree Indexes & ACID Transactions',
               'dr inż. Marek Nowak', 'CS-304 Database Systems — Week 4 Lecture Notes',
               'CS304_Lecture04_Normalization_Indexing.pdf', 'application/pdf', 284120, 14, 198, $3)
       RETURNING id`,
      [studentId, dbCourseId, dbText]
    )
  ).rows[0];
  const dbMatId = Number(dbMat.id);

  const netText = `Transport Layer Protocols and HTTPS Security

The Transmission Control Protocol (TCP) provides reliable, ordered, byte-stream delivery over IP using a three-way handshake (SYN, SYN-ACK, ACK), sequence numbers, cumulative acknowledgments, sliding-window flow control, and congestion control algorithms such as Reno and CUBIC. In contrast, the User Datagram Protocol (UDP) is connectionless and adds minimal header overhead, making it suitable for DNS lookups, real-time media streaming, and QUIC transport.

Transport Layer Security (TLS 1.3) secures HTTP traffic by providing confidentiality, integrity, and server authentication. TLS 1.3 completes its cryptographic handshake in a single round-trip (1-RTT) using ephemeral Diffie-Hellman key exchange (ECDHE), which guarantees forward secrecy even if the server's long-term private key is later compromised. Certificate Authorities sign X.509 certificates to bind domain names to public keys.

REST API authentication frequently relies on signed JSON Web Tokens (JWT) sent in the Authorization Bearer header over HTTPS, combined with bcrypt or Argon2 password hashing on the backend server. Secrets such as database URLs and third-party AI API keys must always remain in server-side environment variables and never be bundled into frontend JavaScript code.`;

  const netMat = (
    await query<{ id: string }>(
      `INSERT INTO materials
         (user_id, course_id, title, author_name, source_reference, file_name,
          file_mime_type, file_size_bytes, page_count, word_count, extracted_text)
       VALUES ($1, $2, 'Lecture 06: TCP/UDP Transport & TLS 1.3 Web Security',
               'dr inż. Anna Zielińska', 'CS-312 Computer Networks — Week 6 Slides',
               'CS312_Lecture06_TCP_TLS_Security.pdf', 'application/pdf', 412900, 19, 187, $3)
       RETURNING id`,
      [studentId, netCourseId, netText]
    )
  ).rows[0];
  const netMatId = Number(netMat.id);

  const osText = `CPU Scheduling, Synchronization, and Virtual Memory

Operating systems multiplex CPU cores across runnable processes using scheduling policies. Shortest Job First (SJF) minimizes average waiting time but risks starvation of long tasks. Round-Robin (RR) assigns each process a fixed time quantum to guarantee interactive responsiveness. Multi-Level Feedback Queues (MLFQ) dynamically adjust process priorities based on observed CPU burst history.

Concurrent threads sharing memory require synchronization primitives such as mutexes, semaphores, and condition variables to prevent race conditions. A deadlock occurs only when four Coffman conditions hold simultaneously: mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any single condition prevents deadlocks structurally.

Virtual memory separates a process's logical address space from physical RAM using fixed-size pages and page tables accelerated by the Translation Lookaside Buffer (TLB). When a referenced page is absent from RAM, a page fault traps to the kernel, which loads the page from secondary storage and may evict a victim frame using approximations of Least Recently Used (LRU) such as the Clock algorithm.`;

  const osMat = (
    await query<{ id: string }>(
      `INSERT INTO materials
         (user_id, course_id, title, author_name, source_reference, file_name,
          file_mime_type, file_size_bytes, page_count, word_count, extracted_text)
       VALUES ($1, $2, 'Lecture 03: Process Scheduling, Deadlocks & Virtual Memory',
               'prof. dr hab. Piotr Wiśniewski', 'CS-208 Operating Systems — Chapter 3 Handout',
               'CS208_Lecture03_Scheduling_Memory.pdf', 'application/pdf', 351040, 16, 174, $3)
       RETURNING id`,
      [studentId, osCourseId, osText]
    )
  ).rows[0];
  const osMatId = Number(osMat.id);

  // Seed structured summaries for Database and Networks
  await query(
    `INSERT INTO summaries
       (material_id, user_id, title, overview, key_concepts, sections, study_tips, provider, model_name, chunk_count, processing_ms)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, 'gemini', 'gemini-4-hydrogen', 1, 1420)`,
    [
      dbMatId,
      studentId,
      'Study Summary: Normalization, B-Tree Indexes & ACID Transactions',
      'This lecture covers relational schema normalization from 1NF through BCNF to eliminate redundancy and anomalies, explains how PostgreSQL B-Tree indexes accelerate lookups and foreign-key cascades, and details how WAL and MVCC enforce ACID transaction guarantees.',
      JSON.stringify([
        { term: '3NF & BCNF', definition: 'Eliminates transitive dependencies (3NF) and requires every determinant to be a candidate key (BCNF).' },
        { term: 'B-Tree Index', definition: 'Balanced sorted index supporting O(log n) equality, range, and ORDER BY queries; should be added manually to foreign keys.' },
        { term: 'MVCC', definition: 'Multi-Version Concurrency Control allows readers and writers to execute concurrently without blocking each other.' },
        { term: 'Write-Ahead Logging (WAL)', definition: 'Flushes transaction changes to an append-only log before data pages to ensure Atomicity and Durability.' },
      ]),
      JSON.stringify([
        {
          heading: 'Relational Normalization Ladder',
          bullets: [
            '1NF enforces atomic cell values and eliminates repeating columns.',
            '2NF removes partial dependencies on composite keys; 3NF removes transitive dependencies.',
            'BCNF requires every functional dependency determinant to be a candidate key.',
          ],
        },
        {
          heading: 'Indexing & ACID Concurrency',
          bullets: [
            'PostgreSQL does not auto-index foreign keys — indexing them speeds up JOINs and ON DELETE CASCADE.',
            'ACID guarantees rely on WAL for durability/atomicity and MVCC snapshots for isolation.',
          ],
        },
      ]),
      JSON.stringify([
        'Practice decomposing a sample unnormalized invoice table step-by-step from 1NF to BCNF.',
        'Compare EXPLAIN ANALYZE plans with and without a foreign-key B-Tree index in PostgreSQL.',
        'Be ready to distinguish Isolation (MVCC) from Durability (WAL) in exam questions.',
      ]),
    ]
  );

  await query(
    `INSERT INTO summaries
       (material_id, user_id, title, overview, key_concepts, sections, study_tips, provider, model_name, chunk_count, processing_ms)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, 'gemini', 'gemini-4-hydrogen', 1, 1290)`,
    [
      netMatId,
      studentId,
      'Study Summary: TCP/UDP Transport & TLS 1.3 Web Security',
      'Contrasts reliable connection-oriented TCP against lightweight connectionless UDP, explains TLS 1.3 1-RTT forward-secret handshakes, and summarizes secure REST API authentication with JWT and server-side secret management.',
      JSON.stringify([
        { term: 'TCP 3-Way Handshake', definition: 'Establishes a synchronized connection via SYN, SYN-ACK, and ACK packets.' },
        { term: 'TLS 1.3 Forward Secrecy', definition: 'Uses ephemeral Diffie-Hellman (ECDHE) in 1-RTT so past traffic stays safe if the long-term key leaks.' },
        { term: 'JWT Bearer Auth', definition: 'Signed token sent in Authorization headers over HTTPS for stateless REST authentication.' },
      ]),
      JSON.stringify([
        {
          heading: 'Transport Layer Trade-offs',
          bullets: [
            'TCP ensures ordered delivery, flow control, and congestion control (CUBIC/Reno).',
            'UDP minimizes latency and header overhead for DNS, streaming, and QUIC.',
          ],
        },
        {
          heading: 'Web & API Security',
          bullets: [
            'TLS 1.3 removes legacy ciphers and completes key negotiation in a single round-trip.',
            'Password hashes (bcrypt/Argon2) and AI API keys must remain exclusively on the backend.',
          ],
        },
      ]),
      JSON.stringify([
        'Draw the TCP 3-way handshake alongside the TLS 1.3 1-RTT handshake to compare round-trips.',
        'Review why exposing API keys in frontend bundles is a critical vulnerability.',
      ]),
    ]
  );

  // Seed Quizzes & Questions
  const dbQuiz = (
    await query<{ id: string }>(
      `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
       VALUES ($1, $2, $3, 'Normalization, Indexing & ACID Mastery Check',
               'Core PostgreSQL architecture and relational design questions.', 'ai', 'gemini', 'medium')
       RETURNING id`,
      [studentId, dbCourseId, dbMatId]
    )
  ).rows[0];
  const dbQuizId = Number(dbQuiz.id);

  const dbQuestions = [
    {
      topic: 'Normalization',
      prompt: 'Which normal form specifically eliminates transitive dependencies of non-key attributes on the primary key?',
      options: ['First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Unnormalized Form'],
      correct: 2,
      explanation: '3NF ensures that every non-key attribute depends directly on the primary key and not transitively through another non-key attribute.',
    },
    {
      topic: 'Indexing',
      prompt: 'Why is it a PostgreSQL best practice to explicitly create a B-Tree index on foreign key columns?',
      options: [
        'PostgreSQL forbids foreign keys without indexes',
        'PostgreSQL does not auto-index foreign keys, so indexing accelerates JOINs and ON DELETE CASCADE',
        'Indexes compress text columns by 90%',
        'Foreign keys only work with hash indexes',
      ],
      correct: 1,
      explanation: 'Unlike primary keys, PostgreSQL does not automatically create indexes on foreign key columns, causing sequential scans during joins and cascading deletes.',
    },
    {
      topic: 'ACID & MVCC',
      prompt: 'How does PostgreSQL Multi-Version Concurrency Control (MVCC) improve read/write concurrency?',
      options: [
        'It locks the entire database during every SELECT query',
        'It disables Write-Ahead Logging for read queries',
        'It maintains row versions so readers do not block writers and writers do not block readers',
        'It stores all tables exclusively in RAM',
      ],
      correct: 2,
      explanation: 'MVCC gives each transaction a consistent snapshot of row versions, avoiding read-write lock contention.',
    },
    {
      topic: 'ACID & MVCC',
      prompt: 'Which PostgreSQL mechanism primarily guarantees Atomicity and Durability across system crashes?',
      options: ['Write-Ahead Logging (WAL)', 'Query Planner Statistics', 'Trigger Functions', 'Materialized Views'],
      correct: 0,
      explanation: 'WAL writes sequential log records to durable storage before dirty data pages are flushed, enabling crash recovery.',
    },
    {
      topic: 'Normalization',
      prompt: 'What additional constraint does Boyce-Codd Normal Form (BCNF) impose beyond 3NF?',
      options: [
        'Every column must be an integer',
        'Every determinant in a functional dependency must be a candidate key',
        'Tables may have at most three columns',
        'Foreign keys must allow NULL values',
      ],
      correct: 1,
      explanation: 'BCNF removes anomalies from overlapping candidate keys by requiring every determinant to be a candidate key.',
    },
  ];

  const dbQIds: number[] = [];
  for (let i = 0; i < dbQuestions.length; i++) {
    const q = dbQuestions[i];
    const r = await query<{ id: string }>(
      `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7) RETURNING id`,
      [dbQuizId, i + 1, q.topic, q.prompt, JSON.stringify(q.options), q.correct, q.explanation]
    );
    dbQIds.push(Number(r.rows[0].id));
  }

  const netQuiz = (
    await query<{ id: string }>(
      `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
       VALUES ($1, $2, $3, 'TCP/UDP & TLS 1.3 Security Assessment',
               'Transport protocols, TLS 1.3 handshakes, and REST API security.', 'ai', 'gemini', 'medium')
       RETURNING id`,
      [studentId, netCourseId, netMatId]
    )
  ).rows[0];
  const netQuizId = Number(netQuiz.id);

  const netQuestions = [
    {
      topic: 'TLS 1.3 Security',
      prompt: 'How does TLS 1.3 guarantee forward secrecy for HTTPS connections?',
      options: [
        'By reusing a static RSA session key for 30 days',
        'By using ephemeral Diffie-Hellman (ECDHE) key exchange per session',
        'By sending passwords in Base64 over HTTP',
        'By disabling X.509 certificate verification',
      ],
      correct: 1,
      explanation: 'ECDHE generates temporary per-session keys so compromising the server private key later cannot decrypt past recordings.',
    },
    {
      topic: 'TCP Transport',
      prompt: 'Which packet sequence establishes a standard TCP connection?',
      options: ['ACK -> FIN -> RST', 'SYN -> SYN-ACK -> ACK', 'GET -> 200 OK -> ACK', 'HELLO -> KEY -> DONE'],
      correct: 1,
      explanation: 'TCP uses the three-way handshake (SYN, SYN-ACK, ACK) to synchronize sequence numbers between client and server.',
    },
    {
      topic: 'API Security',
      prompt: 'Where should third-party AI API keys (such as GEMINI_API_KEY) be stored in a web application?',
      options: [
        'In frontend React state for faster requests',
        'Committed to public GitHub repositories',
        'Exclusively in backend server environment variables',
        'Inside browser localStorage',
      ],
      correct: 2,
      explanation: 'Keeping API keys exclusively on the backend prevents credential theft and unauthorized billing abuse.',
    },
    {
      topic: 'UDP & QUIC',
      prompt: 'Why is UDP preferred over TCP for DNS lookups and QUIC transport?',
      options: [
        'UDP automatically encrypts all payloads',
        'UDP is connectionless with minimal header and handshake overhead',
        'UDP guarantees strict in-order delivery of every datagram',
        'UDP prevents IP packet fragmentation completely',
      ],
      correct: 1,
      explanation: 'UDP avoids connection setup latency and head-of-line blocking, letting higher layers like QUIC manage reliability.',
    },
  ];

  const netQIds: number[] = [];
  for (let i = 0; i < netQuestions.length; i++) {
    const q = netQuestions[i];
    const r = await query<{ id: string }>(
      `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7) RETURNING id`,
      [netQuizId, i + 1, q.topic, q.prompt, JSON.stringify(q.options), q.correct, q.explanation]
    );
    netQIds.push(Number(r.rows[0].id));
  }

  const osQuiz = (
    await query<{ id: string }>(
      `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
       VALUES ($1, $2, $3, 'Scheduling, Deadlocks & Paging Practice',
               'Self-check on Coffman deadlock conditions and virtual memory.', 'manual', 'manual', 'medium')
       RETURNING id`,
      [studentId, osCourseId, osMatId]
    )
  ).rows[0];
  const osQuizId = Number(osQuiz.id);

  const osQuestions = [
    {
      topic: 'Deadlocks',
      prompt: 'Which of the following is NOT one of the four Coffman conditions required for a deadlock?',
      options: ['Mutual exclusion', 'Hold and wait', 'Round-robin preemption', 'Circular wait'],
      correct: 2,
      explanation: 'The four Coffman conditions are mutual exclusion, hold and wait, no preemption, and circular wait.',
    },
    {
      topic: 'Virtual Memory',
      prompt: 'What hardware cache accelerates virtual-to-physical page number translation?',
      options: ['Translation Lookaside Buffer (TLB)', 'Arithmetic Logic Unit (ALU)', 'DMA Controller', 'Interrupt Descriptor Table'],
      correct: 0,
      explanation: 'The TLB caches recent page-table entries to avoid extra memory lookups on every address translation.',
    },
    {
      topic: 'CPU Scheduling',
      prompt: 'Which scheduling algorithm assigns each ready process a fixed time quantum to maintain interactive fairness?',
      options: ['First-Come First-Served', 'Round-Robin (RR)', 'Non-preemptive SJF', 'Priority Inversion'],
      correct: 1,
      explanation: 'Round-Robin rotates through ready processes using a fixed time slice (quantum).',
    },
    {
      topic: 'Virtual Memory',
      prompt: 'What happens immediately when a process accesses a valid virtual page not currently loaded in physical RAM?',
      options: [
        'The CPU halts permanently',
        'A page fault traps to the OS kernel to load the page from disk',
        'The compiler recompiles the binary',
        'The TLB deletes all user files',
      ],
      correct: 1,
      explanation: 'The MMU triggers a page-fault exception so the OS can fetch the missing page into a free or evicted frame.',
    },
  ];

  const osQIds: number[] = [];
  for (let i = 0; i < osQuestions.length; i++) {
    const q = osQuestions[i];
    const r = await query<{ id: string }>(
      `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7) RETURNING id`,
      [osQuizId, i + 1, q.topic, q.prompt, JSON.stringify(q.options), q.correct, q.explanation]
    );
    osQIds.push(Number(r.rows[0].id));
  }

  // Seed realistic chronological attempt history across courses:
  // - Database Systems: 3 attempts (80%, 80%, 100%) -> Expert!
  // - Computer Networks: 2 attempts (75%, 75%) -> Medium (with TLS 1.3 flagged weak initially)!
  // - Operating Systems: 2 attempts (50%, 50%) -> Beginner (Deadlocks & Virtual Memory flagged weak)!
  const seededAttempts = [
    {
      quizId: dbQuizId,
      courseId: dbCourseId,
      score: 80,
      correct: 4,
      total: 5,
      duration: 145,
      daysAgo: 12,
      weak: [],
      detail: dbQIds.map((id, i) => ({
        questionId: id,
        topic: dbQuestions[i].topic,
        selectedIndex: i === 4 ? 0 : dbQuestions[i].correct,
        correctIndex: dbQuestions[i].correct,
        isCorrect: i !== 4,
      })),
    },
    {
      quizId: dbQuizId,
      courseId: dbCourseId,
      score: 80,
      correct: 4,
      total: 5,
      duration: 118,
      daysAgo: 7,
      weak: [],
      detail: dbQIds.map((id, i) => ({
        questionId: id,
        topic: dbQuestions[i].topic,
        selectedIndex: i === 2 ? 0 : dbQuestions[i].correct,
        correctIndex: dbQuestions[i].correct,
        isCorrect: i !== 2,
      })),
    },
    {
      quizId: dbQuizId,
      courseId: dbCourseId,
      score: 100,
      correct: 5,
      total: 5,
      duration: 94,
      daysAgo: 2,
      weak: [],
      detail: dbQIds.map((id, i) => ({
        questionId: id,
        topic: dbQuestions[i].topic,
        selectedIndex: dbQuestions[i].correct,
        correctIndex: dbQuestions[i].correct,
        isCorrect: true,
      })),
    },
    {
      quizId: netQuizId,
      courseId: netCourseId,
      score: 75,
      correct: 3,
      total: 4,
      duration: 132,
      daysAgo: 9,
      weak: ['TLS 1.3 Security'],
      detail: netQIds.map((id, i) => ({
        questionId: id,
        topic: netQuestions[i].topic,
        selectedIndex: i === 0 ? 0 : netQuestions[i].correct,
        correctIndex: netQuestions[i].correct,
        isCorrect: i !== 0,
      })),
    },
    {
      quizId: netQuizId,
      courseId: netCourseId,
      score: 75,
      correct: 3,
      total: 4,
      duration: 108,
      daysAgo: 4,
      weak: ['TLS 1.3 Security'],
      detail: netQIds.map((id, i) => ({
        questionId: id,
        topic: netQuestions[i].topic,
        selectedIndex: i === 0 ? 2 : netQuestions[i].correct,
        correctIndex: netQuestions[i].correct,
        isCorrect: i !== 0,
      })),
    },
    {
      quizId: osQuizId,
      courseId: osCourseId,
      score: 50,
      correct: 2,
      total: 4,
      duration: 164,
      daysAgo: 6,
      weak: ['Deadlocks', 'Virtual Memory'],
      detail: osQIds.map((id, i) => ({
        questionId: id,
        topic: osQuestions[i].topic,
        selectedIndex: i === 0 || i === 1 ? 3 : osQuestions[i].correct,
        correctIndex: osQuestions[i].correct,
        isCorrect: !(i === 0 || i === 1),
      })),
    },
    {
      quizId: osQuizId,
      courseId: osCourseId,
      score: 50,
      correct: 2,
      total: 4,
      duration: 141,
      daysAgo: 1,
      weak: ['Deadlocks', 'Virtual Memory'],
      detail: osQIds.map((id, i) => ({
        questionId: id,
        topic: osQuestions[i].topic,
        selectedIndex: i === 0 || i === 3 ? 0 : osQuestions[i].correct,
        correctIndex: osQuestions[i].correct,
        isCorrect: !(i === 0 || i === 3),
      })),
    },
  ];

  for (const a of seededAttempts) {
    await query(
      `INSERT INTO attempts
         (user_id, quiz_id, course_id, mode, score_percent, correct_count, total_questions,
          duration_seconds, answers_detail, weak_topics, taken_at)
       VALUES ($1, $2, $3, 'solo', $4, $5, $6, $7, $8::jsonb, $9::jsonb, NOW() - ($10 || ' days')::interval)`,
      [
        studentId,
        a.quizId,
        a.courseId,
        a.score,
        a.correct,
        a.total,
        a.duration,
        JSON.stringify(a.detail),
        JSON.stringify(a.weak),
        String(a.daysAgo),
      ]
    );
  }

  // Seed one active peer challenge between Paskalina and Tomasz (Social Learning Extension)
  const snapshot = dbQuestions.map((q, idx) => ({
    id: dbQIds[idx],
    order: idx + 1,
    topic: q.topic,
    prompt: q.prompt,
    options: q.options,
    correctIndex: q.correct,
    explanation: q.explanation,
  }));

  const chRes = await query<{ id: string }>(
    `INSERT INTO quiz_challenges
       (share_code, creator_user_id, quiz_id, course_name, quiz_title, mode, status, questions_snapshot)
     VALUES ('SF-DB2026', $1, $2, 'Relational Database Systems', 'Normalization, Indexing & ACID Mastery Check',
             'challenge', 'completed', $3::jsonb)
     RETURNING id`,
    [studentId, dbQuizId, JSON.stringify(snapshot)]
  );
  const challengeId = Number(chRes.rows[0].id);

  await query(
    `INSERT INTO challenge_participants
       (challenge_id, user_id, display_name, score_percent, correct_count, total_questions, duration_seconds, completed_at)
     VALUES
       ($1, $2, 'Paskalina Mashimba', 100, 5, 5, 92, NOW() - interval '1 day'),
       ($1, $3, 'Tomasz Kowalski', 80, 4, 5, 115, NOW() - interval '20 hours')`,
    [challengeId, studentId, peerId]
  );

  console.log('[Seed] Realistic StudyFlow demo dataset inserted successfully.');
  console.log('  Student: student@studyflow.edu / StudyFlow2026!');
  console.log('  Peer:    peer@studyflow.edu / StudyFlow2026!');
  console.log('  Admin:   admin@studyflow.edu / AdminFlow2026!');
}

seed()
  .then(async () => {
    await pool.end();
  })
  .catch(async (err) => {
    console.error('[Seed] Failed:', err);
    await pool.end();
    process.exit(1);
  });
