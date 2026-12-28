# CertiVault Interview Handbook

A fresher-friendly preparation guide for **Software Engineer, Full Stack Developer and AI/ML Engineer** interviews.

Read the project first, then practice explaining your decisions aloud. The answers are starting points. Be ready to describe what you personally built, how you verified it and what you would improve.

[Project overview](README.md) · [Two-day plan](#two-day-plan) · [Project questions](#project-and-architecture) · [AI and ML](#ai-and-ml-fundamentals) · [Five stories](#five-interview-stories)

## How to use this guide

- **Implemented** means the feature is present in this repository.
- **Proposed** means a design you can discuss. Do not claim you shipped or measured it.
- Answer in this order when possible — problem, choice, trade-off, evidence.
- Keep answers around 60 seconds, then let the interviewer ask for detail.

## 60-second project introduction

> CertiVault is a document management workspace built with React, TypeScript and Express. MongoDB stores metadata and access records, while files use S3 or local storage. Redis and BullMQ support background work such as email and notifications. Users can organize documents, track verification records and invite viewers to all or selected files. I worked on access checks, search behavior and preview usability. I can explain the request flow, the trade-offs and the tests behind those changes.

Adapt the last sentence to your actual contribution. Explain the opt-in OCR pipeline separately from the planned semantic search feature.

## Two-day plan

| Time | Focus | Practice |
| --- | --- | --- |
| Day 1, morning | Project architecture and request flow | Draw browser → API → database/storage and queue → worker. Explain one upload and one shared preview. |
| Day 1, afternoon | JavaScript, TypeScript, HTTP and security | Answer the framework, authentication and authorization questions without notes. |
| Day 1, evening | Project stories | Tell each story in 90 seconds. Open the referenced files and verify your claims. |
| Day 2, morning | ML, LLMs and RAG | Explain training vs inference, embeddings, retrieval, evaluation and privacy. |
| Day 2, afternoon | Coding and system design | Solve the exercises below and design a document search service. |
| Day 2, evening | Mock interview | Record a project introduction, two stories and a design answer. Review gaps and sleep. |

## Project and architecture

**Q. What problem does CertiVault solve?**

It centralizes documents and metadata, records verification status and lets owners share access with selected people. The backend checks access on each protected request.

**Q. Walk through an upload.**

The browser submits a file and metadata to the API. The API authenticates the user, validates the upload and stores file bytes through the configured storage provider. MongoDB stores metadata and ownership. Background work can handle notifications. A production design also needs cleanup when storage succeeds but metadata persistence fails.

**Q. Why store file bytes in S3 and metadata in MongoDB?**

S3 is suited to object storage and durable file retrieval. MongoDB supports queries over document metadata and ownership. Keeping a storage key in the database avoids returning entire files in list responses. Local disk is useful for development and needs persistence in deployment.

**Q. Why split the API and worker?**

Email can be slow or temporarily unavailable. A queue lets the API respond without waiting for delivery. Workers need retry limits, monitoring and idempotent processing. A queued job does not guarantee delivery.

**Q. What would break if Redis went down?**

Queue processing becomes unavailable or delayed. The behavior depends on the route and configuration. I would check readiness, queue depth and failed jobs, then restore Redis and safely retry eligible jobs.

**Q. Why a modular monolith?**

The API is organized by domain inside one backend. It is easier to develop and deploy for a small project. A separate service can make sense when workloads need independent scaling or ownership.

**Cross-question — when would you split a service?**

When profiling shows a distinct bottleneck, such as CPU-heavy OCR, or teams need independent release cycles. A worker process is already a useful isolation boundary.

## APIs and framework choices

**Q. Is REST an API framework?**

No. REST is an architectural style. An HTTP API can use resource-oriented URLs and methods. Express and FastAPI are frameworks that can implement such APIs.

**Q. What is the difference between REST and FastAPI?**

REST describes design constraints. FastAPI is a Python framework for building APIs. CertiVault uses Express with TypeScript for its HTTP API. Both Express and FastAPI can serve resource-oriented endpoints.

**Q. Why Express instead of FastAPI?**

The frontend and backend share the TypeScript ecosystem, and the project already uses Express middleware and Node libraries. FastAPI offers Python type-based validation and automatic OpenAPI documentation. I would consider a Python service if an ML workload actually required it.

**Cross-question — is FastAPI always faster?**

No. Latency depends on the workload, database, network, concurrency and implementation. Benchmark the same workload and compare throughput and tail latency.

**Q. What do GET, POST, PATCH and DELETE mean?**

GET retrieves a resource, POST commonly creates or triggers an action, PATCH partially updates and DELETE removes a resource. GET should be safe. Repeated DELETE requests should have the same intended final effect.

**Q. What do 401, 403, 404, 409 and 429 mean?**

401 means authentication is required or invalid. 403 means access is denied. 404 can hide the existence of a resource. 409 signals a state conflict. 429 signals rate limiting.

**Q. Why validate requests on the server?**

Browser validation is for usability and can be bypassed. The server must validate identifiers, file limits and allowed fields before using them.

**Q. What is Express middleware?**

A function in the request-response chain. Authentication middleware can attach the user to the request or reject it. It must send a response or call next. Error middleware handles failures consistently.

**Q. How would you paginate document lists?**

The current library uses page and limit. At scale I would consider cursor pagination on a stable indexed sort key, with a tie-breaker such as the document ID. Measure query plans first.

**Q. How do you handle a repeated upload request?**

Use an idempotency key tied to the user and request fingerprint when retries must not create duplicate records. A checksum can help detect identical bytes, but duplicate policy is a product decision.

## JavaScript, TypeScript and React

**Q. How does the Node event loop work?**

JavaScript runs callbacks on the event loop while many I/O operations are handled asynchronously. CPU-heavy synchronous work blocks other requests. Move heavy processing to a worker or separate service.

**Q. What does async/await do?**

An async function returns a promise. Await pauses that function until a promise settles without blocking the entire event loop. Handle rejection and set timeouts for external calls.

**Q. Why TypeScript?**

It catches many type mismatches during development and documents interfaces. Types disappear at runtime, so external input still needs validation.

**Q. What is a React effect cleanup for?**

It removes listeners, cancels timers and aborts requests when dependencies change or the component unmounts. This avoids stale updates and resource leaks.

**Q. What is debouncing?**

It delays a request until typing pauses. Global search waits 300 ms before searching and uses a request version to ignore stale responses.

**Cross-question — is debouncing enough to prevent stale results?**

No. An older request may finish after a newer one. Use cancellation or a request identifier to ignore outdated responses as well.

**Q. What is the difference between state and props?**

Props are inputs supplied by a parent. State belongs to a component or shared state owner and changes over time. Lift state when siblings need the same source of truth.

**Q. How do you handle a blank screen in React?**

Reproduce the route, inspect the console and network responses, then isolate the failing component. An error boundary can show a recovery screen for rendering errors. It does not catch every event or async error.

**Q. Why use a blob URL for previews?**

An authenticated fetch can retrieve file bytes and create a temporary browser URL for an image or PDF. Revoke it when the preview closes. View-only UI cannot guarantee that a recipient who can see bytes cannot save them.

## Security and access control

**Q. Authentication vs authorization?**

Authentication establishes who the user is. Authorization checks whether that user may access a particular document. Both are needed for protected endpoints.

**Q. What is a JWT?**

A signed token carrying claims such as identity and expiry. Verify the signature, expiration, issuer and audience. A signed JWT is generally readable, so do not put secrets in it.

**Q. Why have a refresh session?**

Short-lived access tokens limit exposure. A refresh session can obtain a new access token. Protect refresh cookies with HttpOnly, Secure where appropriate and suitable SameSite and CSRF controls.

**Q. What does Google OAuth do here?**

It allows sign-in through Google. The server validates the provider response and establishes the application session. The callback URL must match the registered redirect URI.

**Q. What is CSRF?**

A malicious site causes a browser to send an authenticated request using ambient credentials such as cookies. Origin checks, CSRF tokens and cookie settings can reduce risk. CORS alone is not a complete CSRF defense.

**Q. How do selected-document grants work?**

An active vault membership can have an all or selected scope. For selected scope, the backend checks the document ID against the allowed IDs and filters lists accordingly. A hidden button is not an authorization boundary.

**Cross-question — what about old memberships?**

The current helper treats a missing scope as all for compatibility. A production migration should review legacy grants and make scope explicit. Never assume this behavior is safe for every new grant.

**Q. What does a checksum prove?**

A matching cryptographic hash supports byte integrity relative to a trusted reference. It does not establish issuer authenticity or ownership. Authenticity may require a trusted signature or issuer verification.

**Q. How do you limit S3 access?**

Use a scoped role or credential chain and restrict actions and object prefixes to what the app needs. A customer-managed KMS key also needs appropriate key permissions. Keep credentials out of Git.

**Q. What is path traversal?**

An unsafe path can escape the intended storage directory. CertiVault validates storage keys and checks the resolved path against the storage root. Also consider symlinks and filesystem permissions in a hardened deployment.

## Data, queues and deployment

**Q. Why MongoDB instead of PostgreSQL?**

Document-shaped metadata and existing Mongoose models fit this project. PostgreSQL would be a strong alternative for relational constraints and complex joins. The best choice depends on access patterns and team experience.

**Q. What is an index?**

A data structure that speeds up certain queries at a storage and write cost. Index fields used together in common filters and sorts, then inspect the query plan.

**Q. Redis vs MongoDB?**

MongoDB stores durable application records. Redis supports fast in-memory operations and BullMQ queue coordination. Durability and eviction settings matter for queues.

**Q. What is a BullMQ job?**

A unit of background work stored in Redis and consumed by a worker. Design jobs to tolerate retries and duplicate delivery. Store minimal IDs in job payloads.

**Q. What is Docker?**

A way to package an application and its runtime dependencies into images. Compose runs multiple containers together for local environments. Keep secrets out of images.

**Q. Why Kubernetes or Helm?**

Kubernetes manages deployed workloads, health probes and scaling. Helm packages parameterized Kubernetes manifests. Neither is necessary for a small local demo. Use them when deployment requirements justify the complexity.

**Q. Liveness vs readiness?**

Liveness asks whether a process should be restarted. Readiness asks whether it can serve traffic now. A database outage can make a service unready without requiring a restart.

**Q. What does CI/CD do?**

CI runs checks on changes such as tests and builds. CD delivers or deploys validated artifacts. A green pipeline does not guarantee a production integration works.

**Q. How would you investigate a slow API?**

Measure latency by route and dependency, inspect database query plans, storage calls and queue waits. Fix the measured bottleneck and compare p50 and p95 under the same load.

## AI and ML fundamentals

The following questions prepare you for an AI/ML interview. The code includes local OCR and an Ollama adapter. Embeddings and semantic search remain design topics.

**Q. AI vs ML vs deep learning?**

AI is the broad field. ML learns patterns from data. Deep learning uses multi-layer neural networks. An LLM is a deep learning model trained to predict tokens.

**Q. Supervised vs unsupervised learning?**

Supervised learning uses labeled examples such as document categories. Unsupervised learning finds structure without labels, such as clusters. A pretrained model can be used for inference without training it on project data.

**Q. Training vs inference?**

Training updates model parameters from data. Inference uses a trained model to produce outputs. Calling Ollama for summaries is inference integration.

**Q. What is overfitting?**

A model fits training examples too closely and generalizes poorly. Use a held-out validation set, appropriate regularization and realistic evaluation.

**Q. What is data leakage?**

Information unavailable at prediction time enters training or evaluation. Split by document or user where appropriate so near-duplicate files do not inflate scores.

**Q. What are precision, recall and F1?**

Precision is true positives divided by predicted positives. Recall is true positives divided by actual positives. F1 is their harmonic mean. For multiclass categories, report per-class scores and state the averaging method.

**Q. What is OCR?**

Optical character recognition converts text in images into machine-readable text. A scanned PDF may need page rendering and OCR. A text PDF can often be parsed directly.

**Q. Why Tesseract.js?**

It provides OCR in JavaScript environments and can run locally. Alternatives include native Tesseract and managed OCR services. Benchmark accuracy and processing time on representative scans.

**Q. What is an embedding?**

A numeric vector representing an input in a learned space. Similar inputs may have nearby vectors. Use the same embedding model and preprocessing for documents and queries.

**Q. What is vector search?**

It retrieves nearby vectors using a similarity metric such as cosine similarity. It can find related wording, but exact identifiers often work better with keyword search.

**Q. What is RAG?**

Retrieval-augmented generation retrieves relevant context and supplies it to a model for answering. The response should cite sources and abstain when evidence is insufficient.

**Cross-question — does RAG eliminate hallucinations?**

No. Retrieval can miss evidence and a model can still invent an answer. Evaluate retrieval and groundedness separately and show source excerpts.

**Q. RAG vs fine-tuning?**

RAG supplies current external context at inference time. Fine-tuning changes model parameters to adapt behavior. Start with retrieval for private, changing documents and evaluate before considering training.

**Q. What is prompt injection?**

Untrusted content can contain instructions that try to redirect a model. Treat document text as data, keep authorization outside the model and restrict tools. Prompt wording alone is insufficient.

**Q. How would you evaluate document classification?**

Create a labeled, permissioned test set with representative scans. Report per-class precision, recall and F1, plus failures and latency. Compare against a simple baseline.

**Q. How would you evaluate retrieval?**

Use queries with known relevant documents. Measure recall at k and ranking quality such as MRR. Check permission filtering separately with cross-user tests.

**Q. Why Ollama?**

It can serve local models and structured outputs. It avoids sending documents to an external inference API when configured locally. Hardware, model licenses and hosting still matter.


### ML and LLM follow-ups

**Q. What is a baseline?**

A simple reference system, such as keyword rules for categories. Compare the proposed model on the same held-out examples before adding complexity.

**Q. What is a confusion matrix?**

A table of actual versus predicted classes. It shows which categories get confused, such as certificates and identity documents.

**Q. Why can accuracy be misleading?**

If 95% of examples are one class, predicting that class always gives 95% accuracy. Inspect minority-class recall and macro F1.

**Q. What is a train/validation/test split?**

Train fits parameters, validation guides choices and the test set estimates final generalization. Avoid tuning repeatedly on the test set.

**Q. What is a transformer?**

A neural architecture that uses attention to mix information across tokens. An LLM predicts tokens using context. Context windows and inference cost constrain document length.

**Q. What do temperature and tokens mean?**

Tokens are model input/output units. Temperature influences sampling randomness. Low temperature can reduce variation, but cannot guarantee factual accuracy.

**Q. What is chunking?**

Splitting a document into smaller segments for retrieval. Preserve source IDs and page positions. Test chunk size and overlap against retrieval quality and cost.

**Q. What is hybrid search?**

Combining keyword and vector retrieval. Keywords help with exact IDs, while vectors help with paraphrases. Evaluate the combined ranking against each baseline.

**Q. What is a reranker?**

A second model or scoring stage that orders a small candidate set more precisely. It adds latency and should be justified by measured quality gains.

**Q. How would you measure an OCR pipeline?**

Use consented or synthetic scans with ground-truth text. Character error rate measures edits divided by reference characters. Track processing time and failed pages as well.

**Q. How would you guard an AI endpoint?**

Authorize the document, limit input size and runtime, restrict model tools, validate structured output and avoid logging private content. Treat uploaded text as untrusted.

**Q. What is an AI agent?**

A system that selects actions or tools based on context. A fixed classification workflow usually needs fewer moving parts. Require approval for consequential actions.

**Q. How would you deploy a model?**

Start with a local inference endpoint for a demo. For production, assess hardware, concurrency, timeouts, privacy, licenses, monitoring and cost. Benchmark p95 latency under load.

**Q. What if the model returns invalid JSON?**

Validate against a schema, reject unexpected fields and retry within a bounded policy. Mark the job failed if it still cannot produce a valid result.

**Q. Can a model verify a certificate?**

A model can extract or flag fields. Authenticity needs trusted issuer evidence or signature verification. Keep human review and model suggestions distinct.


## AI Insights implementation

1. Ask for explicit consent before processing a document. Enforce owner access and file limits.
2. Queue a document ID in BullMQ. Recheck authorization and document state in the worker.
3. Extract text from text PDFs. Render scanned pages and run OCR where needed.
4. Send a bounded text excerpt to a locally hosted Ollama model. Validate the JSON response and label output as a suggestion.
5. Store status, the configured model tag for successful suggestions, and results in MongoDB with access controls. Avoid logging document text.
6. Show an AI Insights panel with pending, failed and completed states.
7. Later add embeddings and permission-filtered retrieval. Test isolation across users and selected scopes.

Keep AI suggestions separate from verification status. Ollama requests have a 90-second timeout. The owner can retry failed jobs or jobs pending for five minutes. Do not claim model training or measured accuracy until you have done it.


### AI Insights interview questions

**Resume bullet for applied AI roles**

> Built an asynchronous document analysis pipeline with PDF.js, Tesseract.js and local Qwen inference via Ollama, using BullMQ and Redis for background jobs and source checks to filter unsupported dates and invoice labels.

**How would you demonstrate it?** Compare a searchable PDF with a scanned page. Show the extracted text beside the summary, then use a noisy image to demonstrate when the system withholds a prediction.

**Q. Explain one analysis request in 30 seconds.**

The owner clicks Analyze in the document preview. Express checks ownership and file limits, records a pending run in MongoDB and queues identifiers in BullMQ. The worker fetches the file from storage, extracts text, asks Ollama for suggestions and saves the result. React polls every five seconds while pending. Closing the preview stops polling.

**Q. Why use PDF.js and Tesseract together?**

PDF.js reads the text layer directly. For a page without text, it renders a bitmap for Tesseract. This avoids OCR cost on searchable PDFs. A mixed page with a small text header and a scanned body can miss content. A useful improvement would be to measure text coverage before skipping OCR.

**Q. What exactly did you train?**

I used pretrained components for inference. Tesseract recognizes English text and the local language model suggests a summary, issuer, dates and category. I wrote the integration and validation. Training accuracy would be the wrong metric for this work.

**Q. How do you stop a shared viewer from reading extracted text?**

The API matches both the document ID and authenticated owner for GET, POST and DELETE. The worker checks ownership and the run ID again. Mongoose excludes insights from ordinary document queries. The browser hides the panel on shared previews. A useful regression test requests another account's insights directly and expects 404.

**Q. What if two requests arrive together or an old job finishes late?**

A conditional MongoDB update claims the previous run ID. One caller wins and the other can refresh. A worker writes only if its run is still pending. Clearing or replacing a run prevents an old result from overwriting the new state. A crash between saving and enqueueing can leave a pending record. After five minutes the user can retry. A transactional outbox would reduce this gap.

**Q. Can a document instruct the model to mark itself verified?**

Document text is untrusted input. The model has no tools. Zod rejects extra fields such as verified and restricts categories. The worker writes only the insights field. Even valid JSON can contain invented facts, so the UI asks the owner to review suggestions.

**Q. How do you demonstrate graceful degradation?**

Use a synthetic scan. Stop Ollama while keeping Redis and the worker running. The extracted text should still appear. Start the local model and retry. An unavailable Redis connection instead prevents the request from being queued. Check the worker separately when a request remains pending.

**Q. What does local processing mean for privacy?**

The model endpoint is loopback on the worker. Storage and MongoDB may still be hosted. Up to 6,000 characters and the suggestions are saved with the document. Clear insights removes that field. Avoid claiming end-to-end encryption or deletion from backups.

**Q. How would you evaluate the model before putting numbers on a resume?**

Use a held-out set of synthetic or consented scans with known transcripts, labels and dates. Measure character error rate, macro F1 for categories, date exact match and p95 processing time. Compare against keyword rules. Report separate results for native PDFs and scans.

**Q. Which checks are automated and what still needs a demo?**

See [insights tests](backend/tests/unit/insights.test.ts). They exercise OCR on a generated image and scanned PDF, PDF page limits, mocked Ollama responses and owner-scoped lookups. For a full demo, run MongoDB, Redis, the worker and Ollama together. Verify the result survives reopening and disappears after Clear insights. Confirm a second account cannot retrieve it.

## Five interview stories

These are practice narratives based on the current code and reported UI issues. Use only the parts you personally performed. Where the original diagnosis was not recorded, describe the investigation as your proposed method. Do not invent metrics or claim a test you did not run.

### 1. Shared documents exposed too broadly

**Situation** — A viewer accepting a vault invite could see more documents than the owner intended.

**Task** — Support sharing all documents or a selected subset while enforcing the choice on the server.

**Investigation** — Trace invitation data, membership records, list queries and individual document access. Compare the selected IDs with what the viewer can request directly.

**Fix** — Store the document scope and IDs with the membership. Apply the scope to list queries and check individual IDs with the active grant. Keep owner-only mutations protected.

**Evidence** — [Scope helper](backend/src/modules/vault/vault.access.ts), [scope tests](backend/tests/unit/vault-access.test.ts), [verification access](backend/src/modules/verifications/verification.access.ts). The unit tests cover selected and legacy grants.

**Cross-questions**

- **Can hiding a button secure the file?** No. Test direct API requests for an unselected ID.
- **What if an invite is revoked?** Check active membership on every protected access, and consider the lifetime of already-issued links.
- **What about existing grants?** The helper preserves legacy all-document access. Review those grants before changing defaults.

### 2. Invitation notification missing

**Situation** — The recipient could miss an invitation indicator, especially when the invite preceded account creation.

**Task** — Make pending invitations discoverable in the notification center.

**Investigation** — Follow the invite creation path, notification record and unread UI. Check the case where no recipient account exists at invite time.

**Fix** — Upsert an invitation notification keyed by recipient and member record. Sync unexpired pending invitations when the recipient can be matched. The helper handles duplicate-key races by looking up the existing record.

**Evidence** — [Notification helper](backend/src/modules/notifications/vault-invite-notification.ts), [notification model](backend/src/modules/notifications/notification.model.ts).

**Cross-questions**

- **Why upsert?** Repeated sync should avoid creating a new notification each time. A matching unique index is important for concurrency guarantees.
- **Is a red bell proof of delivery?** It reflects unread state in the app. Email delivery is a separate concern.
- **How would you test it?** Invite an existing user and a new user, repeat sync, then verify unread and read states.

### 3. Search results arrive out of order

**Situation** — Fast typing and overlapping requests can show stale search results or leave a broken screen.

**Task** — Keep search responsive and render a recoverable state when requests fail.

**Investigation** — Reproduce with delayed responses, inspect the browser console and compare request completion order with the current query.

**Fix** — Debounce global search by 300 ms, use a request version to ignore stale responses, validate the result array and show an error state. A separate error boundary provides a recovery screen for rendering failures.

**Evidence** — [Global search](frontend/src/components/GlobalSearch.tsx), [error boundary](frontend/src/components/AppErrorBoundary.tsx).

**Cross-questions**

- **Why not debounce alone?** A request already in flight can still complete late.
- **Why use AbortController too?** Cancellation can reduce wasted work. A version check still protects against stale completions.
- **Does the boundary catch fetch failures?** Handle those in the request code. Boundaries mainly catch rendering errors in their subtree.

### 4. Local storage path safety

**Situation** — Local file storage needs to reject malformed keys that could escape the upload directory.

**Task** — Make key resolution safe across operating systems.

**Investigation** — Review file read/write paths and test absolute paths, parent segments, backslashes and empty segments.

**Fix** — Resolve keys against a storage root, reject unsafe segments and verify the relative path remains inside the root. Use the same helper in the storage service.

**Evidence** — [Path validation](backend/src/modules/documents/storage-path.ts), [storage service](backend/src/modules/documents/storage.service.ts), [path tests](backend/tests/unit/storage-path.test.ts).

**Cross-questions**

- **Why check Windows paths on Linux?** Keys may be supplied in either format, and cross-platform deployment can expose differences.
- **Does this stop symlink attacks?** Lexical validation alone cannot guarantee that. Restrict filesystem writes and consider real-path checks or safe file-opening controls.
- **What about S3?** Object keys have different semantics. Enforce authorization and restrict bucket permissions separately.

### 5. Shared preview was too small

**Situation** — A viewer could open a shared document but the small preview made images hard to read.

**Task** — Make images and PDFs easier to inspect while keeping the existing access flow.

**Investigation** — Reproduce with a viewer account and inspect the preview size constraints. Check that the existing authenticated preview returns the file.

**Fix** — Add a full-screen viewer using the existing blob URL. Request browser fullscreen when available and keep a full-window fallback. Provide an exit control and handle Escape. Revoke the object URL when the preview closes.

**Evidence** — [Preview modal](frontend/src/components/DocumentPreviewModal.tsx), [preview styles](frontend/src/workspace.css).

**Cross-questions**

- **Does full screen grant download permission?** The UI reuses the existing preview access path. Server authorization remains essential.
- **Can view-only guarantee no copying?** No. A client that receives bytes can potentially save or capture them.
- **How would you verify it?** Test image and PDF previews, Escape, browser rejection of fullscreen, and revoked access. Check cleanup when closing.

## Coding practice

Try each problem before reading the hint. Explain time and space complexity aloud.

1. **Find duplicate checksums.** Use a Set while scanning hashes. Expected O(n) time and O(n) space.
2. **Return the most recent k documents.** Sort by timestamp with an ID tie-breaker for O(n log n), or use a size-k heap for O(n log k).
3. **Group documents by owner.** Use a Map from owner ID to document IDs. Expected O(n) time.
4. **Merge overlapping time ranges.** Sort by start time and scan. O(n log n) time.
5. **Implement an LRU cache.** Use a Map with insertion order or a hash map plus doubly linked list. Discuss expiry and tenant isolation.

## Mock system-design question

**Design a secure document search service for 100,000 users.**

1. Clarify file sizes, query volume, latency target and sharing requirements.
2. Draw the API, metadata store, object storage and background workers.
3. Enforce tenant and selected-document access before returning results.
4. Start with indexed metadata search. For proposed semantic search, chunk text, embed it and retrieve permission-filtered candidates.
5. Handle retries, deletion, revocation, stale indexes and model version changes.
6. Measure p95 latency, error rate, retrieval quality and cross-tenant isolation.

**Cross-question** — What if a document is revoked while its embedding remains indexed? Recheck current access before returning content and remove stale index entries asynchronously. Avoid leaking titles or snippets from denied documents.

## Resume and interview honesty

- Describe the implemented stack and your own contributions in past tense.
- Distinguish synthetic OCR tests, mocked Ollama responses, a real local model demo and proposed vector search.
- Do not claim model training, accuracy improvements or production scale without evidence.
- Bring a small demo using synthetic documents and explain one trade-off per feature.
- Prepare an answer for what you would improve next, including a measurable test.
