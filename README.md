# Seal Project — Fullstack Task Management System

Aplikasi web fullstack manajemen proyek dan tugas (Task Management) tim dalam satu codebase **Next.js (App Router) + TypeScript + PostgreSQL + Drizzle ORM + Neon Auth (Managed Better Auth) + shadcn/ui**.

Dibangun untuk **Seleksi Magang Mandiri SEAL Batch 1 2027 — Fullstack Developer**.

---

## Tech Stack

| Layer | Teknologi |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, Cache Components) + React 19 + TypeScript |
| Database & ORM | PostgreSQL (Neon / Local PostgreSQL) + Drizzle ORM v1 + Drizzle Kit |
| Authentication | Neon Auth (`@neon/auth`, Managed Better Auth) — OAuth Google & GitHub + Email & Password (`scrypt` hash + signed `HttpOnly` cookie) |
| Validation & API Docs | Zod v4 (`z.toJSONSchema`) + OpenAPI 3.0.3 (`/api/openapi.json`) + Swagger UI (`/docs`) |
| File Storage | Neon Object Storage (S3-compatible private bucket via `@aws-sdk/client-s3` & presigned URLs) |
| UI & Styling | Tailwind CSS v4 + shadcn/ui (`base-sera` / `@base-ui/react`) + Phosphor Icons |

---

## Fitur Utama & Aturan Bisnis

### 1. Authentication & Session Security
- Login & Register dengan **Email & Password** maupun **OAuth (Google & GitHub)** melalui Server Actions dan REST API (`/api/auth/login`, `/api/auth/register`).
- Password di-hash di server Auth (Better Auth `scrypt` dengan salt acak), dan sesi disimpan di cookie **`HttpOnly; Secure; SameSite=Lax`** (`__Secure-neon-auth.session_token` & signed cache `__Secure-neon-auth.local.session_data`).
- Proteksi halaman privat (`/dashboard/*`, `/settings/*`) melalui [proxy.ts](./proxy.ts) (middleware Next.js 16) + pengecekan ulang di setiap Server Component, Server Action, dan Route Handler.

### 2. User Roles & Authorization (Server-Side Enforced)
Pembatasan role dan kepemilikan ditegakkan di sisi server melalui [lib/auth/rbac.ts](./lib/auth/rbac.ts) pada seluruh **Route Handler**, **Server Action**, dan **Server Component** (fail-closed: hanya `role === 'admin'` diperlakukan sebagai Admin):

| Kemampuan | Member (`user`) | Admin (`admin`) |
| --- | --- | --- |
| Melihat daftar project | Hanya project milik sendiri (`created_by`) atau yang diikuti (`project_members`) | Seluruh project di sistem |
| Membuat project baru | Ya (otomatis menjadi owner) | Ya |
| Mengedit & menghapus project | Hanya Owner project | Semua project |
| Menambah/menghapus member project (by email) | Hanya Owner project | Semua project |
| Membuat, mengedit, mengubah status, & menghapus task | Hanya pada project milik sendiri / yang diikuti | Semua task |
| Mengunduh attachment task | Hanya anggota/owner project terkait | Semua attachment |
| Halaman Kelola User (`/settings`), ubah role, hapus user | Ditolak (`403` / redirect ke `/dashboard`) | Ya (tidak bisa ubah role/hapus akun sendiri) |

### 3. Business Logic Project, Task & Attachment
- **Pembuatan Task (wajib tervalidasi Zod di server & form):**
  - `title` (2–200 karakter) & `description` (wajib, maks. 2000 karakter)
  - `assigneeIds` (wajib minimal 1 user, dan seluruh assignee diverifikasi di server harus merupakan **Owner atau Member** dari project tersebut)
  - `dueDate` (wajib format `YYYY-MM-DD`, **tidak boleh sebelum hari ini**)
  - `priority` (`Low` / `Medium` / `High`)
  - `attachments` (opsional)
- **Aturan Upload Attachment:**
  - Maksimal **2 MB**, hanya tipe **PDF, PNG, JPG/JPEG, DOCX** (validasi ganda di client & server [lib/storage/s3.ts](./lib/storage/s3.ts)).
  - Disimpan di private S3 bucket (`seal-project`) via presigned `PUT` URL; unduhan melalui `GET /api/attachments/[taskId]` yang memverifikasi akses project sebelum menerbitkan presigned `GET` URL.
- **Workflow Status Berurutan:**
  - Task baru selalu dimulai dari **`To Do`**.
  - Perpindahan status ditegakkan **berurutan di sisi server**: `To Do → In Progress → Done` (loncat dari `To Do` langsung ke `Done` atau mundur ditolak `400 Bad Request`).
  - Setiap pembuatan task dan perubahan status otomatis tercatat ke tabel **`task_log`** lengkap dengan user pengubah & timestamp, lalu ditampilkan di dialog detail/edit task.

### 4. Frontend & UX
- Halaman lengkap: `/login`, `/register`, `/dashboard`, `/dashboard/[slug]` (Kanban Board 3 kolom + pop-up dialog tambah/edit task & kelola member), `/settings` (khusus Admin), dan `/docs` (Swagger UI).
- Pencarian real-time (`useDeferredValue`) dan filter task berdasarkan **Status** & **Assignee**.
- Responsif (sidebar drawer khusus mobile, fixed sidebar di desktop) serta dilengkapi **loading** (`loading.tsx`), **error** (`error.tsx`), **not-found** (`not-found.tsx`), dan **empty state**.

---

## Arsitektur Sistem

### Alur Request & Layering

```mermaid
flowchart TD
    Browser["Browser (Next.js Client + shadcn/ui)"]
    Proxy["proxy.ts (Next.js 16 Middleware)"]
    RSC["Server Components (App Router + Suspense)"]
    SA["Server Actions (lib/actions/workspace.ts, lib/auth/action.ts)"]
    API["REST Route Handlers (/api/*)"]
    RBAC["RBAC Guard (lib/auth/rbac.ts — React.cache + auth.getSession)"]
    Service["Shared Domain Services + Zod Validation (lib/services/*)"]
    NeonAuth["Neon Auth (Managed Better Auth — OAuth & scrypt)"]
    DB["PostgreSQL (Drizzle ORM — public + neon_auth)"]
    S3["Neon Object Storage (Private S3 Bucket: seal-project)"]

    Browser -->|"Page navigation"| Proxy
    Proxy -->|"Check signed session cookie / OAuth verifier"| RSC
    Browser -->|"Form submit / mutations"| SA
    Browser -->|"REST / Swagger Try-it-out"| API
    RSC --> RBAC
    SA --> RBAC
    API --> RBAC
    RBAC -->|"Validate signed cookie / session"| NeonAuth
    RBAC --> Service
    Service --> DB
    Browser -->|"Presigned PUT (direct upload)"| S3
    API -->|"Sign PUT / GET URLs"| S3
```

**Prinsip Arsitektur:**
1. **Single Source of Truth (Zod + Service Layer):** Validasi input dan logika bisnis berada di `lib/services/*` dan `lib/auth/schema.ts`, dipakai bersama oleh **Server Actions**, **REST API `/api/*`**, dan generator **OpenAPI (`/api/openapi.json`)** — menghindari duplikasi logika maupun drift dokumentasi.
2. **Defense in Depth:** `proxy.ts` melindungi route halaman, sedangkan setiap Server Component, Server Action, dan API Route memanggil `requireUser()`, `requireAdmin()`, atau `requireProjectAccess()`.
3. **Performa Frontend (`react-best-practices`):**
   - `React.cache()` pada `getCurrentUser()` mencegah pemanggilan ganda `auth.getSession()` dalam satu render `layout` + `page`.
   - `Promise.all` pada seluruh query independen di server (menghilangkan waterfall).
   - Single modal context (`WorkspaceModalProvider`) yang hanya mengekspos setter `setActive` stabil + `next/dynamic` untuk lazy-loading dialog.
   - Single-pass filter + bucket pada Kanban board (`useMemo`), kartu `memo()` dengan `content-visibility: auto`, dan uncontrolled `<form action={...}>` dengan `useActionState`.

---

## Desain Database & ERD

Schema didefinisikan dengan Drizzle ORM di [lib/drizzle/schema.ts](./lib/drizzle/schema.ts) dengan dua PostgreSQL schema:
- **`neon_auth`** (dikelola Neon Auth): menyimpan tabel `user`, `account`, `session`, `verification`.
- **`public`** (dikelola Drizzle migration): `projects`, `project_members`, `task`, `task_assignees`, `task_log`.

```mermaid
erDiagram
    NEON_AUTH_USER {
        uuid id PK
        text name
        text email UK
        boolean emailVerified
        text image
        text role "admin | user"
        timestamptz createdAt
        timestamptz updatedAt
    }

    PROJECTS {
        bigint id PK "IDENTITY"
        text name
        text slug UK
        uuid created_by FK "ON DELETE CASCADE"
        uuid updated_by FK "ON DELETE SET NULL"
        timestamptz created_at
        timestamptz updated_at
    }

    PROJECT_MEMBERS {
        bigint id PK "IDENTITY"
        uuid user_id FK "ON DELETE CASCADE"
        bigint project_id FK "ON DELETE CASCADE"
        timestamptz created_at
    }

    TASK {
        bigint id PK "IDENTITY"
        bigint project_id FK "ON DELETE CASCADE"
        text title
        text description
        task_priority priority "Low | Medium | High"
        task_status status "To Do | In Progress | Done"
        date due_date
        text attachments "Private S3 object key (nullable)"
        timestamptz created_at
        timestamptz updated_at
    }

    TASK_ASSIGNEES {
        bigint task_id PK, FK "ON DELETE CASCADE"
        uuid user_id PK, FK "ON DELETE CASCADE"
        timestamptz assigned_at
    }

    TASK_LOG {
        bigint id PK "IDENTITY"
        bigint task_id FK "ON DELETE CASCADE"
        task_status status "To Do | In Progress | Done"
        uuid changed_by FK "ON DELETE SET NULL"
        timestamptz created_at
    }

    NEON_AUTH_USER ||--o{ PROJECTS : "owns (created_by)"
    NEON_AUTH_USER ||--o{ PROJECTS : "last updates (updated_by)"
    NEON_AUTH_USER ||--o{ PROJECT_MEMBERS : "joins"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has members"
    PROJECTS ||--o{ TASK : "contains"
    TASK ||--o{ TASK_ASSIGNEES : "assigned via"
    NEON_AUTH_USER ||--o{ TASK_ASSIGNEES : "assigned to"
    TASK ||--o{ TASK_LOG : "records status history"
    NEON_AUTH_USER ||--o{ TASK_LOG : "changes status (changed_by)"
```

**Constraint & Index Penting:**
- `projects.slug` memiliki constraint `UNIQUE`.
- `project_members` memiliki unique index `(project_id, user_id)` untuk mencegah duplikasi keanggotaan.
- `task_assignees` memakai composite primary key `(task_id, user_id)` untuk mendukung multi-assignee tanpa duplikasi.
- Seluruh kolom foreign key diberi B-tree index (`projects_created_by_idx`, `projects_updated_by_idx`, `project_members_user_id_idx`, `task_project_id_idx`, `task_assignees_user_id_idx`, `task_log_task_id_idx`, `task_log_changed_by_idx`) plus composite index `task_project_status_idx (project_id, status)` untuk query board.

---

## Panduan Instalasi & Setup Environment

### Prasyarat
- **Bun** (`>= 1.3`, direkomendasikan) atau **Node.js** (`>= 20.19`)
- Database PostgreSQL (**Neon Cloud** atau **PostgreSQL Lokal**)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/Arropi/seal-projects.git
cd seal-projects
bun install
cp .env.example .env
```

---

### 2. Setup Database & `.env`

Pilih salah satu opsi database di bawah ini:

#### Opsi A: Menggunakan Neon (Direkomendasikan — Cloud Postgres + Neon Auth + Neon Storage)

1. Buat project di [Neon Console](https://console.neon.tech/), lalu salin connection string PostgreSQL ke `DATABASE_URL`.
2. Aktifkan **Neon Auth** di Neon Console:
   - Aktifkan metode login **Email & Password** serta provider **Google** dan/atau **GitHub**.
   - Daftarkan `http://localhost:3000` (dan domain production Anda) ke **Trusted Domains**.
   - Untuk OAuth Google/GitHub, daftarkan callback URL `{NEON_AUTH_BASE_URL}/callback/google` dan `{NEON_AUTH_BASE_URL}/callback/github` di dashboard provider OAuth masing-masing.
   - Salin **Auth Base URL** ke `NEON_AUTH_BASE_URL`.
   - Generate secret minimal 32 karakter untuk `NEON_AUTH_COOKIE_SECRET`:
     ```bash
     openssl rand -base64 32
     ```
3. *(Opsional untuk upload attachment)* Aktifkan **Neon Object Storage**, buat private bucket bernama `seal-project`, izinkan CORS `PUT` dari origin aplikasi (`http://localhost:3000`), lalu isi `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, dan `NEON_STORAGE_BUCKET=seal-project`.

Contoh `.env` untuk Neon:
```env
DATABASE_URL=postgresql://user:password@ep-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
NEON_AUTH_BASE_URL=https://ep-xxxx.neonauth.us-east-2.aws.neon.tech/neondb/auth
NEON_AUTH_COOKIE_SECRET=replace-with-a-random-secret-at-least-32-characters-long

AWS_ENDPOINT_URL_S3=https://storage.us-east-2.aws.neon.tech
AWS_ACCESS_KEY_ID=nak_live_xxxx
AWS_SECRET_ACCESS_KEY=nsk_live_xxxx
AWS_REGION=us-east-2
NEON_STORAGE_BUCKET=seal-project

NEXT_PUBLIC_APP_URL=http://localhost:3000
SEED_DEFAULT_PASSWORD=Password123!
```

---

#### Opsi B: Menggunakan PostgreSQL Lokal

1. Pastikan PostgreSQL berjalan lokal (atau jalankan cepat via Docker):
   ```bash
   docker run --name seal-postgres \
     -e POSTGRES_USER=postgres \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=seal_project \
     -p 5432:5432 -d postgres:16
   ```
2. Set `DATABASE_URL` di `.env`:
   ```env
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/seal_project
   ```
3. **Ubah driver Drizzle dari Neon HTTP ke Node Postgres** karena [lib/drizzle/config.ts](./lib/drizzle/config.ts) secara default memakai `drizzle-orm/postgres/neon-http` (khusus protokol HTTP Neon):
   ```bash
   bun add pg
   bun add -d @types/pg
   ```
   Lalu ubah [lib/drizzle/config.ts](./lib/drizzle/config.ts) menjadi:
   ```ts
   import 'dotenv/config';
   import { drizzle } from 'drizzle-orm/node-postgres';

   export const db = drizzle(process.env.DATABASE_URL!);
   ```
4. **Catatan Autentikasi & Storage pada Mode Lokal:**
   - Migration SQL di `drizzle/` sudah menyertakan `CREATE SCHEMA IF NOT EXISTS "neon_auth"` dan `CREATE TABLE IF NOT EXISTS "neon_auth"."user"`, sehingga `bun run db:migrate` berjalan bersih di PostgreSQL lokal.
   - Karena layer autentikasi aplikasi memakai `@neon/auth` (Managed Better Auth), variabel `NEON_AUTH_BASE_URL` dan `NEON_AUTH_COOKIE_SECRET` tetap diperlukan agar endpoint login/register/OAuth dan seeder dapat memanggil layanan auth. Jika ingin sepenuhnya offline tanpa Neon Auth, Anda perlu menjalankan server Better Auth lokal yang terhubung ke database lokal tersebut dan mengarahkan `NEON_AUTH_BASE_URL` ke URL server Better Auth lokal Anda.
   - Untuk attachment di mode lokal, `AWS_ENDPOINT_URL_S3` dapat diarahkan ke **MinIO** / S3-compatible lokal (dengan bucket `seal-project`), atau dibiarkan kosong (aplikasi tetap berjalan normal tanpa fitur upload attachment).

---

### 3. Menjalankan Migration & Seeder

```bash
# Jalankan SQL migration dari folder drizzle/
bun run db:migrate

# (Alternatif saat development cepat: sinkronisasi schema langsung)
# bun run db:push

# Jalankan seeder manual (idempotent — aman dijalankan ulang)
bun run db:seed
```

### 4. Menjalankan Aplikasi

```bash
bun run dev
```

Buka `http://localhost:3000` di **Chrome / Firefox / Edge**.

> **Catatan Safari di macOS lokal:** `@neon/auth` menggunakan cookie ber-prefix `__Secure-` dengan atribut `Secure`. Safari menolak cookie `Secure` pada plain `http://localhost`. Gunakan Chrome/Firefox saat development di HTTP, atau jalankan `bun run dev -- --experimental-https` dan buka `https://localhost:3000` (daftarkan juga di Trusted Domains Neon Auth).

---

## Akun Demo (Hasil Seeder)

Seeder ([lib/drizzle/seed.ts](./lib/drizzle/seed.ts)) membuat **3 akun** (melalui Neon Auth `/sign-up/email` sehingga langsung bisa dipakai login), **3 project** (kepemilikan 1 project per akun; `User Satu` juga menjadi member di project milik Admin), dan **6 task** (2 task di tiap project mencakup status `To Do`, `In Progress`, dan `Done`, plus riwayat `task_log`):

**Password default semua akun:** `Password123!` *(atau nilai `SEED_DEFAULT_PASSWORD` di `.env`)*

| Role | Nama | Email | Password | Project Dimiliki (Owner) | Project Diikuti (Member) |
| --- | --- | --- | --- | --- | --- |
| **Admin** | Admin Seal | `admin@sealproject.dev` | `Password123!` | Seal Core Platform | *(Akses penuh semua project)* |
| **Member** | User Satu | `user1@sealproject.dev` | `Password123!` | Client Portal Redesign | Seal Core Platform *(total 2 project)* |
| **Member** | User Dua | `user2@sealproject.dev` | `Password123!` | Mobile App MVP | — *(total 1 project)* |

---

## Dokumentasi Endpoint API (Swagger / OpenAPI)

Dokumentasi API interaktif berbasis **Swagger UI (OpenAPI 3.0.3)** tersedia langsung di aplikasi:
- **Swagger UI:** [`http://localhost:3000/docs`](http://localhost:3000/docs)
- **OpenAPI JSON Spec:** [`http://localhost:3000/api/openapi.json`](http://localhost:3000/api/openapi.json)

> Untuk mencoba endpoint terproteksi di Swagger UI (**Try it out**), jalankan `POST /api/auth/login` terlebih dahulu (atau login lewat `/login`) agar session cookie aktif di browser.

| Tag | Method | Endpoint | Akses | Deskripsi |
| --- | --- | --- | --- | --- |
| Auth | `POST` | `/api/auth/login` | Publik | Login email & password (validasi Zod + set session cookie) |
| Auth | `POST` | `/api/auth/register` | Publik | Registrasi akun baru (validasi Zod + set session cookie) |
| Auth | `GET/POST` | `/api/auth/[...path]` | Publik | Proxy endpoint Neon Auth (OAuth callback, sign-out, session) |
| Projects | `GET` | `/api/projects` | Auth | Daftar project (Member: milik/diikuti; Admin: semua) |
| Projects | `POST` | `/api/projects` | Auth | Membuat project baru (slug otomatis & unik) |
| Projects | `GET` | `/api/projects/{slug}` | Member/Owner/Admin | Detail project, tim, task, assignee, dan `task_log` |
| Projects | `PATCH` | `/api/projects/{slug}` | Owner / Admin | Mengubah nama project |
| Projects | `DELETE` | `/api/projects/{slug}` | Owner / Admin | Menghapus project beserta seluruh task-nya |
| Members | `GET` | `/api/projects/{slug}/members` | Member/Owner/Admin | Daftar owner & member project |
| Members | `POST` | `/api/projects/{slug}/members` | Owner / Admin | Menambahkan member ke project berdasarkan email |
| Members | `DELETE` | `/api/projects/{slug}/members/{userId}` | Owner / Admin | Menghapus member dari project & assignment task-nya |
| Tasks | `GET` | `/api/projects/{slug}/tasks` | Member/Owner/Admin | Daftar task dengan query `?q=&status=&assignee=` |
| Tasks | `POST` | `/api/projects/{slug}/tasks` | Member/Owner/Admin | Membuat task baru (status default `To Do`, wajib `dueDate >= today` & minimal 1 assignee) |
| Tasks | `GET` | `/api/tasks/{id}` | Member/Owner/Admin | Detail task + assignees + `task_log` |
| Tasks | `PATCH` | `/api/tasks/{id}` | Member/Owner/Admin | Update task; transisi status wajib berurutan (`To Do → In Progress → Done`) & dicatat ke `task_log` |
| Tasks | `DELETE` | `/api/tasks/{id}` | Member/Owner/Admin | Menghapus task |
| Attachments | `POST` | `/api/attachments/presign` | Member/Owner/Admin | Generate presigned `PUT` URL ke Neon Object Storage (validasi PDF/PNG/JPG/DOCX, maks. 2 MB) |
| Attachments | `GET` | `/api/attachments/{taskId}` | Member/Owner/Admin | Redirect ke presigned `GET` URL (atau `?mode=json` untuk URL JSON) |
| Users | `GET` | `/api/users` | Admin | Daftar seluruh user beserta jumlah project |
| Users | `PATCH` | `/api/users/{id}` | Admin | Ubah role user (`admin` / `user`), blokir ubah akun sendiri |
| Users | `DELETE` | `/api/users/{id}` | Admin | Hapus user & cascade project miliknya, blokir hapus akun sendiri |

---

## Scripts Tersedia

```bash
bun run dev          # Jalankan Next.js dev server (Turbopack)
bun run build        # Build produksi Next.js
bun run start        # Jalankan server produksi
bun run lint         # Jalankan ESLint
bun run db:generate  # Generate file SQL migration dari schema Drizzle
bun run db:migrate   # Eksekusi migration ke database
bun run db:push      # Push schema langsung ke database (dev)
bun run db:seed      # Jalankan manual seeder (idempotent)
```
