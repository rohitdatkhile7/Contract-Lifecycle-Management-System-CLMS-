# Setup and Deployment Documentation

## 1. Prerequisites
- **Node.js**: v20+ (verified on v24.11.0) & npm 10+
- **Database**:
  - **Production / Docker**: PostgreSQL 16 (`docker-compose.yml` included)
  - **Zero-Install Local Dev / Evaluation**: Built-in embedded PostgreSQL wire server (`npm run db:dev` using `@electric-sql/pglite` + `@electric-sql/pglite-socket`), so Prisma migrations, constraints, transactions, and PostgreSQL queries work identically without installing PostgreSQL locally.
- **Object Storage**:
  - Local filesystem (`STORAGE_DRIVER=local`) out of the box, or S3/MinIO (`STORAGE_DRIVER=s3`).

---

## 2. Local Development Quick Start (Without Local PostgreSQL/Docker)

### Step 1: Configure Environment
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env` (pre-configured defaults work immediately with the local embedded PostgreSQL server).

### Step 2: Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### Step 3: Start Embedded PostgreSQL Server (Terminal 1)
```bash
cd backend
npm run db:dev
```
This starts a PostgreSQL-compatible TCP server on `127.0.0.1:5432` persisting data in `backend/.pgdata`.

### Step 4: Run Migrations & Seed Data (Terminal 2)
```bash
cd backend
npx prisma migrate deploy
npm run prisma:seed
```

### Step 5: Start Backend & Frontend
```bash
# Terminal 2 (Backend API + Swagger + Reminder Job)
cd backend
npm run dev

# Terminal 3 (React + Vite SPA)
cd frontend
npm run dev
```

- **Frontend App**: http://localhost:5173
- **Backend API**: http://localhost:4000/api/v1
- **Swagger UI**: http://localhost:4000/api/docs

### Seeded Demo Credentials (`Acme Enterprise Corp`)
| Role | Email | Password |
| :--- | :--- | :--- |
| Organization Admin | `admin@acme-clms.com` | `Enterprise@123` |
| Legal Manager | `legal.manager@acme-clms.com` | `Enterprise@123` |
| Contract Manager | `contract.manager@acme-clms.com` | `Enterprise@123` |
| Finance Manager | `finance.manager@acme-clms.com` | `Enterprise@123` |
| Viewer | `viewer@acme-clms.com` | `Enterprise@123` |

---

## 3. Docker Production Deployment

```bash
docker compose up --build -d
```
Includes:
- `postgres`: PostgreSQL 16 Alpine with persistent volume
- `minio`: S3-compatible object storage (`minio:9000` API, `:9001` console)
- `backend`: Node 22 production container running `prisma migrate deploy` + API server
- `frontend`: Nginx serving optimized Vite React build and proxying `/api` to backend

---

## 4. Production Environment Checklist
- Generate strong random 64-byte `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
- Set `NODE_ENV=production` and restrict `CORS_ORIGINS` to your production frontend domain.
- Configure `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- Terminate TLS at reverse proxy / load balancer (ALB / Nginx / Cloudflare).
- Enable automated PostgreSQL backups and S3 bucket versioning/encryption (SSE-S3 or KMS).
