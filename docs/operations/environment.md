# CertiVault environment reference

Copy `backend/.env.example` to `backend/.env` for local runs. Use your host's environment settings in production. Keep credentials in a secret manager or the hosting dashboard. The frontend values are public and are compiled into the browser bundle.

## Required API settings

| Variable | Example or placeholder | Purpose and source |
| --- | --- | --- |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Browser origin for CORS, authentication and email links. Use your frontend's public origin in production, including its scheme and port if applicable. Compose development sets `http://localhost:3000`. |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/certivault` | MongoDB connection string. Copy the application connection string from Atlas or your MongoDB administrator. Compose supplies its internal URL. |
| `JWT_ACCESS_SECRET` | `<random-access-token-secret>` | Signs API access tokens. Generate it privately with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"` and store the result in your secret manager. Use the same value across API replicas. |

## Feature settings

| Variable | Purpose and source |
| --- | --- |
| `VITE_API_URL` | API origin for a separately hosted frontend. Use `https://<api-host>` from your backend host, or `/` for a same-origin reverse proxy. The Vite development proxy defaults to local port 5000. |
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID, from Google Cloud Console credentials. |
| `GOOGLE_CLIENT_SECRET` | Secret for the same Google OAuth web client, from Google Cloud Console credentials. |
| `GOOGLE_CALLBACK_URL` | API callback URL, such as `https://<api-host>/api/auth/google/callback`. Register the exact URI in Google Cloud Console. Google sign-in requires all three settings. |
| `REDIS_URL` | Redis connection URL from your provider or Compose. Use `rediss://<user>:<password>@<host>:<port>` for a TLS endpoint. Required for BullMQ jobs and workers unless the host-based settings below are used. |
| `REDIS_HOST` | Redis hostname if configuring Redis without `REDIS_URL`. Obtain it from the Redis provider. |
| `REDIS_PORT` | Redis port from the provider. Defaults to `6379`. |
| `REDIS_USERNAME` | Redis ACL username, from the provider if required. |
| `REDIS_PASSWORD` | Redis password, from the provider if required. |
| `REDIS_TLS` | Set to `true` if the host-based connection requires TLS. Check your provider's connection instructions. |
| `RESEND_API_KEY` | Resend API key for account verification, password reset, and welcome emails. Create it in the Resend dashboard. |
| `EMAIL_PROVIDER` | `auto` selects Resend when its key and sender are set, otherwise SMTP. Set `smtp` to keep Gmail active while a Resend domain is being verified, or `resend` to explicitly select Resend. |
| `EMAIL_FROM` | Sender identity such as `CertiVault <no-reply@your-domain.example>`. Use an address authorized by Resend and your SMTP provider. |
| `SMTP_HOST` | SMTP server hostname, from your mail provider. Queue email delivery needs the SMTP credentials and a Redis-backed worker. |
| `SMTP_PORT` | SMTP port from your mail provider. Defaults to `587`. |
| `SMTP_USER` | SMTP login, from your mail provider. |
| `SMTP_PASS` | SMTP password or app password, from your mail provider. |
| `AWS_S3_BUCKET` | Bucket name from the S3 console. Setting it selects S3 for new uploads. Supply storage credentials through an IAM role or the AWS credential chain. |
| `AWS_REGION` | Bucket region from the S3 console. Defaults to `us-east-1`. |
| `AWS_ACCESS_KEY_ID` | IAM access key ID if the runtime lacks an IAM role or another credential source. |
| `AWS_SECRET_ACCESS_KEY` | Secret for that IAM access key, obtained when creating the key. |
| `AWS_SESSION_TOKEN` | Additional token when using temporary AWS credentials, provided by AWS STS or your deployment platform. |
| `AWS_KMS_KEY_ID` | Optional KMS key ID or ARN from AWS KMS for encryption of new S3 uploads. The storage role needs permission to use it. |
| `BULL_BOARD_USERNAME` | Operator-chosen username for the queue admin UI. |
| `BULL_BOARD_PASSWORD` | A unique password generated in your password manager. Set both Bull Board values to enable the UI. |
| `GF_ADMIN_PASSWORD` | Production Compose Grafana admin password. Generate it in your password manager and set it in the repository-root `.env`. |

## Runtime defaults

| Variable | Default and purpose |
| --- | --- |
| `NODE_ENV` | `development` locally. Use `production` for hosted runtime. |
| `PORT` | `5000`, or the port assigned by your API host. |
| `JWT_ISSUER` | `certivault-api`, the issuer expected when verifying access tokens. |
| `JWT_AUDIENCE` | `certivault-web`, the audience expected when verifying access tokens. |
| `JWT_ACCESS_EXPIRES_IN` | `15m`, access-token lifetime. Use a positive integer followed by `s`, `m`, `h`, or `d`. |
| `JWT_REFRESH_EXPIRES_IN` | `7d`, refresh-session and cookie lifetime. Uses the same units as the access lifetime. |
| `SESSION_COOKIE_NAME` | `refreshToken`, the HTTP-only session cookie name. |
| `TRUST_PROXY` | Defaults to `true` in production and `false` in other modes. Set `true` for one trusted proxy hop and `false` when exposing the API directly. |
| `MAX_UPLOAD_BYTES` | `52428800`, the maximum document upload size in bytes. Lower it to fit host limits. |
| `RATE_LIMIT_WINDOW_MS` | `900000`, general API request window in milliseconds. |
| `RATE_LIMIT_MAX` | `100`, general API requests per client within the window. |
| `BCRYPT_ROUNDS` | `12`, password hashing cost. |
| `LOG_LEVEL` | `info`, or `debug`, `warn`, or `error`. |
| `NODE_VERSION` | Render environment selector. The blueprint pins Node 24. |

Local storage uses `backend/uploads` when the API starts from the backend directory. Keep that directory on durable storage, or use S3 for deployments that have ephemeral disks or multiple API replicas. Existing uploads keep their original storage provider.

If the frontend and API use unrelated domains, browser policies may block refresh cookies. Use a same-site custom domain or serve the API through the frontend's reverse proxy for reliable session renewal.
