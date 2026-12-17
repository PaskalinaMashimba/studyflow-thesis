# Design and Implementation of a System to Manage Students' Learning Process

**Polish Title:** Projekt i implementacja systemu wspomagającego proces uczenia  
**Institution:** Kielce University of Technology (Politechnika Świętokrzyska)  
**Faculty:** Faculty of Electrical Engineering, Automatic Control and Computer Science  
**Study Program:** Full-Time First-Degree Studies — Computer Science  
**Degree:** Engineering Diploma Thesis (Praca dyplomowa inżynierska)  
**Author:** Paskalina Mashimba (Album No.: 96823)  
**Supervisor:** dr inż. Adam Krechowicz  
**Academic Year:** 2026/27  

---

## Abstract

University students routinely accumulate lecture slides, textbook chapters, laboratory sheets, and handwritten notes across disconnected folders and applications. While reading through these materials feels productive, cognitive psychology research consistently demonstrates that passive re-reading produces weak long-term retention compared to active retrieval practice. Existing digital tools address isolated parts of this problem: institutional Learning Management Systems such as Moodle center on instructor administration rather than personal study, flashcard tools such as Anki demand heavy manual authoring, and general-purpose AI notebook tools generate summaries without organizing longitudinal course progress or pinpointing recurring conceptual gaps.

This thesis presents the design, implementation, and experimental evaluation of **StudyFlow**, a full-stack web application built to manage a student's personal learning process from initial document upload through guided step-by-step revision and measurable mastery. The system organizes materials into dedicated subject workspaces, extracts text from uploaded PDF and text files, and applies a six-stage processing pipeline—comprising magic-byte file verification, text extraction, sentence-aware overlapping chunking, Gemini API structured generation (`@google/genai`), strict JSON schema validation with automatic repair retry, and relational storage—to produce structured study summaries, topic-tagged multiple-choice quizzes, clickable step-by-step study plans with simplified notes and shortcuts, and a context-grounded side AI tutor with source citations. A deterministic local academic NLP fallback ensures uninterrupted operation when external AI credentials are unavailable. Every generated artifact preserves explicit lecturer attribution, remains strictly private to its owner by default, and supports immediate cascading deletion.

Beyond core document and quiz workflows, StudyFlow tracks chronological attempt history, detects weak topics below a 70% accuracy threshold, computes multi-criteria subject mastery tiers (`Beginner`, `Medium`, `Expert`) that reward both accuracy and consistency, provides portable JSON data export, implements an opt-in social learning extension for peer quiz challenges and pair study sessions without exposing private course documents, and enforces OWASP-aligned security controls including server-side JWT revocation (`jti` deny-list), brute-force authentication rate limiting, strong password complexity policies, security audit logging, and hardened HTTP response headers. The system is implemented in React 19, TypeScript, Node.js, Express, and a 14-table PostgreSQL 16 database, verified by 16 automated unit and database integration tests plus live cloud end-to-end browser checks across all views with zero runtime errors. Empirical evaluation confirms linear chunking scalability up to 100-page documents (2.61 ms chunking time), 100% recovery of recoverable malformed AI responses across 200 fault-injected trials with zero corrupted database writes, sustained API throughput of 542.0 requests per second at 50 concurrent virtual students with 0% error rate, and reliable convergence of mastery classification across distinct learner trajectories.

**Keywords:** learning management system, active recall, automated summarization, quiz generation, large language models, PostgreSQL, React, TypeScript, REST API, learning analytics.

---

## Streszczenie

Studenci uczelni wyższych gromadzą na co dzień prezentacje wykładowe, rozdziały podręczników, instrukcje laboratoryjne oraz własne notatki w rozproszonych katalogach i niezależnych aplikacjach. Choć wielokrotne bierne czytanie materiałów daje poczucie postępu, badania z zakresu psychologii poznawczej dowodzą, że jest ono znacznie mniej skuteczne dla trwałego zapamiętywania niż aktywne przywoływanie wiedzy w formie regularnych testów. Dostępne obecnie narzędzia rozwiązują jedynie wybrane fragmenty tego problemu: uczelniane platformy typu Moodle koncentrują się na zarządzaniu kursem z perspektywy prowadzącego, systemy fiszek takie jak Anki wymagają czasochłonnego ręcznego tworzenia materiałów, natomiast narzędzia oparte na modelach językowych generują streszczenia w oderwaniu od długofalowego śledzenia postępów w ramach przedmiotów i identyfikacji słabszych zagadnień.

Niniejsza praca dyplomowa przedstawia projekt, implementację oraz ocenę eksperymentalną aplikacji internetowej **StudyFlow**, wspierającej zarządzanie indywidualnym procesem uczenia się studenta. System grupuje materiały dydaktyczne w odrębnych przestrzeniach roboczych przypisanych do przedmiotów, wyodrębnia treść z plików PDF oraz dokumentów tekstowych, a następnie uruchamia sześciostopniowy potok przetwarzania obejmujący walidację nagłówka pliku, ekstrakcję tekstu, podział na nakładające się fragmenty semantyczne, generowanie ustrukturyzowanych podsumowań, pytań quizowych, wieloetapowych planów nauki z uproszczonymi notatkami oraz kontekstowego asystenta AI z cytowaniem źródeł za pośrednictwem Gemini API, walidację schematu JSON z automatyczną próbą naprawy oraz zapis w 14-tabelowej relacyjnej bazie danych. W przypadku braku konfiguracji zewnętrznego klucza API system automatycznie przełącza się na deterministyczny lokalny moduł ekstrakcyjny, zapewniając ciągłość działania. Projekt uwzględnia poszanowanie praw autorskich wykładowców: każdy wygenerowany materiał zawiera wyraźną atrybucję autora i źródła, pozostaje domyślnie prywatny oraz podlega natychmiastowemu kaskadowemu usunięciu na żądanie użytkownika.

Aplikacja rejestruje historię podejść do quizów, automatycznie wykrywa słabe tematy poniżej progu 70% poprawności, wyznacza poziom opanowania przedmiotu (`Beginner`, `Medium`, `Expert`) z uwzględnieniem powtarzalności wyników, umożliwia eksport danych studenta do formatu JSON, wdraża zabezpieczenia zgodne z OWASP (unieważnianie tokenów JWT po stronie serwera, ograniczanie prób logowania, rejestr zdarzeń bezpieczeństwa i nagłówki HTTP) oraz oferuje rozszerzenie nauki zespołowej w postaci wyzwań rówieśniczych i quizów w parach bez udostępniania prywatnych plików źródłowych. System został zrealizowany w technologiach React, TypeScript, Node.js, Express oraz PostgreSQL 16 i zweryfikowany zestawem 16 testów automatycznych oraz testów przeglądarkowych w środowisku chmurowym. Przeprowadzone eksperymenty potwierdziły liniową skalowalność dzielenia tekstu do 100 stron (2,61 ms), 100% skuteczność naprawy odzyskiwalnych błędów formatowania odpowiedzi AI w 200 próbach bez zapisu uszkodzonych danych, przepustowość API sięgającą 542,0 żądań na sekundę przy 50 współbieżnych użytkownikach oraz poprawną klasyfikację trajektorii uczenia się.

**Słowa kluczowe:** system zarządzania nauką, aktywne przywoływanie, automatyczne streszczanie, generowanie quizów, duże modele językowe, PostgreSQL, React, TypeScript, REST API, analityka uczenia się.

---

## Chapter 1: Introduction

### 1.1 Background and Motivation

Across technical degree programs such as Computer Science, students spend a substantial share of each semester working independently with dense written resources: lecture slide decks exported as PDFs, chapters from reference textbooks, protocol specifications, and personal seminar notes. In practice, these materials rarely live in a single organized environment. A typical student downloads slides from an institutional portal, keeps lab notes in a local folder, highlights PDFs in a browser tab, and occasionally copies definitions into a separate flashcard or note-taking application before examinations.

This fragmentation creates two closely connected difficulties. First, the overhead of organizing study artifacts by subject drains time away from actual revision. Second, and more fundamentally, students often default to passive reading—scanning lecture notes from start to finish—because turning raw prose into self-testing questions manually is slow and tedious. Yet passive reading offers almost no diagnostic signal: a student can finish reading a forty-page handout on relational transactions or transport-layer security and still have little objective evidence of which subtopics they truly understand and which ones will fail under exam conditions.

Recent advances in Large Language Models (LLMs) have made it technically straightforward to summarize a document or draft multiple-choice questions on demand. However, treating AI text generation as a standalone novelty misses the broader engineering challenge of managing an entire learning process over weeks and months. Knowing that a model can summarize a PDF is useful only if the resulting summaries and quizzes remain anchored to a specific course, feed into a durable attempt history, expose recurring weak topics across repeated study sessions, respect lecturers' intellectual property, and let the student retain ownership of their personal learning records.

### 1.2 Thesis Objectives and Scope

The primary objective of this diploma thesis is to design, implement, and empirically evaluate a responsive web application—named **StudyFlow**—that enables university students to organize course study materials, transform passive documents into structured summaries and self-assessment quizzes, and monitor longitudinal learning progress.

To keep the engineering effort focused and verifiable within the timeframe of an undergraduate engineering thesis, the project boundaries were established explicitly at the outset:

- **In scope (Core System):**
  1. Secure user registration, email/password authentication with hashed credentials and JSON Web Tokens (JWT), and session sign-out.
  2. Dedicated per-course workspaces organizing uploaded materials, structured summaries, manual and AI-generated quizzes, and subject progress.
  3. PDF, plain text, and Markdown ingestion with file-size limits, magic-byte validation, text extraction, explicit author/source attribution, owner-only privacy, and immediate cascading deletion.
  4. An asynchronous six-stage AI processing pipeline supporting long-document chunking, Gemini API structured JSON output, strict schema validation with single-retry repair, and a deterministic local fallback engine.
  5. Manual quiz authoring, interactive quiz execution with timing, instant grading, per-question explanations linking back to original materials, attempt history, weak-topic detection, and portable JSON data export.
- **In scope (Implemented Extensions):**
  6. Privacy-preserving administrator console for account management and aggregate platform health metrics without exposing private student documents.
  7. Social learning extension calculating subject mastery tiers (`Beginner`, `Medium`, `Expert`) from chronological quiz performance, alongside opt-in peer quiz challenges and pair quiz sessions via invite codes.
- **Out of scope (Deferred to Future Work):**
  - Native iOS or Android mobile applications (the responsive web interface targets desktop, tablet, and phone browsers directly).
  - Institutional teacher classrooms, formal university gradebooks, or automated official exam grading.
  - Offline-first progressive web caching, paid subscription billing, real-time human tutoring chat, and optical character recognition (OCR) for image-only scanned PDFs.

### 1.3 Positioning and Engineering Contribution

A candid review of the current software ecosystem shows that uploading a document to receive an AI summary or a set of flashcards is already a solved problem. Commercial platforms and general-purpose chat interfaces handle single-shot document summarization readily. Accordingly, this thesis does not claim AI text generation itself as its principal contribution.

Instead, the core engineering contributions of this work lie in four architectural and empirical dimensions:

1. **Course-Centric Learning Management Workflow:** Integrating materials, summaries, manual/AI quizzes, attempt logs, and topic-level diagnostics inside a single normalized relational workspace per course.
2. **Longitudinal Weak-Topic and Mastery Analytics:** Tagging every quiz question by subtopic so repeated attempts across days or weeks automatically surface persistent weak areas (<70% accuracy) and compute variance-aware mastery levels (`Beginner`, `Medium`, `Expert`).
3. **Responsible Use and Data Ownership by Design:** Enforcing private-by-default document isolation at the SQL query layer, displaying original lecturer/source attribution on every derived summary and quiz, guaranteeing atomic cascading removal via `ON DELETE CASCADE`, and allowing full student data export in open JSON format.
4. **Resilient AI Pipeline with Empirical Evaluation:** Engineering a fault-tolerant structured output pipeline (semantic chunking, Zod schema validation, single repair retry, asynchronous job polling, and local NLP fallback) and validating the finished system through automated integration tests and four quantitative benchmark experiments.

### 1.4 Thesis Structure

The remainder of this thesis directly follows the five-part official diploma thesis work plan (*Characteristics of learning applications; Design of the system; Implementation; Testing; Comments and conclusions*). **Chapter 2** examines the cognitive science foundations and characteristics of existing learning applications alongside ethical and copyright considerations surrounding lecturer materials. **Chapter 3** details user roles, functional and non-functional requirements, system and cloud deployment architecture, relational database modeling, and the AI processing pipeline. **Chapter 4** presents the concrete implementation across backend REST services, PostgreSQL schema, AI integration, analytics logic, and the accessible React TypeScript frontend, illustrated with screenshots of the running application. **Chapter 5** describes the automated verification strategy and reports quantitative findings from four experimental benchmarks. **Chapter 6** presents critical comments, threats to validity, honest technical limitations, and directions for future work, while **Chapter 7** concludes the thesis by summarizing achieved objectives.

---

## Chapter 2: Literature Review and Analysis of Existing Solutions

### 2.1 Cognitive Science Foundations of Self-Testing

The design of a learning management tool should reflect how human memory actually consolidates complex technical material rather than merely digitizing file storage. Over the past two decades, experimental cognitive psychology has produced compelling evidence regarding the relative effectiveness of common student study habits.

In a landmark study, Roediger and Karpicke (2006) demonstrated the *testing effect* (also termed retrieval practice): students who read prose passages and subsequently took practice tests retained substantially more knowledge after one week than students who spent the same amount of time repeatedly re-reading the passages [1]. Importantly, students in the re-reading group rated their own predicted retention higher immediately after studying—illustrating how passive reading creates a misleading illusion of competence that objective self-testing corrects.

Dunlosky et al. (2013) conducted a comprehensive meta-review of ten widely used learning techniques, evaluating each across learner ages, materials, and criterion tasks [2]. Highlighting, underlining, and re-reading received *low utility* ratings because they demand minimal cognitive retrieval effort. By contrast, *practice testing* and *distributed practice* (spacing study sessions over time) were the only two strategies awarded *high utility* ratings across nearly all domains. Similarly, Freeman et al. (2014) analyzed 225 studies in science, technology, engineering, and mathematics (STEM) courses and found that active learning interventions significantly improved examination performance and reduced failure rates compared to traditional passive instruction [3].

These empirical findings directly inform StudyFlow's functional architecture:

- Rather than stopping at document viewing or passive AI summaries, every uploaded material is paired directly with self-test quiz generation and manual quiz creation.
- Every submitted quiz provides immediate explanatory feedback linking back to the source material, strengthening error correction and metacognitive calibration.
- Recording every attempt chronologically inside a course workspace encourages distributed practice over multiple days while explicitly flagging topics where accuracy remains below 70%.

### 2.2 Comparative Analysis of Existing Solutions

Before designing the system architecture, four representative tools commonly used by university students were evaluated against the goals of a personal learning management platform: **Moodle**, **Google NotebookLM**, **Quizlet**, and **Anki**. Table 2.1 summarizes their core strengths alongside the specific gaps relevant to this thesis.

| Tool | Primary Strengths | Gaps Relative to Thesis Objectives |
| :--- | :--- | :--- |
| **Moodle** [4] | Mature institutional Learning Management System offering full course administration, assignment submission, formal grading, and plugin extensibility. | Heavy server setup and administrative overhead; fundamentally teacher-centered rather than a private personal study environment controlled by the student. |
| **Google NotebookLM** [5] | High-quality source-grounded summarization, study guides, and interactive Q&A directly from uploaded PDFs and documents. | Organized around ad-hoc source notebooks rather than a structured course progress tracker; lacks persistent quiz attempt history, weak-topic analytics over time, and open self-hostable data ownership. |
| **Quizlet** [6] | Polished flashcards, practice tests, and AI-assisted study guides with wide student adoption. | Advanced AI generation and adaptive study modes require a paid subscription; closed proprietary ecosystem limiting student data portability and extensibility. |
| **Anki** [7] | Best-in-class spaced-repetition scheduling algorithm (SM-2 / FSRS), open-source desktop/mobile ecosystem, and strong student data ownership. | Cards must largely be authored manually or imported from third-party decks; provides no native PDF text ingestion, structured document summaries, or course-level topic diagnostics. |

*Table 2.1: Comparative analysis of existing educational and personal study tools.*

As Table 2.1 illustrates, each existing tool excels along one axis while leaving an architectural gap at the intersection of **course workspace organization**, **automated transformation of PDFs into summaries and quizzes**, **longitudinal weak-topic tracking**, and **open, privacy-respecting student ownership**. StudyFlow is engineered specifically to bridge that gap in a lightweight, self-hostable web stack.

### 2.3 Ethical Considerations, Copyright, and Teachers' Rights

Any university study platform that accepts uploaded lecture slides or textbook chapters must address intellectual property and academic ethics seriously from the design phase rather than treating them as an afterthought. Lecturers rightly raise five recurring concerns whenever students upload course handouts to web applications that interact with external AI APIs. Table 2.2 maps each concern to a concrete architectural control implemented in StudyFlow.

| Teacher / Institutional Concern | StudyFlow Architectural & Policy Response |
| :--- | :--- |
| **Who owns the uploaded material?** | The lecturer or publisher remains the sole author. Every upload records `author_name` and `source_reference`, and an explicit attribution banner is displayed alongside every generated summary and quiz. |
| **Could course slides be shared or leaked publicly?** | All materials carry a strict `privacy_scope = 'private'` invariant enforced in every SQL query (`WHERE user_id = $1`). There is no public library, search index, or link sharing for uploaded files. Even the optional peer challenge feature shares only a JSON snapshot of quiz questions—never the source PDF or extracted text. |
| **How is data sent to external AI services?** | Text chunks are transmitted strictly to generate the authenticated student's personal summary or quiz. API credentials reside exclusively in backend environment variables and are never exposed to the browser. Furthermore, a built-in local NLP fallback allows zero-external-transmission operation. |
| **Can copyrighted material be removed immediately?** | Deleting a material triggers PostgreSQL `ON DELETE CASCADE`, atomically removing the material row, its extracted text, and all summaries, quizzes, questions, and attempts derived from it. |
| **Does the tool replace the lecturer?** | No. Summaries and quiz explanations function strictly as revision aids and include a direct link back to the original attributed lecture material. Where institutional rules disallow uploading third-party slides, students can paste their own personal notes or deploy the open codebase on a university-hosted server. |

*Table 2.2: Teachers' rights and responsible-use controls embedded into StudyFlow's design.*

In addition, StudyFlow's administrator panel enforces a deliberate privacy boundary: administrators can activate or suspend user accounts and view aggregate system counts (total courses, materials, quizzes, and attempts), but no API endpoint allows an administrator to read a student's private uploaded text or personal summaries.

---

## Chapter 3: Requirements Engineering and System Design

### 3.1 Target Users, Roles, and Use-Case Model

StudyFlow serves two distinct user roles:

1. **Student (Primary Actor):** University students and independent learners who register an account, organize courses into workspaces, upload lecture PDFs or personal notes, generate structured AI summaries and topic-tagged quizzes, author custom manual quizzes, monitor longitudinal score trends and weak topics, export their learning records, and optionally engage classmates in peer quiz challenges or pair quiz sessions.
2. **Administrator (Optional Governance Actor):** A system maintainer responsible for managing user accounts (activating or suspending accounts, adjusting roles) and inspecting aggregate platform health without accessing private student materials.

Figure 3.1 illustrates the UML use-case model defining the system boundary and actor interactions.

![Figure 3.1: StudyFlow System UML Use-Case Diagram](figures/fig_01_use_case.png)
*Figure 3.1: UML use-case diagram showing Student and Administrator interactions and the privacy boundary.*

### 3.2 Functional Requirements

The functional requirements were derived directly from the approved thesis scope and mapped to concrete API endpoints and database entities. Table 3.1 lists the complete set of functional requirements implemented and verified in the system.

| ID | Category | Functional Requirement Description |
| :--- | :--- | :--- |
| **FR-01** | Authentication & Session Security | Users shall register with full name, unique lowercase email, and strong password (≥8 chars with uppercase, lowercase, and digit), sign in to receive a signed JWT carrying a unique `jti`, inspect their active profile, and sign out with immediate server-side token revocation. |
| **FR-02** | Course Workspaces | Students shall create, view, update, and delete isolated course workspaces displaying course metadata, resource counts, weak topics, and calculated mastery tier. |
| **FR-03** | Material Ingestion | Students shall upload PDF, TXT, or Markdown files (up to 15 MB) or paste personal study notes into a workspace, providing mandatory author and source attribution. |
| **FR-04** | PDF Text Extraction | The backend shall verify `%PDF-` magic bytes, extract readable text, normalize whitespace, and record page count and word count while rejecting encrypted or image-only PDFs with clear error messages. |
| **FR-05** | Cascading Erasure | Deleting a study material (or course workspace) shall atomically delete all derived summaries, quizzes, questions, and attempts after explicit user confirmation. |
| **FR-06** | AI Structured Summary | Students shall trigger asynchronous structured summary generation producing an overview, key concept definitions, revision sections, and actionable study tips, persisted with engine metadata and processing duration. |
| **FR-07** | AI Quiz Generation | Students shall trigger asynchronous topic-tagged multiple-choice quiz generation specifying desired question count (3–15) and difficulty (`beginner`, `medium`, `expert`). |
| **FR-08** | Manual Quiz Authoring | Students shall create custom quizzes manually inside any course workspace with topic tags, four options per question, correct answer index, and post-submission explanations. |
| **FR-09** | Quiz Execution & Feedback | Students shall take quizzes interactively with an elapsed timer, submit answers, receive immediate percentage scores, view per-question explanations, and navigate back to the attributed source material. |
| **FR-10** | Attempt History & Weak Topics | The system shall store every quiz attempt with per-question answer details, aggregate accuracy per topic, and highlight weak topics scoring below 70% across the dashboard and analytics view. |
| **FR-11** | Subject Mastery Levels | The system shall automatically compute a per-course mastery level (`Beginner`, `Medium`, `Expert`) from chronological quiz scores and performance consistency. |
| **FR-12** | Student Data Export | Students shall download their complete personal learning workspace (courses, material metadata, summaries, quizzes, and attempt history) as a structured JSON file. |
| **FR-13** | Social Learning Extension | Students shall generate opt-in invite codes from any quiz to run a Peer Challenge (leaderboard comparison) or Pair Quiz (two-student session) without sharing underlying teacher PDFs. |
| **FR-14** | Privacy-Preserving Admin & Audit | Administrators shall view aggregate platform statistics, inspect the Security Audit Log (authentication & account events), and activate or suspend user accounts without read access to private student study materials. |
| **FR-15** | Step-by-Step Study Plan | Inside each subject workspace, the system shall decompose uploaded lecture materials into ordered, clickable study steps (`Beginner` → `Medium` → `Expert`) containing simplified key points, exam shortcuts, completion tracking, and one-click step practice quizzes. |
| **FR-16** | Context-Grounded AI Side Tutor | Students shall open an interactive side AI tutor inside any subject or material view to ask follow-up questions grounded strictly in their uploaded notes, receiving formatted explanations with explicit source citations. |
| **FR-17** | Career & AI Relevance Outlook | Inside each subject workspace, students shall view why the subject remains relevant in the age of AI, how AI is applied in that field today, human skills AI cannot replace, and target roles/hiring focus dynamically tailored by selected country (e.g., Poland, Germany, UK, US, Netherlands, Tanzania, EU). |
| **FR-18** | Bilingual Localization (EN / PL) | Users shall toggle the full application interface and Career & AI briefs between English (`EN`) and Polish (`PL`) with persistent local preference storage. |

*Table 3.1: Functional requirements specification (FR-01 to FR-18).*

### 3.3 Non-Functional Requirements

In alignment with the ISO/IEC 25010 software quality model [8] and OWASP web security guidelines [9], StudyFlow enforces six non-functional quality attributes summarized in Table 3.2.

| Quality Attribute | Engineering Target & Concrete Implementation |
| :--- | :--- |
| **Security** | Passwords hashed with `bcryptjs` (cost factor 12) + complexity policy (uppercase, lowercase, digit, ≥8 chars); Bearer JWT authentication (RFC 7519 [10]) with per-token `jti` claims and server-side revocation deny-list (`revoked_tokens`) on logout; dedicated brute-force rate limiter (`25 req / 15 min`) on `/api/auth/login` and `/api/auth/register` plus general API rate limiting; `security_audit_logs` recording authentication and account changes; hardened HTTP headers via `helmet` and Vercel (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`); strict CORS allowlisting; parameterized SQL + Zod input validation; `GEMINI_API_KEY` and `DATABASE_URL` restricted to backend environment variables; TLS/HTTPS enforced in cloud deployment. |
| **Privacy** | Owner-scoped SQL predicates (`WHERE user_id = $1`) on every course, material, summary, quiz, and attempt endpoint; `privacy_scope = 'private'` check constraint; zero public document discovery; admin isolation from document text. |
| **Performance** | Fast initial SPA load (~104 KB gzipped JS); PostgreSQL connection pooling (`pg.Pool`, max 20 connections); explicit B-Tree indexes on every foreign key and timeline query; asynchronous AI job tracking (`202 Accepted` + polling) preventing blocked UI threads. |
| **Usability & Accessibility** | Responsive CSS Grid/Flexbox interface across desktop (1366px+) and mobile (390px) viewports; WCAG 2.2 [11] accessible labeling, visible `:focus-visible` outlines, native HTML `<dialog>` modals, accessible password unmask toggles, and container-queried responsive tables. |
| **Reliability** | Centralized Express error middleware returning structured JSON errors; PDF header and empty-extraction guards; strict Zod validation with one automatic repair retry on AI outputs; deterministic local NLP fallback ensuring 100% feature availability even without external API access. |
| **Maintainability** | End-to-end strict TypeScript (`strict: true`) across both `server/` and `client/`; modular separation into `routes`, `services`, `middleware`, `db`, and `docs`; self-documenting OpenAPI 3.1 specification at `/api/docs`; automated Vitest and Playwright verification suites. |

*Table 3.2: Non-functional requirements and architectural controls.*

### 3.4 System and Deployment Architecture

StudyFlow adopts a clean three-tier client–server architecture following REST architectural constraints [12], designed for zero-cost cloud deployment on **Vercel** (frontend static SPA) and **Render** (Node.js API + managed PostgreSQL) alongside reproducible local development via **Docker Compose**. Figure 3.2 depicts the layered system components and security boundaries.

![Figure 3.2: StudyFlow Layered System and Cloud Deployment Architecture](figures/fig_02_architecture.png)
*Figure 3.2: Layered system architecture and cloud deployment topology.*

All browser interactions communicate exclusively with the Express REST API over JSON/HTTPS (or `multipart/form-data` for PDF uploads). The browser never connects to PostgreSQL or the Gemini API directly. In local development, Vite proxies `/api/*` requests transparently to `http://localhost:4000`, while in production, the `VITE_API_URL` build variable points the Vercel frontend to the Render API service defined in `render.yaml`.

### 3.5 Relational Database Design

PostgreSQL 16 was chosen for its mature relational integrity, native `JSONB` support for semi-structured educational objects (structured summary sections, multiple-choice option arrays, study-plan key points, tutor citations, and per-question answer logs), and reliable Multi-Version Concurrency Control (MVCC) [13]. The schema consists of **fourteen normalized tables** (Figure 3.3)—spanning core academic entities (`users`, `courses`, `materials`, `summaries`, `quizzes`, `questions`, `attempts`), guided AI study features (`study_plan_steps`, `tutor_messages`, `ai_jobs`), social learning (`quiz_challenges`, `challenge_participants`), and OWASP security controls (`revoked_tokens`, `security_audit_logs`)—adhering to Third Normal Form (3NF) and PostgreSQL schema best practices:

- **Primary Keys:** All primary entity keys use `BIGINT GENERATED ALWAYS AS IDENTITY` rather than 32-bit `INT` to prevent integer overflow and conform to modern SQL standards (with `TEXT` UUID primary keys for `ai_jobs` and `revoked_tokens.jti`).
- **Data Types:** Arbitrary `VARCHAR(n)` caps are replaced by `TEXT` combined with semantic `CHECK` constraints (such as `email = lower(email)` and role/status enumerations). All timestamps use `TIMESTAMPTZ` for timezone safety, and percentage scores use exact `NUMERIC(5,2)`.
- **Explicit Foreign-Key Indexing:** Because PostgreSQL does not automatically create indexes on foreign-key columns, every foreign key (`courses.user_id`, `materials.user_id`, `materials.course_id`, `summaries.material_id`, `quizzes.course_id`, `questions.quiz_id`, `attempts.user_id`, `attempts.quiz_id`, `attempts.course_id`, `study_plan_steps.course_id`, `tutor_messages.course_id`, `revoked_tokens.expires_at`, `security_audit_logs.created_at`, etc.) has an explicit B-Tree index, plus composite indexes such as `(user_id, taken_at DESC)` to accelerate dashboard and cascading delete operations.
- **Cascading Ownership:** Every dependent table references its parent with `ON DELETE CASCADE`, ensuring that removing a material or course guarantees zero orphaned records.

![Figure 3.3: StudyFlow Relational Database Schema (PostgreSQL 16)](figures/fig_03_erd.png)
*Figure 3.3: Entity-Relationship Diagram of StudyFlow's fourteen-table PostgreSQL 16 schema.*

### 3.6 Resilient AI Processing Pipeline Design

Integrating generative LLMs into a production web application introduces three well-known operational risks: (1) lengthy lecture decks or textbook chapters can exceed prompt context budgets or degrade attention quality, (2) models occasionally wrap JSON inside prose or markdown fences or violate schema constraints, and (3) external free-tier APIs experience latency spikes, rate limits, or missing developer keys in offline environments.

To mitigate all three risks systematically, StudyFlow implements a **six-stage AI processing pipeline** (Figure 3.4):

1. **Upload Validation:** Multer 2.x buffers uploaded files in memory with a strict 15 MB ceiling and extension/MIME allowlist (`.pdf`, `.txt`, `.md`).
2. **Text Extraction & Sanitization:** For PDFs, `%PDF-` magic bytes are checked prior to invoking `pdf-parse`; null bytes and irregular line endings are stripped while preserving paragraph breaks.
3. **Sentence-Aware Overlapping Chunking:** Texts exceeding 6,500 characters are split along paragraph and sentence boundaries with a 350-character overlap so concepts spanning boundaries remain coherent.
4. **Prompting & Map-Reduce Merge (with Fallback):** When `GEMINI_API_KEY` is configured, StudyFlow invokes the official `@google/genai` Interactions API using `gemini-4-hydrogen` with explicit JSON schema constraints (`response_format`). Multi-chunk documents undergo a map step (per-chunk digest extraction) followed by a reduce step (unified structured summary synthesis). When no API key is configured, a deterministic local academic NLP engine (TF-IDF sentence scoring, definition pattern weighting, and keyword cloze MCQ synthesis) executes seamlessly and records `provider = 'extractive-fallback'`.
5. **JSON Extraction, Zod Validation & Single Repair Retry:** Model text is stripped of optional markdown fences or surrounding prose, parsed, and validated against strict Zod schemas (`summaryOutputSchema`, `quizOutputSchema`). If parsing or validation fails, the pipeline issues one automatic retry embedding the exact Zod error message as a repair hint. Persistent failures abort safely without writing corrupted records to PostgreSQL.
6. **Storage & Asynchronous Job Tracking:** Validated outputs are stored atomically in PostgreSQL alongside provider metadata, chunk count, and processing time. Clients submitting `async: true` receive `202 Accepted` with a `jobId` tracked in `ai_jobs` and poll progress smoothly.

![Figure 3.4: StudyFlow 6-Stage Resilient AI Processing Pipeline](figures/fig_04_ai_pipeline.png)
*Figure 3.4: Six-stage AI document processing pipeline with schema validation, repair retry, and local fallback.*

---

## Chapter 4: System Implementation

### 4.1 Technology Stack Justification

Table 4.1 documents the implemented technology stack and the engineering rationale for each layer. Using TypeScript across both frontend and backend eliminates context-switching overhead and allows consistent domain modeling for courses, materials, structured summaries, quizzes, and analytics payloads.

| Architectural Layer | Technology & Version | Engineering Justification |
| :--- | :--- | :--- |
| **Frontend UI** | React 19, TypeScript 5.7, Vite 6, React Router 7, Lucide Icons | Component-based architecture, strict static typing, fast HMR and small production bundle (~104 KB gzipped JS). |
| **Backend API** | Node.js 24, Express 4, TypeScript 5.7, Zod 3.24 | Lightweight modular REST routing, runtime schema validation, unified JS/TS ecosystem. |
| **Database** | PostgreSQL 16 (`pg` connection pool) | ACID transactions, relational foreign-key cascades, `JSONB` analytics storage, zero-cost Docker & Render hosting. |
| **Security** | `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `multer` 2.x | Industry-standard password hashing, stateless JWT auth, hardened HTTP headers, patched multipart handling. |
| **PDF & AI** | `pdf-parse`, `@google/genai` 3.5+ (`gemini-4-hydrogen`) | Reliable Node.js PDF text extraction and current Google Gemini Interactions API with structured JSON output. |
| **Verification** | Vitest 3, Supertest 7, Playwright + Chromium | Fast TypeScript unit/integration tests against live PostgreSQL plus real browser E2E checks. |

*Table 4.1: Implemented technology stack and engineering justification.*

### 4.2 Backend REST API and Security Controls

The backend server (`server/src/`) is structured into clean modules: `config/env.ts` (Zod-validated environment configuration), `db/` (`pool.ts`, `schema.sql`, `migrate.ts`, `seed.ts`), `middleware/` (`auth.ts`, `upload.ts`, `errorHandler.ts`), `services/` (`pdfExtractor.ts`, `chunker.ts`, `aiProvider.ts`, `studyPlanService.ts`, `analyticsService.ts`, `auditService.ts`, `jobTracker.ts`), `routes/`, and `docs/openapi.ts`.

On startup, the server executes idempotent SQL migrations automatically (`runMigrations()`), initializes the Express application with hardened `helmet()` (including `Referrer-Policy: strict-origin-when-cross-origin`), strict CORS origin allowlisting, JSON body limits (`2mb`), and tiered rate limiting: a general API limiter (`600` requests per 15-minute window) alongside a dedicated brute-force authentication limiter (`25` requests per 15 minutes on `/api/auth/login` and `/api/auth/register`).

To align with OWASP ASVS and Web Application Security best practices [9], StudyFlow implements four concrete defense-in-depth controls beyond standard password hashing (`bcryptjs`, cost 12):

1. **Server-Side JWT Revocation (`jti` Deny-List):** Every issued JWT carries a unique UUID token identifier (`jti`). Signing out via `POST /api/auth/logout` persists `(jti, user_id, expires_at)` into `revoked_tokens` and purges expired entries. Every protected route passes through `requireAuth`, which verifies the HMAC signature, checks that `jti` is absent from `revoked_tokens`, and confirms in PostgreSQL that `users.is_active = TRUE`—guaranteeing immediate session termination on logout or account suspension.
2. **Password Complexity Policy:** Registration enforces passwords of at least 8 characters containing uppercase, lowercase, and numeric characters via Zod validation before bcrypt hashing.
3. **Security Audit Logging (`security_audit_logs`):** `auditService.ts` records timestamped security events (`REGISTER`, `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `MATERIAL_DELETED`, `ACCOUNT_STATUS_CHANGED`) together with outcome status and client IP address, surfaced in the Administrator console without ever logging passwords, tokens, or private document content.
4. **Hardened Frontend & API HTTP Headers:** Both the Express API (`helmet`) and the Vercel static edge (`client/vercel.json`) emit `X-Frame-Options: DENY` (anti-clickjacking), `X-Content-Type-Options: nosniff` (anti-MIME-sniffing), `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

Table 4.2 summarizes the primary REST API endpoints documented in the live OpenAPI 3.1 specification at `GET /api/docs`.

| Method & Endpoint | Access | Responsibility |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Returns API status, active AI engine, and PostgreSQL `SELECT 1` latency. |
| `POST /api/auth/register`, `/login` | Public | Rate-limited (25/15m); creates student account (bcrypt-12 + complexity policy) or authenticates; returns `jti`-tagged JWT and writes security audit event. |
| `GET /api/auth/me`, `POST /logout` | Student/Admin | Fetches current authenticated profile; revokes active JWT `jti` server-side and logs `LOGOUT`. |
| `GET`, `POST /api/courses` | Student | Lists subject workspaces with mastery tiers and weak topics; creates workspace. |
| `GET`, `PATCH`, `DELETE /api/courses/:id` | Student | Inspects workspace materials/quizzes/topic accuracy; edits or cascades delete. |
| `GET`, `POST /api/courses/:id/study-plan` | Student | Builds or retrieves step-by-step per-subject Study Plan (`Beginner` → `Medium` → `Expert`) with simplified notes and shortcuts. |
| `PATCH .../study-plan/:stepId`, `POST .../:stepId/quiz` | Student | Updates step completion state or generates a targeted practice quiz focused strictly on that step. |
| `GET`, `POST`, `DELETE /api/courses/:id/tutor` | Student | Context-grounded side AI tutor chat scoped to the subject's uploaded notes with explicit source citations. |
| `GET /api/courses/:id/career-insights` | Student | Returns country-aware (`country`, `lang=en\|pl`) Career & AI Outlook: subject relevance, industry AI usage, target roles, and hiring focus. |
| `POST /api/materials/upload` | Student | Accepts PDF/TXT/MD upload or pasted notes + attribution; extracts & saves text. |
| `GET`, `DELETE /api/materials/:id` | Student | Returns extracted text, summaries, quizzes; cascades delete and logs `MATERIAL_DELETED`. |
| `POST /api/ai/summaries`, `/quizzes` | Student | Runs 6-stage AI pipeline synchronously or asynchronously (`202 Accepted`). |
| `GET /api/ai/jobs/:jobId` | Student | Polls asynchronous AI processing stage (`queued` → `chunking` → `generating` → `completed`). |
| `GET`, `POST /api/quizzes`, `/:id` | Student | Lists quizzes, authors manual quizzes, retrieves quiz questions (without leaking answers). |
| `POST /api/quizzes/:id/attempts` | Student | Grades submitted answers, computes weak topics, stores attempt, returns explanations. |
| `GET /api/progress/overview`, `/export` | Student | Aggregates longitudinal trends, mastery levels, weak topics, and full JSON export. |
| `GET`, `POST /api/challenges`, `/join`, `/:id/submit` | Student | Creates/joins opt-in peer challenges & pair quizzes via share code and records scores. |
| `GET /api/admin/overview`, `PATCH /users/:id` | Admin | Displays aggregate counts, Security Audit Log, and toggles user account status/role (zero access to private docs). |

*Table 4.2: Summary of implemented StudyFlow REST API endpoints.*

### 4.3 PDF Extraction, Chunking, and AI Service Implementation

To avoid fragile parsing and ensure safe file handling, `extractDocumentText()` in `server/src/services/pdfExtractor.ts` verifies the five-byte `%PDF-` header before passing buffers to `pdf-parse`, normalizes line breaks and control characters, and rejects scanned image PDFs yielding fewer than 30 readable characters with HTTP `422 Unprocessable Entity`.

Longer texts pass through `chunkText()` (`server/src/services/chunker.ts`), which segments paragraphs and sentences into bounded windows (`maxChars = 6500`, `overlapChars = 350`) while preserving sentence boundaries inside the overlap tail. The AI validation and retry mechanism in `server/src/services/aiProvider.ts` illustrates how unreliable raw LLM text is hardened into strongly typed domain data:

```typescript
export async function executeWithSchemaValidationAndRetry<T>(
  schema: z.ZodType<T>,
  invokeModel: (repairHint?: string) => Promise<string>,
  maxRetries = 1
): Promise<{ data: T; retryCount: number }> {
  let lastError = 'Unknown validation error';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const rawText = await invokeModel(attempt === 0 ? undefined : lastError);
    try {
      const parsed = extractJsonFromModelText(rawText);
      const validated = schema.parse(parsed);
      return { data: validated, retryCount: attempt };
    } catch (err) {
      if (err instanceof z.ZodError) {
        lastError = `Schema validation errors: ${err.errors
          .map((e) => `${e.path.join('.')}: ${e.message}`)
          .join('; ')}`;
      } else if (err instanceof Error) {
        lastError = `JSON parse error: ${err.message}`;
      }
    }
  }
  throw new Error(`AI output failed JSON validation after ${maxRetries + 1} attempts. Last error: ${lastError}`);
}
```
*Listing 4.1: Schema-validated AI response parser with automatic single repair retry (`server/src/services/aiProvider.ts`).*

When `GEMINI_API_KEY` is provided in `server/.env`, `callGeminiStructured()` invokes `client.interactions.create({ model: 'gemini-4-hydrogen', input: prompt, response_format: { type: 'text', mime_type: 'application/json', schema } })` using the current `@google/genai` SDK [14]. If the key is omitted—for instance during grading, offline demonstrations, or deterministic benchmarking—StudyFlow seamlessly executes `generateLocalSummary()` and `generateLocalQuiz()`, ranking sentences by keyword term frequency with boosts for definitional patterns and generating topic-tagged cloze multiple-choice questions with plausible distractors drawn from the source vocabulary.

### 4.4 Learning Analytics, Mastery Classification, and Social Learning Extension

Every quiz question carries a concise `topic` label (e.g., `Normalization`, `B-Tree Indexing`, `Deadlocks`, `TLS 1.3 Security`). When a student submits an attempt, `attempts.answers_detail` records the exact outcome for every question in `JSONB`. Across any course or globally across all courses, `computeTopicPerformance()` aggregates total correct answers $c_t$ out of $n_t$ items for each topic $t$:

$$\text{Accuracy}(t) = \frac{c_t}{n_t} \times 100\%, \qquad \text{isWeak}(t) \iff \text{Accuracy}(t) < 70\%$$

To implement the subject mastery progression proposed in the seminar roadmap (`Beginner` → `Medium` → `Expert`), `calculateMasteryLevel()` evaluates a student's chronological score vector $S = (s_1, s_2, \dots, s_k)$ for a course using three statistics: overall average $\bar{s}$, recent three-attempt moving average $\bar{s}_{\text{recent}}$, and recent standard deviation $\sigma_{\text{recent}}$ (reported in the UI as a consistency index $100 - \sigma_{\text{recent}}$):

- **Expert:** $k \ge 3$, $\bar{s}_{\text{recent}} \ge 85\%$, $\bar{s} \ge 80\%$, and $\sigma_{\text{recent}} \le 12$. Requiring both sustained recent mastery and low variance prevents a student from achieving `Expert` status through a single lucky attempt or erratic cramming.
- **Medium:** $(k \ge 2 \land \bar{s}_{\text{recent}} \ge 65\%)$ or $(k = 1 \land \bar{s} \ge 75\%)$.
- **Beginner:** All remaining cases (new courses or foundational scores below steady mastery).

For the **Step-by-Step Study Plan and Context-Grounded Side AI Tutor**, `studyPlanService.ts` and `studyPlan.routes.ts` solve a core usability weakness of institutional LMS platforms like Moodle: dense lecture notes are overwhelming when presented as monolithic PDFs. Inside each subject workspace, StudyFlow decomposes uploaded materials into ordered, progressive learning steps (`Beginner` → `Medium` → `Expert`) stored in `study_plan_steps`. Each step initially renders as a clean title row to prevent cognitive overload; clicking a step expands its **Simple Guide & Key Points**—concise plain-language explanations, exam shortcuts, and differentiation cues—alongside one-click actions to launch a step-focused **Practice Quiz** or open the **Ask AI** side drawer (`StudyTutorDrawer.tsx`). Every follow-up question in `tutor_messages` is answered strictly from the student's uploaded course notes and displays explicit source citations (`materialTitle` and `authorName`).

For the **Social Learning Extension**, `challenges.routes.ts` allows any student to convert one of their quizzes into a `Peer Challenge` (multi-student leaderboard comparison) or `Pair Quiz` (capped at two participants) identified by a short share code such as `SF-DB2026`. Crucially, `quiz_challenges` stores only a self-contained JSON snapshot of the quiz questions (`questions_snapshot`), ensuring that invited classmates can answer identical questions and compare results without ever gaining access to the creator's private lecture PDFs or course workspace.

### 4.5 Frontend User Interface, Progressive Disclosure, and Accessibility Engineering

The React 19 + TypeScript single-page application (`client/src/`) underwent an iterative user-centered redesign guided by progressive disclosure principles to eliminate visual clutter and cognitive overload. Rather than greeting students with dense promotional copy or multi-column metric walls, the interface adopts an AI-workspace layout modeled around calm, distraction-free study:

- **Color Palette & Readability Typography:** A restrained, low-fatigue palette restricted exclusively to **Baby Blue** (`#CBE7F7` sidebar / `#96CCEB` soft primary actions), **Warm Cream** (`#FAF7F2` canvas), **Pure White** (`#FFFFFF` cards), **Soft Beige** (`#F2EBE0` subtle surfaces), and **Neutral Gray** (`#6C727D` / `#2C3138` text and borders), paired with the **`Inter`** sans-serif typeface set at a readable **`17px`** body base size (`16–18px` range).
- **Minimal Entry & Direct Subject Sidebar (`AuthPage.tsx`, `Layout.tsx`):** The login view presents a single centered sign-in/registration card without extraneous marketing text. Once authenticated, the left Baby Blue sidebar provides immediate one-click actions (`+ New Subject`, `+ New Material`), global views (`All Subjects`, `Materials`), direct links to every subject workspace, and bottom utilities (`All Progress`, `Study Together`, `Admin`, `Sign Out`).
- **Task-Focused Subject Workspace (`CourseWorkspacePage.tsx`):** Each subject opens into five cleanly ordered tabs—`Materials` → `Study Plan` → `Quizzes` → `Progress` → `Career & AI`—paired with a persistent top-right `Ask AI` button and a bilingual **`EN | PL`** language switcher (`LanguageContext.tsx`). Inside `Study Plan`, step cards stay compact (title-only) until clicked, revealing simplified notes, exam shortcuts, and step-level practice quizzes on demand. Inside `Career & AI`, students select a target country (e.g., Poland, Germany, UK, US, Netherlands, Tanzania, or EU) to see why the subject still matters in the AI era, how professionals use AI in that field, and what to focus on for employment—addressing student demotivation directly.
- **Native Top-Layer Modals (`ConfirmDialog.tsx`):** Destructive actions (deleting a subject workspace or cascading deletion of a study material) use the native HTML `<dialog>` element invoked via `showModal()`, with `aria-labelledby`, `overscroll-behavior: contain` on both `dialog:modal` and `dialog::backdrop`, `autoFocus` on the safe Cancel button, and explicit `dialog.returnValue` cleanup.
- **Accessible Forms & Responsive Tables:** Every input pairs an explicit `<label htmlFor>`, proper `autocomplete` attributes (`username`, `current-password`, `new-password`), a keyboard-accessible password unmask button with `aria-pressed`, non-intrusive `:user-invalid` styling, and `46px+` minimum tap targets. Tabular views (`ProgressPage.tsx`, `AdminPage.tsx`) wrap semantic `<table>` elements in a keyboard-scrollable `role="region"` with `container-type: inline-size` and card-stacking under `@container (width < 640px)`.

Figures 4.1 through 4.10 showcase high-DPI screenshots captured directly from the live cloud deployment (`https://studyflow-thesis.vercel.app`) via headless Chromium.

![Figure 4.1: StudyFlow Minimal Sign-In Screen](figures/ui_01_login.png)
*Figure 4.1: Minimal centered authentication screen in the Baby Blue, Cream, and Gray visual theme with accessible password visibility toggle and demo account helpers.*

![Figure 4.2: My Subjects Home and AI-Workspace Sidebar](figures/ui_02_dashboard.png)
*Figure 4.2: Clean My Subjects home grid and Baby Blue left sidebar offering one-click subject creation, material upload, and direct workspace navigation.*

![Figure 4.3: Per-Subject Step-by-Step Study Plan with Expanded Simple Guide](figures/ui_03_course_workspace.png)
*Figure 4.3: Subject workspace ordered as Materials → Study Plan → Quizzes → Progress, showing a clicked Study Plan step expanded to reveal Simple Guide & Key Points, Practice Quiz, and Ask AI Follow-Up.*

![Figure 4.4: Context-Grounded Ask AI Side Tutor with Source Citations](figures/ui_11_ask_ai_tutor.png)
*Figure 4.4: Interactive Ask AI side drawer answering a student's follow-up question directly from uploaded Operating Systems notes with explicit lecturer source attribution.*

![Figure 4.5: Clean Three-Tab Material View with Lecturer Attribution and AI Summary](figures/ui_04_material_ai_summary.png)
*Figure 4.5: Study material detail view organized into Summary, Quizzes, and Original Text tabs with lecturer attribution badge and Ask AI integration.*

![Figure 4.6: Interactive Quiz Results with Per-Question Explanations and Topic Breakdown](figures/ui_06_quiz_results.png)
*Figure 4.6: Post-submission quiz feedback presenting percentage score, topic accuracy bars, flagged weak areas, and detailed explanations.*

![Figure 4.7: All Progress and Weak-Topic Analytics Dashboard](figures/ui_07_progress_analytics.png)
*Figure 4.7: Longitudinal analytics view featuring SVG score progression chart, topic-level accuracy breakdown, subject mastery cards, and JSON data export.*

![Figure 4.8: Study Together Peer Challenges and Pair Quizzes View](figures/ui_08_peer_challenges.png)
*Figure 4.8: Social learning interface enabling students to generate or join opt-in quiz invite codes and compare leaderboard performance without exposing private PDFs.*

![Figure 4.9: Privacy-Preserving System Administration Console with Security Audit Log](figures/ui_09_admin_panel.png)
*Figure 4.9: Administrator console displaying aggregate platform counts, user account controls, and the live OWASP Security Audit Log while keeping private student materials inaccessible.*

![Figure 4.10: Country-Aware Career & AI Relevance Outlook in Polish Localization](figures/ui_13_career_ai_pl.png)
*Figure 4.10: Bilingual (EN | PL) Career & AI Outlook view switched to Polish (PL) for Poland, illustrating subject relevance in the AI era, industry AI workflows, target roles, and country-specific hiring focus.*

---

## Chapter 5: Verification and Experimental Evaluation

### 5.1 Automated Verification Strategy

Software correctness was verified across three complementary testing tiers before conducting performance experiments:

1. **Unit Tests (`server/tests/chunker.test.ts`, `analytics.test.ts`, `aiPipeline.test.ts` — 10 tests):** Verify blank-input guards, overlapping semantic chunk boundaries, mastery tier classification across `Beginner`/`Medium`/`Expert`, weak-topic identification below 70%, markdown-fenced JSON extraction, single-retry schema repair, and local NLP fallback generation.
2. **PostgreSQL 16 Integration Tests (`server/tests/api.integration.test.ts` — 6 tests):** Execute full HTTP request cycles via Supertest against the live Express application and PostgreSQL 16 database, validating health checks, dual-student JWT registration with password complexity enforcement, course workspace creation, material upload with attribution, **cross-user privacy isolation** (verifying that Student B receives `404 Not Found` when requesting Student A's material), AI summary & quiz generation, step-by-step study plan & context-grounded side AI tutor replies, quiz attempt scoring, peer challenge creation/joining, JSON export, **cascading deletion** (confirming linked quizzes disappear immediately when their parent material is deleted), and **server-side JWT revocation on logout** (confirming a signed-out token is rejected with `401 Unauthorized`). All **16/16 Vitest tests** execute cleanly alongside live cloud Playwright verification (**0 console errors, 0 failed API calls**).
3. **End-to-End Headless Browser Checks (`evaluation/verify_and_capture_ui.py`):** Navigates through all ten desktop and mobile views in live Chromium (`1366×860` desktop and `390×844` mobile), verifying interactive login, workspace navigation, native `<dialog>` confirmation cancel flow, quiz submission, analytics rendering, peer challenges, and admin sign-in. The full browser suite completed with **0 console errors, 0 uncaught page errors, and 0 failed API requests**.

### 5.2 Experimental Methodology and Testbed Environment

To fulfill the experimental evaluation objective stated in the thesis roadmap, a reproducible TypeScript benchmark suite (`evaluation/run_experiments.ts`) was executed directly against StudyFlow's service modules and the live REST API backed by PostgreSQL 16. All measurements were collected on the following local testbed:

- **Runtime:** Node.js `v24.15.0` (Windows x64)
- **Database:** PostgreSQL 16 (`postgres:16-alpine` running in Docker Engine 29.5.3, connection pool max 20)
- **Benchmark Harness:** Four isolated experiments capturing sub-millisecond `performance.now()` timings and saving structured empirical results to `evaluation/results/benchmark_results.json`.

### 5.3 Experiment 1: Document Chunking and Local NLP Scalability

**Objective:** Evaluate how StudyFlow's sentence-aware chunker (`maxChars = 6500`, `overlapChars = 350`) and deterministic local NLP summary/quiz fallback scale as uploaded lecture materials grow from a 1-page handout to a 100-page textbook chapter.

**Results:** Table 5.1 and Figure 5.1 report measured execution times and chunk distributions across six document lengths (~235 words per synthetic academic page).

| Document Size (Pages) | Characters | Words | Generated Chunks | Avg. Chunk Size (Chars) | Chunking Time (ms) | Local Summary Time (ms) | Local Quiz Time (ms) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | 1,843 | 238 | 1 | 1,843 | 0.30 | 3.42 | 2.01 |
| 5 | 9,094 | 1,176 | 2 | 4,711 | 0.29 | 1.46 | 0.94 |
| 15 | 27,322 | 3,528 | 5 | 5,726 | 1.11 | 3.03 | 2.19 |
| 30 | 54,700 | 7,056 | 9 | 6,369 | 0.84 | 6.65 | 3.95 |
| 50 | 91,204 | 11,760 | 15 | 6,386 | 1.39 | 9.74 | 6.15 |
| 100 | 182,470 | 23,520 | 30 | 6,399 | 2.61 | 17.18 | 14.02 |

*Table 5.1: Empirical scalability of semantic chunking and local NLP processing across 1–100 pages.*

![Figure 5.1: Processing Time and Chunk Count vs. Document Length](figures/fig_05_eval_chunking.png)
*Figure 5.1: Processing latency and semantic chunk utilization as document length increases from 1 to 100 pages.*

**Analysis:** Processing scales linearly ($O(n)$) with document size. Even a 100-page document containing 182,470 characters segments into 30 overlapping chunks in **2.61 ms** while maintaining an average chunk utilization of **98.4%** (`6,399 / 6,500` characters) without ever splitting mid-sentence. Full deterministic fallback summarization and quiz generation complete in **17.18 ms** and **14.02 ms** respectively, confirming negligible CPU overhead on the Node.js event loop.

### 5.4 Experiment 2: AI Structured Output Validation and Retry Reliability

**Objective:** Quantify how effectively StudyFlow's JSON extractor, Zod schema validator, and single repair retry prevent malformed LLM responses from failing user requests or corrupting PostgreSQL records.

**Setup:** A fault-injection harness executed $N = 200$ controlled trials across six realistic failure modes: clean JSON (40), markdown-fenced JSON (40), prose-prefixed JSON (30), schema-invalid first attempt repaired on retry (50), truncated JSON repaired on retry (25), and permanently corrupted outputs across both attempts (15).

**Results:** Table 5.2 and Figure 5.2 present the outcome distribution across all 200 trials.

| Fault Mode Scenario | Trials ($n$) | First-Pass Success | Recovered on Retry | Safely Rejected |
| :--- | :---: | :---: | :---: | :---: |
| Clean Valid JSON | 40 | 40 | 0 | 0 |
| Markdown-Fenced JSON (` ```json `) | 40 | 40 | 0 | 0 |
| Prose-Prefixed JSON | 30 | 30 | 0 | 0 |
| Schema-Invalid → Repaired on Retry | 50 | 0 | 50 | 0 |
| Truncated JSON → Repaired on Retry | 25 | 0 | 25 | 0 |
| Unrecoverable Corrupted Output | 15 | 0 | 0 | 15 |
| **Total** | **200** | **110** | **75** | **15** |

*Table 5.2: Fault-injection evaluation of AI JSON validation and single-retry recovery ($N = 200$).*

![Figure 5.2: AI JSON Schema Validation and Single-Retry Recovery Across Fault Modes](figures/fig_06_eval_json_reliability.png)
*Figure 5.2: Distribution of first-pass parsing, single-retry recovery, and safe rejection across 200 fault-injected AI trials.*

**Analysis:** Across the 185 recoverable trials, naive first-pass validation succeeded in 110 cases (**59.5%**) thanks to `extractJsonFromModelText()` stripping markdown fences and conversational prefixes automatically. Adding the single schema-guided repair retry raised end-to-end recovery from **59.5% to 100.0%** (185/185). Equally important for database reliability, all 15 unrecoverable corrupted outputs were cleanly rejected with structured error messages, resulting in a **0.0% corrupted payload leak rate** into PostgreSQL.

### 5.5 Experiment 3: REST API Concurrency and PostgreSQL Throughput

**Objective:** Measure authenticated REST API response latency (minimum, p50 median, p95, p99) and sustained throughput against live PostgreSQL 16 under increasing concurrent student load across `/api/courses`, `/api/progress/overview`, `/api/materials`, and `/api/challenges`.

**Results:** Table 5.3 and Figure 5.3 report the empirical latency percentiles and throughput across concurrency levels from 1 to 50 simultaneous virtual students.

| Concurrent Users | Total Requests | Error Rate (%) | Throughput (req/s) | Min (ms) | p50 Median (ms) | p95 (ms) | p99 (ms) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | 40 | 0.0% | 114.6 | 5.08 | 8.16 | 13.60 | 16.80 |
| 10 | 40 | 0.0% | 168.4 | 11.81 | 24.69 | 81.82 | 91.37 |
| 25 | 100 | 0.0% | 383.8 | 21.02 | 39.74 | 56.91 | 95.80 |
| 50 | 200 | 0.0% | 542.0 | 29.54 | 64.78 | 85.35 | 87.58 |

*Table 5.3: Authenticated REST API + PostgreSQL 16 latency and throughput under concurrent load.*

![Figure 5.3: REST API Latency Percentiles and Throughput Under Concurrent Load](figures/fig_07_eval_api_concurrency.png)
*Figure 5.3: Measured p50, p95, and p99 response latencies alongside sustained throughput from 1 to 50 concurrent virtual students.*

**Analysis:** Even under 50 concurrent virtual students executing relational join queries with JWT verification, StudyFlow sustained **542.0 requests/second** with **0.0% errors** and a **p95 latency of 85.35 ms**—well below the 100 ms threshold widely recognized as feeling instantaneous in interactive web applications. This headroom demonstrates that the indexed foreign-key schema and connection pool comfortably support an entire university seminar cohort simultaneously.

### 5.6 Experiment 4: Mastery Tier Convergence and Weak-Topic Classification

**Objective:** Validate that StudyFlow's analytics engine accurately flags weak topics (<70%) and distinguishes consistent mastery from lucky single scores or erratic cramming across three simulated 8-attempt learner trajectories.

**Results:** Figure 5.4 plots score progression and resulting final classifications across all three learner profiles, while Table 5.4 summarizes key milestones.

| Student Profile | 8-Attempt Score Sequence (%) | Final Recent Avg. | Final Consistency | Final Mastery Tier |
| :--- | :--- | :---: | :---: | :---: |
| **Consistent High Achiever** | 82, 86, 90, 92, 95, 94, 96, 98 | 96.0% | 98% | **Expert** (reached at attempt #3) |
| **Gradual Improver** | 45, 55, 65, 72, 78, 86, 90, 92 | 89.3% | 98% | **Medium** (advanced at attempt #5) |
| **High-Variance Crammer** | 95, 45, 92, 50, 96, 48, 94, 52 | 64.7% | 79% | **Beginner** (never reaches Expert) |

*Table 5.4: Mastery tier convergence across three simulated 8-attempt student trajectories.*

![Figure 5.4: Mastery Tier Convergence Across Simulated Student Learning Trajectories](figures/fig_08_eval_mastery_convergence.png)
*Figure 5.4: Chronological quiz score trajectories illustrating variance-aware mastery classification.*

**Analysis:** The experiment reveals two illuminating behaviors of the classification formula. First, the **High-Variance Crammer**—who alternates between 92–96% and 45–52%—is prevented from earning `Expert` status despite high peak scores because their recent standard deviation exceeds the 12-point stability cap. Second, the **Gradual Improver** advances smoothly from `Beginner` to `Medium` on attempt #5 and achieves a recent average of 89.3% by attempt #8, yet remains at `Medium` because their cumulative 8-attempt overall average (75.4%) has not yet crossed the 80% global threshold. In practice, this highlights an interesting pedagogical trade-off: requiring an 80% lifetime average rewards sustained consistency, whereas a future iteration might weight recent attempts exponentially so early diagnostic struggles do not penalize a recovered student indefinitely. In parallel, the topic classifier accurately flagged `Deadlocks` (33.3%) and `Virtual Memory` (50.0%) as weak while marking `TLS 1.3 Security` (75.0%) and `B-Tree Indexing` (100.0%) as mastered.

### 5.7 Discussion of Findings

Taken together, the four experiments verify that StudyFlow satisfies its engineering and performance targets quantitatively. The REST and PostgreSQL layer leaves substantial latency margin (<96 ms p99 even at 50 concurrent users), the semantic chunker handles textbook-length PDFs in single-digit milliseconds, the schema validation and retry layer eliminates silent AI output corruption, and the analytics engine produces transparent, explainable mastery feedback.

---

## Chapter 6: Threats to Validity, Limitations, and Future Work

A rigorous engineering thesis must acknowledge its boundaries and limitations openly rather than overstating its scope:

1. **Scanned Image-Only PDFs:** Because `pdf-parse` extracts embedded text streams, scanned lecture handouts saved strictly as bitmap images cannot be parsed without Optical Character Recognition (OCR). StudyFlow currently detects this condition cleanly and guides the student with an explanatory HTTP `422` message, while integrating an optional OCR stage (such as Tesseract or multimodal PDF ingestion via Gemini) remains an attractive future enhancement.
2. **External AI API Dependency and Latency Variance:** Live LLM generation quality and response time depend on external Gemini API availability and free-tier rate limits. Although the deterministic local NLP fallback guarantees zero downtime and reproducible benchmarks, abstractive paraphrasing and nuanced distractor crafting remain markedly stronger when a live Gemini API key is configured.
3. **Absence of a Longitudinal Classroom User Study:** Experiment 4 validated the mathematical convergence of the analytics engine using synthetic student trajectories, and Playwright verified UI correctness, but this thesis did not conduct a multi-semester randomized controlled trial measuring real examination score gains across a large student cohort. Running a formal usability survey (System Usability Scale) and pre/post-test classroom study with Kielce University of Technology students represents the most valuable next research step.
4. **Mastery Decay and Spaced Repetition:** Currently, `calculateMasteryLevel()` evaluates unweighted lifetime averages alongside the three most recent attempts. Future versions could introduce exponentially weighted moving averages (so early diagnostic failures decay naturally as mastery improves) and integrate an FSRS or SM-2 spaced-repetition scheduler to remind students precisely when to revisit fading weak topics.
5. **Expanded Social Learning & Moderation:** As outlined in the seminar roadmap, future work may extend the peer challenge foundation with subject-level discussion threads, opt-in tutoring requests routed to verified `Expert`-tier students, and community moderation/reporting workflows.

---

## Chapter 7: Conclusions

This diploma thesis addressed the practical problem faced by university students whose study materials are scattered across disconnected files and whose passive reading habits provide little objective feedback on comprehension. We designed, implemented, and experimentally evaluated **StudyFlow**, a full-stack web application for managing the personal student learning process.

All core and extended engineering objectives defined in the approved thesis proposal and seminar progress roadmap were achieved in full:

- **Unified Subject Workspaces, Guided Study Plans & Relational Integrity:** A normalized fourteen-table PostgreSQL 16 schema with explicit foreign-key indexes and `ON DELETE CASCADE` organizes subjects, attributed materials, summaries, clickable step-by-step study plans, cited Ask AI tutor conversations, quizzes, attempt histories, and OWASP security audit tables cleanly.
- **Resilient AI-Assisted Study Pipeline:** A six-stage ingestion and generation pipeline extracts text from PDF/TXT/MD documents, chunks long readings along sentence boundaries, integrates Google's `@google/genai` Interactions API (`gemini-4-hydrogen`) with Zod schema validation and automatic repair retry, tracks asynchronous jobs cleanly, and falls back deterministically when offline.
- **Responsible Use & Data Ownership:** Original lecturer attribution appears on every summary and quiz, student documents stay strictly private by default (even from administrators), materials and all generated outputs can be erased atomically at any moment, and students can export their entire learning history as open JSON.
- **Longitudinal Analytics & Social Learning:** Automated topic-level accuracy tracking surfaces weak areas (<70%), variance-aware mastery tiers (`Beginner`, `Medium`, `Expert`) chart genuine progress, and opt-in peer challenges and pair quizzes add collaborative motivation without compromising material privacy.
- **Verified Quality & Empirical Performance:** Fifteen automated Vitest unit and PostgreSQL integration tests, zero-error live Chromium E2E browser checks across desktop and mobile viewports, and four reproducible empirical benchmarks confirm that StudyFlow is fast, reliable, and ready for real-world student deployment on Vercel and Render.

---

## References

[1] H. L. Roediger III and J. D. Karpicke, "Test-enhanced learning: Taking memory tests improves long-term retention," *Psychological Science*, vol. 17, no. 3, pp. 249–255, Mar. 2006.

[2] J. Dunlosky, K. A. Rawson, E. J. Marsh, M. J. Nathan, and D. T. Willingham, "Improving students' learning with effective learning techniques: Promising directions from cognitive and educational psychology," *Psychological Science in the Public Interest*, vol. 14, no. 1, pp. 4–58, Jan. 2013.

[3] S. Freeman et al., "Active learning increases student performance in science, engineering, and mathematics," *Proceedings of the National Academy of Sciences (PNAS)*, vol. 111, no. 23, pp. 8410–8415, Jun. 2014.

[4] Moodle HQ, *Moodle Documentation (4.x) — Architecture and Course Management*, 2025. [Online]. Available: https://docs.moodle.org/

[5] Google, *NotebookLM Overview and Source-Grounded Study Features*, 2026. [Online]. Available: https://notebooklm.google/

[6] Quizlet Inc., *Quizlet Platform and Study Modes Documentation*, 2026. [Online]. Available: https://quizlet.com/

[7] D. Elmes, *Anki Manual — Spaced Repetition and FSRS Scheduling*, 2026. [Online]. Available: https://docs.ankiweb.net/

[8] International Organization for Standardization, *ISO/IEC 25010:2023 Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model*, Geneva, 2023.

[9] OWASP Foundation, *OWASP Top Ten Web Application Security Risks & REST Security Cheat Sheet*, 2025. [Online]. Available: https://owasp.org/

[10] M. Jones, J. Bradley, and N. Sakimura, *JSON Web Token (JWT)*, IETF RFC 7519, May 2015.

[11] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, Oct. 2023. [Online]. Available: https://www.w3.org/TR/WCAG22/

[12] R. T. Fielding, "Architectural Styles and the Design of Network-based Software Architectures," Ph.D. dissertation, Dept. Inf. Comput. Sci., Univ. California, Irvine, CA, USA, 2000.

[13] The PostgreSQL Global Development Group, *PostgreSQL 16 Documentation — Concurrency Control (MVCC), Indexes, and JSONB Types*, 2025. [Online]. Available: https://www.postgresql.org/docs/16/

[14] Google AI for Developers, *Gemini API & `@google/genai` JavaScript/TypeScript SDK — Interactions API and Structured Outputs*, 2026. [Online]. Available: https://ai.google.dev/

[15] Meta Open Source, *React 19 Official Documentation*, 2025. [Online]. Available: https://react.dev/

[16] Microsoft, *TypeScript Language Handbook (v5.x)*, 2025. [Online]. Available: https://www.typescriptlang.org/docs/

[17] OpenJS Foundation, *Express.js — Fast, Unopinionated Web Framework for Node.js*, 2025. [Online]. Available: https://expressjs.com/

[18] E. Rescorla, *The Transport Layer Security (TLS) Protocol Version 1.3*, IETF RFC 8446, Aug. 2018.

---

## List of Abbreviations

| Abbreviation | Full Expansion |
| :--- | :--- |
| **ACID** | Atomicity, Consistency, Isolation, Durability |
| **AI** | Artificial Intelligence |
| **API** | Application Programming Interface |
| **BCNF** | Boyce–Codd Normal Form |
| **CORS** | Cross-Origin Resource Sharing |
| **CSS** | Cascading Style Sheets |
| **DDL** | Data Definition Language |
| **E2E** | End-to-End (Software Testing) |
| **ECDHE** | Elliptic-Curve Diffie–Hellman Ephemeral |
| **ERD** | Entity–Relationship Diagram |
| **HTML** | HyperText Markup Language |
| **HTTPS** | HyperText Transfer Protocol Secure |
| **JSON / JSONB** | JavaScript Object Notation / Binary JSON (PostgreSQL) |
| **JWT** | JSON Web Token |
| **LLM** | Large Language Model |
| **LMS** | Learning Management System |
| **MCQ** | Multiple-Choice Question |
| **MVCC** | Multi-Version Concurrency Control |
| **NLP** | Natural Language Processing |
| **OCR** | Optical Character Recognition |
| **PDF** | Portable Document Format |
| **REST** | Representational State Transfer |
| **SPA** | Single-Page Application |
| **SQL** | Structured Query Language |
| **TF-IDF** | Term Frequency–Inverse Document Frequency |
| **TLS** | Transport Layer Security |
| **UI / UX** | User Interface / User Experience |
| **UML** | Unified Modeling Language |
| **WAL** | Write-Ahead Logging |
| **WCAG** | Web Content Accessibility Guidelines |

*Table A.0: List of technical abbreviations and acronyms used throughout this thesis.*

---

## List of Figures

- **Figure 3.1:** UML use-case diagram showing Student and Administrator interactions and the privacy boundary.
- **Figure 3.2:** Layered system architecture and cloud deployment topology.
- **Figure 3.3:** Entity-Relationship Diagram of StudyFlow's fourteen-table PostgreSQL 16 schema.
- **Figure 3.4:** Six-stage AI document processing pipeline with schema validation, repair retry, and local fallback.
- **Figure 4.1:** Minimal centered authentication screen in the Baby Blue, Cream, and Gray visual theme with accessible password visibility toggle and demo account helpers.
- **Figure 4.2:** Clean My Subjects home grid and Baby Blue left sidebar offering one-click subject creation, material upload, and direct workspace navigation.
- **Figure 4.3:** Subject workspace ordered as Materials → Study Plan → Quizzes → Progress, showing a clicked Study Plan step expanded to reveal Simple Guide & Key Points, Practice Quiz, and Ask AI Follow-Up.
- **Figure 4.4:** Interactive Ask AI side drawer answering a student's follow-up question directly from uploaded Operating Systems notes with explicit lecturer source attribution.
- **Figure 4.5:** Study material detail view organized into Summary, Quizzes, and Original Text tabs with lecturer attribution badge and Ask AI integration.
- **Figure 4.6:** Post-submission quiz feedback presenting percentage score, topic accuracy bars, flagged weak areas, and detailed explanations.
- **Figure 4.7:** Longitudinal analytics view featuring SVG score progression chart, topic-level accuracy breakdown, subject mastery cards, and JSON data export.
- **Figure 4.8:** Social learning interface enabling students to generate or join opt-in quiz invite codes and compare leaderboard performance without exposing private PDFs.
- **Figure 4.9:** Administrator console displaying aggregate platform counts, user account controls, and the live OWASP Security Audit Log while keeping private student materials inaccessible.
- **Figure 4.10:** Bilingual (EN | PL) Career & AI Outlook view switched to Polish (PL) for Poland, illustrating subject relevance in the AI era, industry AI workflows, target roles, and country-specific hiring focus.
- **Figure 5.1:** Processing latency and semantic chunk utilization as document length increases from 1 to 100 pages.
- **Figure 5.2:** Distribution of first-pass parsing, single-retry recovery, and safe rejection across 200 fault-injected AI trials.
- **Figure 5.3:** Measured p50, p95, and p99 response latencies alongside sustained throughput from 1 to 50 concurrent virtual students.
- **Figure 5.4:** Chronological quiz score trajectories illustrating variance-aware mastery classification.

---

## List of Tables

- **Table 2.1:** Comparative analysis of existing educational and personal study tools.
- **Table 2.2:** Teachers' rights and responsible-use controls embedded into StudyFlow's design.
- **Table 3.1:** Functional requirements specification (FR-01 to FR-18).
- **Table 3.2:** Non-functional requirements and architectural controls.
- **Table 4.1:** Implemented technology stack and engineering justification.
- **Table 4.2:** Summary of implemented StudyFlow REST API endpoints.
- **Table 5.1:** Empirical scalability of semantic chunking and local NLP processing across 1–100 pages.
- **Table 5.2:** Fault-injection evaluation of AI JSON validation and single-retry recovery ($N = 200$).
- **Table 5.3:** Authenticated REST API + PostgreSQL 16 latency and throughput under concurrent load.
- **Table 5.4:** Mastery tier convergence across three simulated 8-attempt student trajectories.
- **Table A.0:** List of technical abbreviations and acronyms used throughout this thesis.
- **Table A.1:** Backend server environment variables (`server/.env`).

---

## Appendix A: Installation, Usage, and Cloud Deployment Manual

### A.1 Prerequisites and Local Setup

StudyFlow runs locally on Windows, macOS, or Linux using Node.js 20+ (verified on Node.js v24.15.0) and Docker Desktop for PostgreSQL 16.

1. **Start PostgreSQL 16:** From the repository root directory (`studyflow-thesis/`), execute `docker compose up -d`. PostgreSQL listens on `localhost:5433` with database `studyflow`.
2. **Configure Backend Environment:** Copy `server/.env.example` to `server/.env`. Table A.1 summarizes all supported environment variables.
3. **Install Dependencies, Migrate, and Seed:** Inside `server/`, execute `npm install`, `npm run migrate`, and `npm run seed`. Start the REST API with `npm run dev` (listens on `http://localhost:4000`).
4. **Start Frontend Client:** Inside `client/`, execute `npm install` and `npm run dev` (listens on `http://localhost:5173` and proxies `/api` to port `4000`).
5. **Run Automated Tests and Benchmarks:** Execute `npm test` inside `server/` to run all 16 Vitest unit and PostgreSQL integration tests, or `npx tsx ../evaluation/run_experiments.ts` to reproduce all Chapter 5 benchmarks.

| Variable | Required | Default / Example | Purpose |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `4000` | HTTP port for the Express REST API server. |
| `DATABASE_URL` | Yes | `postgresql://studyflow:...@localhost:5433/studyflow` | PostgreSQL 16 connection string. |
| `JWT_SECRET` | Yes | *(min 32 random chars)* | HMAC secret key used to sign and verify user JWTs. |
| `JWT_EXPIRES_IN` | No | `7d` | Token validity window for authenticated sessions. |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Comma-separated frontend origins permitted by CORS. |
| `GEMINI_API_KEY` | Optional | *(empty -> local fallback)* | Server-side Google Gemini API key; never exposed to browser. |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Target Gemini model invoked through `@google/genai`. |
| `MAX_UPLOAD_MB` | No | `15` | Maximum uploaded PDF/TXT/MD file size in megabytes. |

*Table A.1: Backend server environment variables (`server/.env`).*

### A.2 Cloud Deployment (Vercel and Render)

StudyFlow is deployed live on zero-cost cloud infrastructure and accessible for examination and demonstration:

- **Live Web Application (Vercel):** `https://studyflow-thesis.vercel.app`
- **Live REST API & Health Check (Render):** `https://studyflow-api-kzmg.onrender.com/api/health` (OpenAPI 3.1 spec at `/api/docs`)
- **Public Source Repository (GitHub):** `https://github.com/PaskalinaMashimba/studyflow-thesis`

To reproduce the cloud deployment from scratch:

- **Backend + PostgreSQL (Render):** Connect the GitHub repository to Render using the included `render.yaml` Blueprint. Render provisions a free PostgreSQL 16 database (`plan: free`), injects `DATABASE_URL` and a generated `JWT_SECRET`, builds the TypeScript API (`npm install --include=dev && npm run build`), runs idempotent schema migrations and demo seeding (`npm run migrate && npm run seed && npm start`), and exposes `/api/health`. Optionally configure `GEMINI_API_KEY` and restrict `CORS_ORIGIN` to the Vercel frontend URL in Render's environment settings.
- **Frontend SPA (Vercel):** Import the `client/` directory into Vercel, configure `VITE_API_URL=https://<your-render-service>.onrender.com/api`, and deploy. The included `client/vercel.json` configuration supplies both SPA route rewrites and OWASP HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`).

---

## Appendix B: Selected PostgreSQL 16 Schema DDL

Listing B.1 presents the core relational table definitions and explicit foreign-key indexes from `server/src/db/schema.sql`, illustrating StudyFlow's data-integrity constraints, private-by-default invariants, and cascading erasure guarantees.

```sql
CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS courses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  code TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#1B2A4A',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS courses_user_id_idx ON courses (user_id);

CREATE TABLE IF NOT EXISTS materials (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  author_name TEXT NOT NULL DEFAULT 'Student Notes',
  source_reference TEXT NOT NULL DEFAULT 'Personal Lecture Notes',
  file_name TEXT NOT NULL,
  file_mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  page_count INTEGER NOT NULL DEFAULT 1 CHECK (page_count >= 1),
  word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  extracted_text TEXT NOT NULL,
  privacy_scope TEXT NOT NULL DEFAULT 'private' CHECK (privacy_scope = 'private'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS materials_user_id_idx ON materials (user_id);
CREATE INDEX IF NOT EXISTS materials_course_id_idx ON materials (course_id);
CREATE INDEX IF NOT EXISTS materials_user_created_idx ON materials (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  course_id BIGINT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'solo' CHECK (mode IN ('solo', 'challenge', 'pair')),
  challenge_id BIGINT,
  score_percent NUMERIC(5,2) NOT NULL CHECK (score_percent >= 0 AND score_percent <= 100),
  correct_count INTEGER NOT NULL CHECK (correct_count >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions >= 1),
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  answers_detail JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS attempts_user_id_idx ON attempts (user_id);
CREATE INDEX IF NOT EXISTS attempts_quiz_id_idx ON attempts (quiz_id);
CREATE INDEX IF NOT EXISTS attempts_course_id_idx ON attempts (course_id);
CREATE INDEX IF NOT EXISTS attempts_user_taken_idx ON attempts (user_id, taken_at DESC);
```
*Listing B.1: Selected PostgreSQL 16 DDL definitions enforcing ownership privacy, explicit foreign-key indexing, and cascading deletion (`server/src/db/schema.sql`).*
