# FinNest — Personal Finance Tracker

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](https://opensource.org/licenses/ISC)
[![Node.js Version](https://img.shields.io/badge/Node.js-v16+-brightgreen.svg)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express-4.19.2-lightgrey.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-green.svg)](https://mongoosejs.com/)
[![Test Coverage](https://img.shields.io/badge/Coverage-80%25+-success.svg)](https://jestjs.io/)

A modern, responsive, and full-stack personal finance web application built to help individuals track daily income and expenses, monitor monthly category budgets, and reach savings goals.

> **Project Purpose**: FinNest is a portfolio and learning project built to demonstrate clean full-stack engineering: responsive vanilla HTML/CSS/JavaScript, clean REST API design with Node.js and Express, stateless JWT authentication, MongoDB data modeling, and robust test coverage.

---

## 📑 Table of Contents

- [Project Overview](#-project-overview)
- [Key Features](#-key-features)
- [Technology Stack](#-technology-stack)
- [UI & Screenshots](#-ui--screenshots)
- [Folder Structure](#-folder-structure)
- [Getting Started Locally](#-getting-started-locally)
- [REST API Reference](#-rest-api-reference)
- [Environment Variables](#-environment-variables)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [Deployment Architecture](#-deployment-architecture)
- [Known Limitations & Honest Implementation Status](#-known-limitations--honest-implementation-status)
- [License](#-license)

---

## 🌟 Project Overview

Managing personal finances often feels overwhelming due to cluttered spreadsheets or over-engineered banking apps. **FinNest** focuses on essential personal finance workflows with zero bloat:
1. **Know Your Cash Flow**: Immediate visibility into your total balance, monthly income, and monthly expenses.
2. **Stay Within Budget**: Visual progress bars show spending against monthly limits with warning thresholds.
3. **Build Savings**: Track progress toward milestones with direct deposits and real-time completion percentages.
4. **Simple & Stateless Architecture**: Built with vanilla frontend technologies (no heavy frameworks like React or Angular needed) backed by a decoupled Node.js/Express REST API and MongoDB.

---

## ✨ Key Features

### 🔐 Authentication & Session Security
- **User Registration & Login**: Account creation with real-time client validation and strong password requirements.
- **Bcrypt Hashing**: Passwords salted and cryptographically hashed with `bcryptjs` (salt cost: 10). Plaintext passwords are never stored.
- **JWT Authorization**: Stateless session management using standard JSON Web Tokens stored in browser `localStorage`.
- **Instant Demo Login**: One-click demo login (`demo@finnest.com`) that automatically seeds sample financial transactions, budgets, and a savings goal on first use.
- **Password Reset**: Client-side reset flow integrated with EmailJS to securely deliver verification codes.

### 💰 Transactions & Ledger
- **Full CRUD Operations**: Create, read, update, and delete income and expense records.
- **Real-Time Balance Recalculation**: Net balance, total income, and total expenses update immediately on every mutation.
- **Category Tagging**: Organize spending into Housing, Food, Utilities, Entertainment, Healthcare, Transportation, and Income.
- **Search & Filtering**: Filter ledger entries by type (Income/Expense), category, date range, or text search.
- **Data Export**: Export your complete transaction history to CSV format or print formatted PDF statements directly from the browser.

### 📊 Monthly Budgets & Spending Limits
- **Category Limits**: Set monthly spending targets for key expense categories.
- **Progress Tracking**: Dynamic progress bars indicate current spending vs. allocated budget.
- **Visual Alert Thresholds**: Progress indicators shift from blue/green (healthy) to amber/red as spending approaches or exceeds 100%.

### 🎯 Savings Goal
- **Target Tracking**: Set a goal name, target amount, and deadline.
- **Quick Contributions**: Add funds directly toward your target with automatic ledger adjustment.
- **Progress Bar**: Animated percentage bar showing completion status.

---

## 🛠️ Technology Stack

| Layer | Technologies | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | HTML5, CSS3, Vanilla JavaScript (ES6+) | Semantic markup, custom responsive design system, zero client bundle overhead |
| **Styling & Design** | Custom Vanilla CSS, CSS Grid, Flexbox, Glassmorphism | Custom design tokens, dark theme accents, micro-animations, mobile responsiveness |
| **Backend Runtime** | Node.js (v16+) & Express.js (v4.19) | Modular REST API server, routing, and HTTP middleware |
| **Database & ODM** | MongoDB & Mongoose (v8.5) | Document schema modeling, data validation, cascading queries |
| **Security & Auth** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors` | Token issuance, password hashing, and origin whitelisting |
| **Testing** | Jest (v30), Supertest (v7), `mongodb-memory-server` | Automated unit and integration test suite with in-memory database |
| **Hosting & Cloud** | Netlify (Frontend), Render (Backend), MongoDB Atlas (Database) | Production CDN delivery, cloud compute, and managed database |

---

## 📸 UI & Screenshots

> *Placeholder previews for screenshots. Add your application screenshots to `docs/screenshots/` to display them here.*

| Dashboard & Overview | Monthly Budgets & Goals |
| :---: | :---: |
| ![FinNest Dashboard](docs/screenshots/dashboard.png)<br>*(Primary ledger, metrics cards, and recent transactions)* | ![Budgets & Goals](docs/screenshots/budgets.png)<br>*(Visual progress bars and category breakdown)* |

| Authentication & Demo Login | Responsive Mobile Layout |
| :---: | :---: |
| ![Authentication](docs/screenshots/auth.png)<br>*(Registration, login, and instant demo account)* | ![Mobile View](docs/screenshots/mobile.png)<br>*(Collapsible sidebar and responsive cards on mobile)* |

---

## 📁 Folder Structure

```text
finest-pro/
├── index.html               # Public landing page with features & call-to-action
├── login.html               # User sign-in page with instant demo login
├── register.html            # User registration page
├── reset-password.html      # Password reset flow (EmailJS integration)
├── dashboard.html           # Main financial dashboard (protected view)
│
├── css/                     # Styling architecture
│   ├── style.css            # Base typography, layout, variables, landing styles
│   ├── auth.css             # Authentication cards, form inputs, validation feedback
│   ├── dashboard.css        # Dashboard layout, metrics cards, modal sheets, tables
│   ├── animations.css       # Keyframes, fade-ins, and button hover micro-interactions
│   └── responsive.css       # Media queries for tablets (768px) and mobile (480px)
│
├── js/                      # Frontend JavaScript modules
│   ├── config.js            # Environment detection (localhost vs. Render production)
│   ├── app.js               # Landing page navigation, modals, and FAQ accordions
│   ├── auth.js              # Auth handlers, JWT token storage, validation, demo login
│   └── dashboard.js         # REST API fetch calls, chart rendering, ledger CRUD
│
├── backend/                 # Node.js + Express backend service
│   ├── package.json         # Backend dependencies, Jest scripts
│   ├── server.js            # Express application entrypoint, CORS & MongoDB connection
│   ├── seed.js              # Automatic seeding utility for demo account
│   ├── .env.example         # Environment template for local development
│   │
│   ├── models/              # Mongoose data schemas
│   │   ├── User.js          # User schema with pre-save bcrypt hashing hook
│   │   ├── Transaction.js   # Ledger items (type, category, amount, date, user ref)
│   │   ├── Budget.js        # Monthly spending category limits (user ref)
│   │   └── SavingsGoal.js   # Target amount and current balance (user ref)
│   │
│   ├── routes/              # Express API route controllers
│   │   ├── auth.js          # /api/auth (register, login, me)
│   │   ├── transactions.js  # /api/transactions (CRUD + search/filter)
│   │   ├── budgets.js       # /api/budgets (CRUD + bulk upsert)
│   │   └── savingsGoal.js   # /api/savings-goal (CRUD + contribute)
│   │
│   ├── middleware/          # Express middlewares
│   │   ├── auth.js          # JWT Bearer token verification
│   │   └── errorHandler.js  # Centralized error handler and Mongoose error parser
│   │
│   └── tests/               # Automated test suites
│       ├── setup.js         # Jest in-memory MongoDB lifecycle hooks
│       ├── auth.test.js     # Auth endpoint tests (register, login, bad pass, etc.)
│       ├── transactions.test.js # Transaction CRUD and authorization tests
│       ├── budgets.test.js  # Budget route tests
│       └── savingsGoal.test.js  # Savings goal and contribution tests
│
├── netlify.toml             # Netlify deployment configuration & security headers
├── render.yaml              # Render Web Service Blueprint (IaC)
└── .gitignore               # Strict exclusion of .env and node_modules
```

---

## 🚀 Getting Started Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (version 16.x or higher)
- [MongoDB](https://www.mongodb.com/) (either running locally at `mongodb://localhost:27017` or a free MongoDB Atlas connection URI)
- Modern web browser (Chrome, Firefox, Safari, Edge)

---

### Step 1: Clone the Repository
```bash
git clone https://github.com/<your-username>/finnest.git
cd finnest
```

---

### Step 2: Configure & Start the Backend

1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create your local environment configuration:
   ```bash
   cp .env.example .env
   ```
4. Verify your `.env` settings:
   ```ini
   NODE_ENV=development
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/finnest
   JWT_SECRET=local_development_jwt_secret_key_change_in_production
   JWT_EXPIRES_IN=7d
   FRONTEND_URL=http://localhost:3000
   ```
5. Start the backend server:
   ```bash
   # Normal start:
   npm start

   # Or development mode with auto-reload:
   npm run dev
   ```

You will see:
```text
✅ [MongoDB] Successfully connected to database.
🌱 [Seed] Demo user ready: demo@finnest.com
🚀 [Server] FinNest API server running on port 5000
📡 [Health] http://localhost:5000/api/health
```

---

### Step 3: Run the Frontend

Since FinNest uses vanilla HTML, CSS, and JavaScript, no build step or bundler is required. Serve the root directory using any local HTTP server:

**Option A: Using Python (Built-in)**
```bash
# In the project root:
python -m http.server 3000
```

**Option B: Using Node `serve`**
```bash
npx serve . -p 3000
```

**Option C: VS Code Live Server Extension**
Right-click `index.html` and select **"Open with Live Server"** (runs on port 5500).

Open your browser and navigate to:
```text
http://localhost:3000
```

The frontend in `js/config.js` automatically detects `localhost` and routes API requests to `http://localhost:5000/api`.

---

## 📡 REST API Reference

All protected endpoints require an `Authorization: Bearer <jwt_token>` header.

### 🔑 Authentication (`/api/auth`)

| Method | Endpoint | Protected | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register new account (`name`, `email`, `password`) | `201`, `400` |
| `POST` | `/api/auth/login` | No | Authenticate user & return JWT token | `200`, `400`, `401` |
| `GET` | `/api/auth/me` | **Yes** | Get profile of currently authenticated user | `200`, `401`, `404` |

### 💵 Transactions (`/api/transactions`)

| Method | Endpoint | Protected | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/transactions` | **Yes** | List user transactions (supports `?type=&category=&search=`) | `200`, `401` |
| `POST` | `/api/transactions` | **Yes** | Create transaction (`description`, `amount`, `type`, `category`, `date`) | `201`, `400`, `401` |
| `PUT` | `/api/transactions/:id` | **Yes** | Update an existing transaction | `200`, `400`, `401`, `404` |
| `DELETE` | `/api/transactions/:id` | **Yes** | Delete a transaction | `200`, `401`, `404` |

### 📊 Budgets (`/api/budgets`)

| Method | Endpoint | Protected | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/budgets` | **Yes** | Get all monthly category budget limits for the user | `200`, `401` |
| `PUT` | `/api/budgets` | **Yes** | Bulk update/upsert monthly category budgets | `200`, `400`, `401` |
| `POST` | `/api/budgets` | **Yes** | Create or update a single category budget | `200`, `201`, `400`, `401` |

### 🎯 Savings Goal (`/api/savings-goal`)

| Method | Endpoint | Protected | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/savings-goal` | **Yes** | Get user's active savings goal | `200`, `401`, `404` |
| `PUT` | `/api/savings-goal` | **Yes** | Create or update savings goal target and deadline | `200`, `201`, `400`, `401` |
| `POST` | `/api/savings-goal/contribute`| **Yes** | Deposit funds toward current savings target | `200`, `400`, `401` |

### 🩺 System & Health

| Method | Endpoint | Protected | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/health` | No | Server uptime and health verification | `200` |
| `GET` | `/` | No | Root API metadata and status | `200` |

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Default / Example | Purpose |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Optional | `development` (or `production`) | Controls error output verbosity and CORS behavior |
| `PORT` | Optional | `5000` | Port where Express listens for incoming HTTP requests |
| `MONGO_URI` | **Required** | `mongodb://localhost:27017/finnest` | MongoDB connection string (Local or MongoDB Atlas) |
| `JWT_SECRET` | **Required** | `your_64_char_secret_string` | Secret key used to sign and verify user JWTs |
| `JWT_EXPIRES_IN`| Optional | `7d` | Token expiration time (e.g., `24h`, `7d`, `30d`) |
| `FRONTEND_URL` | Optional | `http://localhost:3000` | Allowed origin for Cross-Origin Resource Sharing (CORS) |

### Frontend Client
The frontend uses [js/config.js](file:///c:/Users/pande/OneDrive/Desktop/finest%20pro/js/config.js) to configure the API base URL:
```javascript
const RENDER_BACKEND_URL = "https://your-backend.onrender.com/api";
```
No environment secrets are stored in the client.

---

## 🧪 Testing & Quality Assurance

FinNest features an automated test suite built with **Jest** and **Supertest**, utilizing **`mongodb-memory-server`** to ensure tests run in complete isolation without affecting development or production databases.

### Run Tests
```bash
cd backend
npm test
```

### Coverage Highlights
The test suite covers:
- **Authentication**: Registration with duplicate email detection, login with matching & mismatching credentials, invalid body payloads.
- **Protected Middleware**: Rejection of requests with missing, malformed, or expired Bearer tokens (`401 Unauthorized`).
- **Transactions CRUD**: Record creation, listing with ownership checks, updates, and deletion.
- **Budget Limits & Goals**: Saving budget configurations, goal retrieval, and deposit contributions.

All 47 tests pass with **80%+ code coverage** across routes, models, and middleware.

---

## 🌐 Deployment Architecture

```text
  [ User Browser ]
        |
        +-----> Netlify (Static Hosting) ------> Serves HTML, CSS, Vanilla JS
        |
        +-----> Render (Web Service) ----------> Node.js / Express REST API
                    |
                    +-----> MongoDB Atlas -----> Managed Cloud Database (M0)
```

- **Frontend**: Deployed to **Netlify** with caching and security headers defined in `netlify.toml`.
- **Backend**: Hosted on **Render** as a Node Web Service using `render.yaml`.
- **Database**: **MongoDB Atlas** M0 free cluster with network whitelist `0.0.0.0/0`.
- **CORS Protection**: The backend whitelists your Netlify production domain and `*.netlify.app` preview branches.

---

## ⚠️ Known Limitations & Honest Implementation Status

To maintain full transparency, the following outlines what is and isn't implemented in this project:

### ✅ What Is Implemented
- [x] Full user registration, password hashing (bcrypt), and JWT session management.
- [x] Instant one-click Demo Account login with automatic server-side data seeding.
- [x] Complete CRUD ledger operations (create, read, update, delete income & expenses).
- [x] Categorized monthly spending limits with visual progress meters and warning states.
- [x] Savings goal tracking with incremental deposit contributions.
- [x] CSV statement export and browser-based printable PDF reports.
- [x] Responsive layout across desktop, tablet, and mobile screens.
- [x] Fully automated Jest + Supertest test suite with in-memory database.
- [x] Production-ready deployment configs for Netlify and Render.

### ❌ What Is NOT Implemented (Known Limitations)
- [ ] **No Live Bank Integration (Plaid / Open Banking)**: Transactions are entered manually or seeded. Real bank account syncing is not supported.
- [ ] **Client-Side Password Reset**: The password reset screen relies on client-side EmailJS integration for code delivery rather than a server-side transactional email service (SendGrid, Postmark, or AWS SES).
- [ ] **No Two-Factor Authentication (2FA / MFA)**: Sessions rely strictly on email + password; TOTP authenticator apps and SMS codes are not implemented.
- [ ] **No Recurring Transaction Daemon**: There is no background scheduler (e.g. BullMQ or cron) to automatically post recurring monthly subscription expenses.
- [ ] **Single-User Scope (No Shared / Family Accounts)**: Each account is isolated to a single user. There are no shared multi-user ledgers or collaborative household budgets.
- [ ] **Render Free Tier Cold Starts**: On Render's free plan, the backend enters sleep mode after 15 minutes of inactivity, resulting in a ~30–50 second delay on the first API request while the container wakes up.
- [ ] **No Receipt / Image OCR**: Expense entries do not support receipt image attachments or OCR text extraction.

---

## 📄 License

This project is licensed under the [ISC License](file:///c:/Users/pande/OneDrive/Desktop/finest%20pro/backend/package.json). Feel free to use, modify, and distribute for educational or personal purposes.
