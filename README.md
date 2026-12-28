<div align="center">

# CertiVault

### Document management with local AI, verification and controlled sharing

A full-stack workspace for summarizing documents with OCR and a local language model, organizing files, tracking verification and sharing selected documents through vault invitations.

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

[Overview](#overview) · [AI Insights](#ai-insights) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Quick start](#quick-start) · [Configuration](#configuration) · [Testing](#testing) · [Deployment](#deployment)

[Interview handbook](INTERVIEW_README.md)

</div>

## Overview

CertiVault combines a document library with verification records and invitation-based vault access. Owners can organize files and decide which documents to share with a viewer.

| Capability | What you can do |
| --- | --- |
| Document library | Upload, search, filter, preview, download, favorite, archive, restore and delete your files. |
| AI Insights | Extract text, summarize documents and review suggested categories, issuers and dates. |
| Verification | Record verification status, inspect checksums and use public verification links. |
| Vault sharing | Invite members, share all or selected documents, and revoke access. |
| Shared previews | Open shared documents in a full-screen preview where supported. |
| Accounts | Register with email, sign in with Google when configured, and recover your password. |
| Activity | Review recent workspace activity and receive notifications. |

Verification status and checksums support the application's workflow. A checksum alone does not establish a document's authenticity.

## AI Insights

Open one of your documents and choose **Analyze document**. The preview separates the extracted text from a short generated summary, a suggested category, and any supported issuer or dates. You can retry analysis or clear the saved results.

**Example** · For a project presentation, a summary might read “The support agent answers policy questions from official documents and creates a ticket for complaints.” Expand **Extracted text** to compare that sentence with the source.

### How analysis works

1. Express checks ownership and file limits. BullMQ queues the document, owner and run IDs in Redis. The worker retrieves the file from storage.
2. PDF.js reads selectable text. For images and PDF pages without a text layer, Tesseract.js runs English OCR.
3. The worker checks text quality before sending up to 6,000 characters to Qwen 2.5 1.5B through local Ollama. A JSON schema constrains generation and Zod validates the response.
4. Source checks filter unsupported dates, amounts and invoice labels. When the model is unavailable or the summary fails validation, readable source text remains available.
5. MongoDB stores the analysis with the document. Only the owner can access insights. The React preview polls for completion.

**Limits** · JPEG, PNG or PDF up to 10 MiB. Only the first three PDF pages are processed. A summary can miss context or contain mistakes. Review it against the original. Analysis never changes verification status.

### Run AI locally

After [setting up the app](#quick-start), install [Ollama](https://ollama.com/download) on the worker machine and download the default model.

~~~bash
ollama pull qwen2.5:1.5b
~~~

Start Ollama if it is not running. The worker calls `http://127.0.0.1:11434` and needs Redis, MongoDB and access to document storage. A hosted worker cannot reach Ollama on your laptop through that address. Local inference still writes results to your configured MongoDB instance.

[Extraction and inference](backend/src/modules/documents/insights.engine.ts) · [Job lifecycle and access checks](backend/src/modules/documents/insights.ts) · [Regression tests](backend/tests/unit/insights.test.ts) · [Interview questions](INTERVIEW_README.md#ai-insights-interview-questions)

## Screenshots

Screenshots will be added after the interface is captured with sample data.

<!--
Save sanitized screenshots in docs/screenshots/ and uncomment the relevant lines.

![Dashboard](docs/screenshots/dashboard.png)
![Document library](docs/screenshots/documents.png)
![Vault sharing](docs/screenshots/vault-sharing.png)
![Full-screen preview](docs/screenshots/fullscreen-preview.png)
-->

## Architecture

~~~mermaid
flowchart LR
    UI[React + Vite] --> API[Express API]
    API --> DB[(MongoDB)]
    API --> Storage[S3 or local storage]
    API --> Redis[(Redis)]
    Redis --> Worker[BullMQ workers]
    Worker --> Extract[PDF.js + Tesseract.js]
    Extract --> Model[Ollama + Qwen]
    Model --> Checks[Zod and source checks]
    Checks --> DB
    Worker --> Email[Email provider]
~~~

The API handles authentication and authorization. MongoDB stores accounts, document metadata and access records. File contents are stored in S3 when configured, or on local disk for development. Redis supports background jobs processed by the workers.

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| API | Node.js, Express, TypeScript |
| Data and jobs | MongoDB, Mongoose, Redis, BullMQ |
| Document AI | PDF.js, Tesseract.js, Ollama, Qwen 2.5, Zod |
| Identity | JWT sessions, Google OAuth |
| Storage | AWS S3 or local disk |
| Operations | Docker Compose, Kubernetes, Helm, GitHub Actions |

## Quick start

### Prerequisites

- Node.js 22.12+ and npm
- MongoDB locally or a MongoDB Atlas connection
- Redis for background jobs, locally or via a TLS-enabled hosted connection

### 1. Install dependencies

From the repository root

~~~bash
npm ci
npm ci --prefix backend
npm ci --prefix frontend
~~~

### 2. Configure the environment

Copy the examples if you do not already have local environment files.

~~~powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
~~~

Set your own MongoDB connection string and a random JWT secret of at least 32 characters in `backend/.env`. Configure Redis for workers. Keep existing local files if they already contain settings.

### 3. Start the application

~~~bash
npm run dev
~~~

Open [http://localhost:5173](http://localhost:5173). The API defaults to port 5000. The root command starts the API, frontend and workers together.

For separate terminals

~~~bash
npm --prefix backend run dev
npm --prefix backend run workers
npm --prefix frontend run dev
~~~

## Configuration

| Setting | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Private signing secret, at least 32 characters |
| `FRONTEND_ORIGIN` | Allowed frontend origin |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google sign-in |
| `OLLAMA_MODEL` | Optional local worker model, defaults to `qwen2.5:1.5b` |
| `REDIS_URL` | Redis connection for background jobs |
| `AWS_REGION`, `AWS_S3_BUCKET` | S3 storage when enabled |
| `AWS_KMS_KEY_ID` | Optional customer-managed KMS key |
| `EMAIL_PROVIDER`, `EMAIL_FROM` | Email delivery configuration |
| `VITE_API_URL` | Frontend API URL when configured separately |

See the [environment reference](docs/operations/environment.md) for credentials, SMTP/Resend settings and defaults. Register the exact Google callback URL with Google Cloud. Frontend environment variables are public in the browser bundle.

## Testing

~~~bash
npm test
npm run build
npm --prefix frontend run typecheck
~~~

The backend test command runs unit and integration tests. The build compiles the backend and frontend.

Health endpoints are available at `/health/live` and `/health/ready` on the API. Readiness reflects configured dependencies.

## Deployment

The repository includes Docker Compose, Kubernetes and Helm configurations, along with infrastructure and monitoring files.

For local containers

~~~bash
docker compose up --build
~~~

Open [http://localhost:3000](http://localhost:3000). Configure the backend environment first.

For hosted deployments, configure HTTPS, the public frontend origin, OAuth callback and durable file storage. Run workers against the same Redis instance as the API. Review [deployment checks](docs/operations/deployment.md) before applying infrastructure changes, which may incur charges.

## Repository guide

~~~text
frontend/       React application and UI
backend/        API, domain modules and workers
docs/           API and operational documentation
kubernetes/     Kubernetes manifests
helm/           Helm chart
terraform/      Infrastructure definitions
monitoring/     Observability configuration
k6/             Load testing
nginx/          Reverse proxy configuration
~~~

## Security

- Keep environment files and credentials out of Git.
- Restrict S3 access to the required object prefix and prefer managed roles where available.
- Use TLS for hosted connections and rotate exposed credentials.
- See [SECURITY.md](SECURITY.md) for reporting guidance.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow.

## License

Released under the [MIT License](LICENSE).
