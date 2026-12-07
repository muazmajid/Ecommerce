# TRACE.PK — Online Clothing Brand (E‑Commerce Web App)

A full‑stack e‑commerce application for a Pakistani streetwear brand.

- **Frontend:** React 18 + TypeScript + Vite + Tailwind (Arctic Teal theme)
- **Backend:** Node.js + Express REST API
- **Database:** MySQL 8.0+ (via `mysql2`)
- **Auth:** JWT (separate scopes for Customer and Admin)

---

## Contents

1. [Prerequisites](#1-prerequisites)
2. [Quick Setup (TL;DR)](#2-quick-setup-tldr)
3. [Step‑by‑Step Setup](#3-stepbystep-setup)
   - [3.1 Clone the repo](#31-clone-the-repo)
   - [3.2 Database setup (MySQL)](#32-database-setup-mysql)
   - [3.3 Configure environment variables](#33-configure-environment-variables)
   - [3.4 Install dependencies](#34-install-dependencies)
   - [3.5 Run the migration](#35-run-the-migration)
   - [3.6 Seed the database](#36-seed-the-database)
   - [3.7 Create an admin account](#37-create-an-admin-account)
   - [3.8 Start the servers](#38-start-the-servers)
4. [Accessing the App](#4-accessing-the-app)
5. [Project Structure](#5-project-structure)
6. [API Endpoints](#6-api-endpoints)
7. [Admin Helper Scripts](#7-admin-helper-scripts)
8. [Troubleshooting](#8-troubleshooting)
9. [Git Workflow Notes](#9-git-workflow-notes)

---

## 1. Prerequisites

Install these on your machine **before** starting.

| Tool | Version | Notes |
|---|---|---|
| **Node.js** | v18 or v20 LTS | <https://nodejs.org> — bundled npm is fine |
| **MySQL Server** | 8.0+ | Running locally on port 3306 (`sudo systemctl status mysql`) |
| **Git** | Latest | For cloning and pulling |

> ✅ **Check everything is ready:**
> ```bash
> node -v       # v18+ or v20+
> npm -v        # 9+ or 10+
> git --version
> ```

---

## 2. Quick Setup (TL;DR)

```bash
# 1. Clone
git clone https://github.com/huzaifahayee/Tracepk---Online-shopping-store-replica.git
cd Tracepk---Online-shopping-store-replica

# 2. DB: create schema + an app user (see 3.2 for details)
sudo mysql < Database/mysql/schema.sql
sudo mysql -e "CREATE USER IF NOT EXISTS 'tracepk'@'localhost' IDENTIFIED BY 'tracepk_dev_pw'; GRANT ALL ON OnlineClothingBrand.* TO 'tracepk'@'localhost';"

# 3. Env files
cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env
# ...then edit backend/.env (DB_PASSWORD + JWT_SECRET)

# 4. Install deps
(cd backend && npm install) && (cd frontend && npm install)

# 5. Seed (categories, products, admin)
cd backend
node scripts/migrateAddCategoryImageUrl.js   # no-op on a fresh MySQL schema
node seedCategories.js
node seedMockProducts.js
node scripts/createAdmin.js admin admin@trace.pk YourPassword123 "TRACE Admin"
cd ..

# 6. Run (in two terminals)
cd backend  && npm run dev   # http://localhost:5000
cd frontend && npm run dev   # http://localhost:5173
```

---

## 3. Step‑by‑Step Setup

### 3.1 Clone the repo

```bash
git clone https://github.com/huzaifahayee/Tracepk---Online-shopping-store-replica.git
cd Tracepk---Online-shopping-store-replica
```

### 3.2 Database setup (MySQL)

1. Make sure MySQL is running: `sudo systemctl status mysql` (start with `sudo systemctl start mysql`).
2. Create the database and tables (this also seeds the announcement-bar setting):
   ```bash
   sudo mysql < Database/mysql/schema.sql
   ```
   (If you use a root password instead of socket auth: `mysql -u root -p < Database/mysql/schema.sql`.)
3. Create a dedicated MySQL user for the app:
   ```bash
   sudo mysql -e "CREATE USER IF NOT EXISTS 'tracepk'@'localhost' IDENTIFIED BY 'tracepk_dev_pw'; GRANT ALL PRIVILEGES ON OnlineClothingBrand.* TO 'tracepk'@'localhost'; FLUSH PRIVILEGES;"
   ```
   Pick your own password and use the same one in `backend/.env`.
4. Check it worked:
   ```bash
   mysql -u tracepk -p -e "USE OnlineClothingBrand; SHOW TABLES;"
   ```
   You should see `Admins, Categories, Order_Items, Orders, Products, Settings, Shopping_Cart, Users`.
5. *(Optional)* `sudo mysql OnlineClothingBrand < Database/mysql/triggers.sql` adds an `Order_Status_Log` audit table + trigger.

> 💡 To start over: `sudo mysql -e "DROP DATABASE OnlineClothingBrand"` and re-run step 2.
>
> The original SQL Server scripts in `Database/*.sql` (`schema.sql`, `triggers.sql`, the `*Queries.sql` files) are kept for reference only — the app no longer uses them.

### 3.3 Configure environment variables

Both `backend` and `frontend` have `.env.example` files. **Copy them to `.env`** and fill in your values. `.env` files are **not** tracked by git (each teammate has their own).

#### Backend (`backend/.env`)

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=OnlineClothingBrand
DB_USER=tracepk
DB_PASSWORD=tracepk_dev_pw
JWT_SECRET=replace_with_any_long_random_string_at_least_32_chars
CLIENT_ORIGIN=http://localhost:5173
```

- `JWT_SECRET` can be anything — just keep it consistent. Example: paste the output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- Connecting to a remote MySQL (not localhost)? Set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false` (the default for non-local hosts) and prefer a user created with TLS enforced.

#### Frontend (`frontend/.env`)

The default works for local development:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3.4 Install dependencies

Run `npm install` in **both** folders. This is required even on fresh clones because `node_modules` is not committed.

```bash
cd backend && npm install
cd ../frontend && npm install
cd ..
```

### 3.5 Run the migration

Adds the `image_url` column to `Categories` if it's missing. Safe to run multiple times (it's already in the MySQL schema, so on a fresh setup it just says "nothing to do").

```bash
cd backend
node scripts/migrateAddCategoryImageUrl.js
```

### 3.6 Seed the database

Populate categories and products (~30+ items with images). Run in this order:

```bash
# still inside the backend folder
node seedCategories.js
node seedMockProducts.js
```

Expected output: "Seeded N categories", "Inserted N products".

### 3.7 Create an admin account

Use the proper admin creation script — it hashes the password with bcrypt:

```bash
node scripts/createAdmin.js admin admin@trace.pk YourPassword123 "TRACE Admin"
```

Arguments: `<username> <email> <password> "<full_name>"`.

To manage admins later, see [Admin Helper Scripts](#7-admin-helper-scripts).

> ⚠️ Do **not** use `insertAdmin.js` in the backend root — it stores the password unhashed and is kept only as a legacy reference. Use `scripts/createAdmin.js`.

### 3.8 Start the servers

Open **two** terminals.

**Terminal 1 — Backend:**

```bash
cd backend
npm run dev
```

Expected:
```
Connected to MySQL
Server running on http://localhost:5000
```

**Terminal 2 — Frontend:**

```bash
cd frontend
npm run dev
```

Expected:
```
VITE v5.x.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

---

## 4. Accessing the App

| URL | Who |
|---|---|
| <http://localhost:5173> | Customer storefront (home, shop, cart, checkout) |
| <http://localhost:5173/signup> | Register a new customer |
| <http://localhost:5173/login> | Customer login |
| <http://localhost:5173/admin/login> | Admin panel login |
| <http://localhost:5000/api/health> | Backend health check (should return JSON) |

Default admin credentials (after step 3.7 with the example password):
- Email: `admin@trace.pk`
- Password: whatever you passed to `createAdmin.js`

---

## 5. Project Structure

```
Trace.pk/
├── backend/
│   ├── src/
│   │   ├── config/         # db.js, env.js  (connection pool + env validation)
│   │   ├── middleware/     # auth, adminAuth, errorHandler, uploadProductImage
│   │   ├── routes/         # authRoutes, productRoutes, cartRoutes, orderRoutes,
│   │   │                     adminRoutes, adminProductRoutes, adminAuthRoutes,
│   │   │                     settingsRoutes
│   │   ├── utils/          # apiError, asyncHandler, listCategories
│   │   ├── app.js          # Express app wiring
│   │   └── server.js       # Entry point (npm run dev)
│   ├── scripts/            # createAdmin, listAdmins, resetAdminPassword,
│   │                         migrateAddCategoryImageUrl, inspectUser, listUsers
│   ├── public/             # Static files served by Express (product images)
│   ├── seedCategories.js   # Seed category rows
│   ├── seedMockProducts.js # Seed product catalogue
│   └── .env.example        # Copy → .env
│
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios instance + endpoint wrappers
│   │   ├── components/     # Reusable UI components
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── stores/         # Zustand stores (auth, cart)
│   │   ├── pages/
│   │   │   ├── HomePage, ShopPage, ProductDetailPage, CartPage,
│   │   │   │   CheckoutPage, OrderConfirmationPage, TrackOrderPage,
│   │   │   │   LoginPage, SignupPage, ForgotPasswordPage
│   │   │   ├── account/    # ProfilePage, AddressesPage, OrdersPage, etc.
│   │   │   └── admin/      # AdminLoginPage, OverviewPage, AnalyticsPage,
│   │   │                     AdminProductsPage, CategoriesPage, AdminOrdersPage,
│   │   │                     CustomersPage, InventoryPage, DiscountCodesPage,
│   │   │                     SettingsPage
│   │   ├── types/
│   │   └── App.tsx
│   ├── public/images/      # Product images served by Vite
│   └── .env.example        # Copy → .env
│
├── Database/
│   ├── mysql/              # schema.sql (run first) + optional triggers.sql
│   └── *.sql               # Original SQL Server scripts (reference only)
├── SRS_Group2.docx         # Software Requirements Specification
└── README.md               # This file
```

---

## 6. API Endpoints

All routes are prefixed with `/api`. Requests marked 🔐 require a `Authorization: Bearer <token>` header.

### Public / Auth
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/register` | Customer registration |
| POST | `/api/login` | Customer login (returns JWT) |
| POST | `/api/admin/login` | Admin login (returns admin‑scoped JWT) |

### Products & Categories (public)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/products` | List with `?search`, `?category`, `?sort`, `?page`, `?limit` |
| GET | `/api/products/:id` | Product detail |
| GET | `/api/categories` | List categories (via admin/settings routes) |

### Cart (customer 🔐)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/cart` | View my cart |
| POST | `/api/cart` | Add item |
| PUT | `/api/cart/:cartId` | Update quantity |
| DELETE | `/api/cart/:cartId` | Remove item |

### Orders (customer 🔐)
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/orders` | Place order (transactional) |
| GET | `/api/orders` | My order history |
| GET | `/api/orders/:id` | Single order |

### Admin 🔐 (requires admin JWT)
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admin/dashboard` | Analytics: revenue, top sellers, low stock |
| GET/POST/PUT/DELETE | `/api/admin/products/...` | Product CRUD |
| GET/POST/PUT/DELETE | `/api/admin/categories/...` | Category CRUD |
| GET/PUT | `/api/admin/orders/...` | View + update status |
| GET/DELETE | `/api/admin/users/...` | User management |

Health check: `GET /api/health` — returns `{ success: true, message: "Backend running" }`.

---

## 7. Admin Helper Scripts

Run from inside the `backend` folder.

```bash
# List all admin accounts
node scripts/listAdmins.js

# Create a new admin (bcrypt‑hashed password)
node scripts/createAdmin.js <username> <email> <password> "<full_name>"

# Reset an existing admin's password
node scripts/resetAdminPassword.js <email> <newPassword>

# Debugging customer accounts
node scripts/listUsers.js
node scripts/inspectUser.js <email>
```

---

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `Cannot find module 'multer'` (or similar) | Re‑run `npm install` in the folder that errored. |
| `Missing required env var: DB_HOST` | You didn't create `backend/.env`, or it's missing required keys. Copy from `.env.example` again. |
| `Access denied for user 'tracepk'@'localhost'` | The MySQL user doesn't exist or `DB_PASSWORD` doesn't match. Re-run the `CREATE USER` / `GRANT` command in 3.2. |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL isn't running: `sudo systemctl start mysql`. |
| `Table 'onlineclothingbrand.Users' doesn't exist` | Table names are case-sensitive on Linux. Re-run `Database/mysql/schema.sql` and keep `DB_NAME=OnlineClothingBrand` exactly. |
| Categories don't load on homepage | Run the migration (`scripts/migrateAddCategoryImageUrl.js`) and re‑run `seedCategories.js`. |
| Product images are broken | Re‑run `seedMockProducts.js` so `image_url` fields get populated. |
| Port 5000 or 5173 already in use | Change `PORT` in `backend/.env`, or free the port: `lsof -ti:5000 \| xargs kill`. |
| `Invalid token scope` on admin routes | You're logged in as a customer. Log out and log back in at `/admin/login`. |
| CORS error in browser console | `CLIENT_ORIGIN` in `backend/.env` must exactly match the Vite URL (default `http://localhost:5173`). |
| Build errors after a git pull | `rm -rf frontend/node_modules backend/node_modules` then `npm install` in each. |

---

## 9. Git Workflow Notes

### What's in the repo
- All source code, SQL, and `.env.example` templates.
- `node_modules/`, build output (`frontend/dist/`), and `.env` files are intentionally **not** tracked — each teammate has their own locals.

### Before committing
- **Never commit `backend/.env` or `frontend/.env`.** `.gitignore` already protects against this. If you ever see `.env` show up in `git status`, stop and remove it from staging.
- Don't commit `node_modules/`, `dist/`, or `*.tsbuildinfo`.
- Run the app end‑to‑end at least once before pushing a feature.

### Branching (suggested)
```bash
git checkout -b feature/your-feature-name
# ...make changes...
git add .
git commit -m "short, meaningful message"
git push -u origin feature/your-feature-name
# Then open a pull request on GitHub
```

---

**Group 2 — TRACE.PK**
FAST NUCES Lahore · BS Software Engineering · Batch 24 · Section 4B
Muhammad Huzaifa (24L‑3019) · Syed Saad Ali (24L‑2549) · Muhammad Abdullah Rasheed (24L‑3002)

---

## 10. Docker

The whole stack (MySQL + seed + backend + nginx/frontend) runs from one command. Needs Docker Engine and the Compose plugin.

```bash
cp .env.docker.example .env        # then change the passwords / JWT_SECRET inside
docker compose up -d --build
```

Open <http://localhost:8080> (change `WEB_PORT` in `.env`). Admin login at `/admin/login` uses `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

| Service | What it is |
|---|---|
| `db` | MySQL 8. Creates the schema (`Database/mysql/schema.sql`) on first start. Data lives in the `db_data` volume. |
| `seed` | Runs once after the DB is healthy: loads categories/products and creates the admin **only if the tables are empty**, then exits. |
| `backend` | Express API (not published to the host). Uploaded images live in the `uploads` volume. |
| `frontend` | nginx serving the built React app and proxying `/api` and `/uploads` to the backend. The only published port. |

Useful commands:

```bash
docker compose ps                  # status / health
docker compose logs -f backend     # follow logs
docker compose down                # stop (keeps data)
docker compose down -v             # stop AND delete database + uploads
```

> The Docker stack has its own database (the `db_data` volume). It is separate from any MySQL you installed on your machine for non-Docker development.

---

## 11. Jenkins CI/CD

`Jenkinsfile` at the repo root defines the pipeline; `jenkins/` contains a ready-to-run Jenkins server.

**Pipeline stages:** Checkout → Static checks (backend syntax, frontend `tsc` + build) → Build images → Smoke test (brings up the full stack and checks the site, API, database and admin login through nginx) → Push images → Deploy. Push and Deploy run only on `main`, and only when you set the `REGISTRY` / `DEPLOY` parameters.

### Start Jenkins

```bash
cd jenkins
docker compose up -d --build
docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Open <http://localhost:8081>, paste the password, choose **Select plugins to install → None** (the needed plugins are already baked in), and create your admin user.

### Create the job

1. **New Item** → name `tracepk` → **Pipeline**.
2. **Pipeline → Definition:** *Pipeline script from SCM* → SCM *Git* → Repository URL `https://github.com/muazmajid/Ecommerce.git` → Branch `*/main` → Script Path `Jenkinsfile`.
3. Save, then **Build Now**. (The first build ignores parameters; later builds show *Build with Parameters*.) The pipeline also polls GitHub every ~5 minutes.

### Credentials (Manage Jenkins → Credentials → Global)

| ID | Type | Used for |
|---|---|---|
| `registry-credentials` | Username with password | `docker push` (Docker Hub user + access token, or ECR) |
| `deploy-ssh-key` | SSH username with private key | Deploy stage (SSH to the server) |

### Build parameters

| Parameter | Meaning |
|---|---|
| `REGISTRY` | Image namespace, e.g. `youruser`. Empty = build and test only, no push. |
| `REGISTRY_LOGIN_HOST` | Registry host for login. Empty = Docker Hub. |
| `DEPLOY` / `DEPLOY_HOST` / `DEPLOY_PATH` | Deploy over SSH to `user@host`; the folder needs `docker-compose.yml` and a `.env` with the production secrets. |
