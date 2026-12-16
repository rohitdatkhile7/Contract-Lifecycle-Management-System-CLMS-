# Zero-Monthly-Cost Production Deployment Runbook
## Cloudflare Pages (Frontend) + Oracle Cloud Always Free ARM64 VM (Backend, PostgreSQL 16, MinIO S3 & Caddy HTTPS)

This guide deploys the complete Phase 1 + Phase 2 Enterprise CLMS publicly at **\$0/month** with full TLS/HTTPS, PostgreSQL persistence, and S3-compatible document storage.

---

## 1. Architecture & Cost Breakdown

| Layer | Service | Spec (Always Free Tier) | Monthly Cost |
| :--- | :--- | :--- | :---: |
| **Frontend SPA** | Cloudflare Pages | Unlimited bandwidth, global CDN, `*.pages.dev` SSL | \$0 |
| **Compute VM** | Oracle Cloud `VM.Standard.A1.Flex` | Up to 4 ARM64 OCPUs, 24 GB RAM, 200 GB Block Volume | \$0 |
| **Backend API** | Node.js 22 Docker (`clms-backend`) | Express 5 + Prisma 6 + Background Jobs | \$0 |
| **Database** | PostgreSQL 16 (`clms-postgres`) | Persistent Docker volume `pg_data` | \$0 |
| **Object Storage** | MinIO S3 (`clms-minio`) | Persistent Docker volume `minio_data`, private bucket `clms-documents` | \$0 |
| **HTTPS Gateway** | Caddy 2 (`clms-caddy`) | Auto Let's Encrypt TLS via `<OCI_IP_DASHED>.nip.io` (or DuckDNS) | \$0 |

---

## 2. Step-by-Step Oracle Cloud VM Setup

### 2.1 Create the Always Free ARM64 VM
1. Sign in to **Oracle Cloud Infrastructure (OCI)** Console.
2. Go to **Compute → Instances → Create Instance**:
   - **Image**: Ubuntu 24.04 Minimal (or 22.04) `aarch64`
   - **Shape**: `VM.Standard.A1.Flex` (Always Free Eligible) — select **2–4 OCPUs** and **12–24 GB RAM** (e.g. 2 OCPUs / 12 GB leaves headroom if you run other Always Free instances, or 4 OCPUs / 24 GB for dedicated use).
   - **Boot Volume**: 50–100 GB (Always Free gives 200 GB total across your tenancy).
   - **Networking**: Assign a **Public IPv4 Address**.
   - **SSH Keys**: Upload or save your SSH private key.
3. Open **Virtual Cloud Network (VCN) → Subnets → Default Security List → Add Ingress Rules**:
   - Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `80`
   - Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `443`

### 2.2 Bootstrap the VM
SSH into your Oracle VM (`ssh ubuntu@<OCI_PUBLIC_IP>`):
```bash
git clone <YOUR_GITHUB_REPO_URL> /opt/clms
cd /opt/clms
sudo bash deploy/oracle/setup-oracle-vm.sh
```
*(Log out and back in if needed so your user picks up the `docker` group.)*

### 2.3 Configure Secrets & Domain (No Custom Domain Needed)
Using your OCI Public IP (e.g., `130.61.42.10`), convert dots to dashes for a free automatic DNS hostname: `130-61-42-10.nip.io` (or create a free subdomain on DuckDNS).

```bash
cd /opt/clms
cp deploy/oracle/.env.prod.example deploy/oracle/.env
```
Generate strong secrets and update `deploy/oracle/.env`:
```bash
openssl rand -hex 24   # -> POSTGRES_PASSWORD
openssl rand -hex 20   # -> S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY
openssl rand -hex 32   # -> JWT_ACCESS_SECRET
openssl rand -hex 32   # -> JWT_REFRESH_SECRET
```
Set:
```env
API_DOMAIN=130-61-42-10.nip.io
ACME_EMAIL=your-email@example.com
CORS_ORIGINS=https://verdict-clms.pages.dev
CORS_ORIGIN_REGEX=^https://([a-z0-9-]+\.)?verdict-clms\.pages\.dev$
```

### 2.4 Launch Production Stack
```bash
cd /opt/clms
docker compose --env-file deploy/oracle/.env -f deploy/oracle/docker-compose.prod.yml up -d --build
```
Verify:
```bash
curl https://130-61-42-10.nip.io/api/v1/health
```
Swagger API documentation will be live at `https://130-61-42-10.nip.io/api/docs`.

---

## 3. Step-by-Step Cloudflare Pages Setup (Frontend)

### Option A: Cloudflare Dashboard (Git Integration — Easiest)
1. Push your repository to GitHub/GitLab.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Project name**: `verdict-clms` (produces `https://verdict-clms.pages.dev`)
   - **Root directory**: `frontend`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Under **Settings → Environment Variables (Production & Preview)**, add:
   - `VITE_API_BASE_URL` = `https://130-61-42-10.nip.io/api/v1` *(replace with your `https://${API_DOMAIN}/api/v1`)*
4. Deploy! Cloudflare automatically serves [frontend/public/_redirects](../../frontend/public/_redirects) for React Router SPA routes and [frontend/public/_headers](../../frontend/public/_headers) for security headers.

### Option B: Direct CLI Deploy (`wrangler`)
```bash
cd frontend
VITE_API_BASE_URL="https://130-61-42-10.nip.io/api/v1" npm run build
npx wrangler pages deploy dist --project-name=verdict-clms
```

### Option C: Automated GitHub Actions CI/CD
[deploy.yml](../../.github/workflows/deploy.yml) automatically runs backend & frontend tests on every push/PR, and when you set repository variable `ENABLE_AUTO_DEPLOY=true` + secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `OCI_VM_HOST`, `OCI_VM_SSH_KEY`, `VITE_API_BASE_URL`, `API_DOMAIN`), deploys both Cloudflare Pages and your Oracle VM on every push to `main`.

---

## 4. First Login & Automated Backups
1. Open your Cloudflare Pages URL (`https://verdict-clms.pages.dev`) and click **Register Organization** to provision your production tenant, departments, contract types, and Organization Admin account.
2. Schedule nightly zero-cost PostgreSQL backups on the Oracle VM (`crontab -e`):
   ```cron
   0 2 * * * /opt/clms/deploy/oracle/backup-db.sh >> /var/log/clms-backup.log 2>&1
   ```
