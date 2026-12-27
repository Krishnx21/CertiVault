# Deployment checks

## Docker Compose

For local development, populate `backend/.env` from the example and run
`docker compose up --build`. The frontend is available at
`http://localhost:3000`. The local database and Redis ports bind to loopback.

The production Compose file binds the frontend to loopback on port 3000.
Place a TLS reverse proxy in front of it. Set `FRONTEND_ORIGIN` and
`GF_ADMIN_PASSWORD` in the Compose environment before starting it. Configure
`GOOGLE_CALLBACK_URL` for the public HTTPS origin in the backend environment.
The backend and workers share the same configuration. The production Compose
file also starts local MongoDB and Redis; review persistence, authentication,
backups and resource costs before using them for real data.

## Kubernetes and Helm

Choose either the plain manifests or the Helm chart. Configure the real domain,
TLS issuer, image tags and registry access first. The example domain is a
placeholder. Use the same HTTPS origin for `FRONTEND_ORIGIN` and the Google
OAuth callback at `/api/auth/google/callback`.

Provision the `certivault-secrets` Secret in the target namespace using your
secret manager or private local tooling. Include the backend environment
variables required by `backend/.env.example`. The checked-in
`kubernetes/secret.yaml` contains placeholders and should not be applied.
Helm references an existing Secret by default. Set `secret.existingName` if
it has a different name. Restart the backend and worker deployments after
rotating an externally managed Secret.

Use `helm lint helm/certivault` and
`helm template certivault helm/certivault -f helm/certivault/values.prod.yaml`
for offline checks. Configure S3 or another shared durable storage service
before scaling; pod-local `emptyDir` storage does not survive replacement.
The worker requires Redis for queued jobs.

## CI and infrastructure

The Docker workflow publishes images to GHCR on main and releases. Kubernetes
deployment runs on a release or manual dispatch and requires a configured
cluster and matching image tags. Ensure the image build has completed before
starting a release deployment.

Terraform apply is manual and requires the `APPLY` confirmation. Its AWS
resources can incur charges, including EKS, NAT, DocumentDB and Redis.
Terraform state can contain secrets. Secure the remote state bucket and limit
access before using it. The application S3 IAM policy is insufficient for
Terraform provisioning. No cloud resources are created by local lint checks.
