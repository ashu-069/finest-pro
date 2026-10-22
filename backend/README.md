# FinNest Backend API

A lightweight, production-ready REST API built with **Node.js**, **Express**, and **MongoDB (Mongoose)** for the **FinNest** Personal Finance Tracker.

---

## 🏗️ Architecture & Features

- **Authentication & Security**:
  - Passwords salted and hashed with `bcryptjs` (salt rounds: 10) before persisting to the database.
  - Stateless authentication powered by JSON Web Tokens (**JWT**).
  - Protected routes guarded by reusable `authMiddleware` expecting an `Authorization: Bearer <token>` header.
- **Resource Ownership**:
  - Every transaction, budget limit, and savings goal is strictly scoped to `req.user.id`, preventing cross-user data leakage.
- **Data Shapes**:
  - Mirrors the existing frontend state (`finNestTransactions`, `finNestBudgetLimits`, `finNestSavingsGoal`, `finNestUser`).
- **Resilience & Developer Experience**:
  - Configurable via `.env` (`PORT`, `MONGO_URI`, `JWT_SECRET`).
  - Cross-Origin Resource Sharing (**CORS**) enabled for frontend integration.
  - Centralized error handling with friendly Mongoose error formatting (`ValidationError`, `CastError`, duplicate email `11000`).

---

## 📁 Directory Structure

```text
backend/
├── .env.example             # Environment template
├── .env                     # Local environment settings
├── package.json             # Dependencies and scripts
├── server.js                # Express app entrypoint & MongoDB connection
├── README.md                # Documentation and API reference
│
├── middleware/
│   ├── auth.js              # JWT Bearer token verification middleware
│   └── errorHandler.js      # Centralized error handler
│
├── models/
│   ├── User.js              # User schema with bcrypt pre-save hook
│   ├── Transaction.js       # Income & expense ledger model
│   ├── Budget.js            # Monthly category spending limits model
│   └── SavingsGoal.js       # Target & current savings model
│
└── routes/
    ├── auth.js              # /api/auth (register, login, me)
    ├── transactions.js      # /api/transactions (CRUD + search/filter)
    ├── budgets.js           # /api/budgets (CRUD + bulk update)
    └── savingsGoal.js       # /api/savings-goal (CRUD + contributions)
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** (v16.0.0 or later)
- **MongoDB** (Local instance running at `mongodb://localhost:27017` or a cloud connection URI from [MongoDB Atlas](https://www.mongodb.com/cloud/atlas))

### 2. Installation
Navigate into the `backend/` directory and install dependencies:

```bash
cd backend
npm install
```

### 3. Environment Configuration
Copy `.env.example` to `.env` (or customize the existing `.env` file):

```bash
cp .env.example .env
```

Key environment variables:
| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | Port for the Express HTTP server | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/finnest` |
| `JWT_SECRET` | Secret key used to sign and verify JWT tokens | `finnest_dev_jwt_secret_key_learning_demo_2026` |
| `JWT_EXPIRES_IN`| Token validity duration | `7d` |
| `FRONTEND_URL`  | Allowed frontend URL for CORS & reset links | `http://localhost:5000` |
| `GOOGLE_CLIENT_ID`| Google OAuth 2.0 Web Client ID | _None (required for Google Auth)_ |

#### 🔑 How to get a Google client ID

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (or select an existing project).
3. Navigate to **APIs & Services** → **Credentials**.
4. Configure the **OAuth consent screen** (User type: *External*, add app name and developer contact email).
5. Click **Create Credentials** → **OAuth client ID**.
6. Select **Application type**: **Web application**.
7. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5000` (local development)
   - `http://127.0.0.1:5000`
   - Your production frontend/deployed domain (e.g. `https://your-finnest-app.netlify.app` or `https://your-domain.vercel.app`)
8. Click **Create** and copy your **Client ID**.
9. Set `GOOGLE_CLIENT_ID` in `backend/.env` and `window.GOOGLE_CLIENT_ID` in `js/config.js`.

### 4. Run the Server

**Production / Normal Mode:**
```bash
npm start
```

**Development Mode (Auto-reload with nodemon):**
```bash
npm run dev
```

Server output upon startup:
```text
✅ [MongoDB] Successfully connected to database.
🚀 [Server] FinNest API server running on port 5000
📡 [Health] http://localhost:5000/api/health
```

---

## 📡 API Reference

All protected endpoints require the header:
```http
Authorization: Bearer <your_jwt_token>
```

### 1. Authentication (`/api/auth`)

#### `POST /api/auth/register`
Creates a new user, hashes password, and returns a JWT.
- **Access**: Public
- **Request Body**:
  ```json
  {
    "name": "Ashutosh Pandey",
    "email": "ashutosh@finnest.com",
    "password": "securePassword123"
  }
  ```
- **Response `(201 Created)`**:
  ```json
  {
    "success": true,
    "message": "User registered successfully.",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "670abc1234567890abcdef12",
      "name": "Ashutosh Pandey",
      "email": "ashutosh@finnest.com"
    }
  }
  ```

#### `POST /api/auth/login`
Validates credentials against bcrypt hash and returns a JWT.
- **Access**: Public
- **Request Body**:
  ```json
  {
    "email": "ashutosh@finnest.com",
    "password": "securePassword123"
  }
  ```
- **Response `(200 OK)`**:
  ```json
  {
    "success": true,
    "message": "Login successful.",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "670abc1234567890abcdef12",
      "name": "Ashutosh Pandey",
      "email": "ashutosh@finnest.com"
    }
  }
  ```

#### `GET /api/auth/me`
Retrieves currently authenticated user information from the token.
- **Access**: Private

---

### 2. Transactions (`/api/transactions`)

#### `GET /api/transactions`
Returns all transactions belonging to the authenticated user.
- **Access**: Private
- **Optional Query Parameters**:
  - `type`: `income` or `expense`
  - `category`: `food`, `shopping`, `bills`, `investment`, `salary`, `other`, etc.
  - `search`: Case-insensitive title search (e.g. `?search=amazon`)
  - `sort`: `date-desc` (default), `date-asc`, `amount-desc`, `amount-asc`
- **Response `(200 OK)`**:
  ```json
  {
    "success": true,
    "count": 2,
    "summary": {
      "totalIncome": 80000,
      "totalExpense": 3450,
      "balance": 76550
    },
    "data": [
      {
        "_id": "670abc...",
        "id": "670abc...",
        "title": "Salary Credit",
        "category": "salary",
        "type": "income",
        "amount": 80000,
        "date": "2026-07-01"
      }
    ]
  }
  ```

#### `POST /api/transactions`
Creates a new transaction for the authenticated user.
- **Access**: Private
- **Request Body**:
  ```json
  {
    "title": "Grocery Shopping",
    "category": "food",
    "type": "expense",
    "amount": 1450,
    "date": "2026-10-12"
  }
  ```
- **Response `(201 Created)`**: Returns created transaction.

#### `GET /api/transactions/:id`
Retrieves a single transaction by ID.
- **Access**: Private

#### `PUT /api/transactions/:id`
Updates an existing transaction.
- **Access**: Private
- **Request Body**: (any combination of `title`, `category`, `type`, `amount`, `date`)

#### `DELETE /api/transactions/:id`
Deletes a transaction.
- **Access**: Private
- **Response `(200 OK)`**:
  ```json
  {
    "success": true,
    "message": "Transaction deleted successfully.",
    "deletedId": "670abc..."
  }
  ```

---

### 3. Budgets (`/api/budgets`)

#### `GET /api/budgets`
Retrieves all category limits for the user. Automatically initializes default limits if none exist.
- **Access**: Private
- **Response `(200 OK)`**:
  ```json
  {
    "success": true,
    "count": 5,
    "limits": {
      "food": 15000,
      "shopping": 10000,
      "bills": 20000,
      "investment": 25000,
      "other": 8000
    },
    "data": [ ... ]
  }
  ```

#### `POST /api/budgets`
Creates or updates budget limit(s). Supports single category update or bulk update.
- **Access**: Private
- **Single Category Request Body**:
  ```json
  {
    "category": "food",
    "limit": 18000
  }
  ```
- **Bulk Request Body (matching frontend adjustBudgetForm)**:
  ```json
  {
    "limits": {
      "food": 16000,
      "shopping": 12000,
      "bills": 22000,
      "investment": 30000,
      "other": 9000
    }
  }
  ```

#### `PUT /api/budgets/:id`
Updates a specific budget record by ID.
- **Access**: Private

#### `DELETE /api/budgets/:id`
Deletes a budget limit record.
- **Access**: Private

---

### 4. Savings Goal (`/api/savings-goal`)

#### `GET /api/savings-goal`
Retrieves the user's active savings goal.
- **Access**: Private
- **Response `(200 OK)`**:
  ```json
  {
    "success": true,
    "data": {
      "_id": "670abc...",
      "title": "Emergency Fund",
      "target": 100000,
      "current": 72000,
      "percentage": 72
    }
  }
  ```

#### `POST /api/savings-goal`
Creates a new savings goal.
- **Access**: Private
- **Request Body**:
  ```json
  {
    "title": "New Car Fund",
    "target": 350000,
    "current": 50000
  }
  ```

#### `PUT /api/savings-goal`
Updates title, target, or current amount.
- **Access**: Private
- **Request Body**:
  ```json
  {
    "title": "Emergency Fund",
    "target": 120000,
    "current": 80000
  }
  ```

#### `POST /api/savings-goal/contribute`
Convenient helper to deposit an amount into the active goal (mirrors Quick Contribute modal).
- **Access**: Private
- **Request Body**:
  ```json
  {
    "amount": 5000
  }
  ```

#### `DELETE /api/savings-goal/:id`
Deletes a savings goal.
- **Access**: Private

---

## 💡 Frontend Integration Example

Connecting from vanilla JavaScript in `dashboard.js`:

```javascript
const API_BASE = "http://localhost:5000/api";
const token = localStorage.getItem("finNestToken"); // Received from login

// Fetch transactions from backend
async function fetchTransactions() {
    const res = await fetch(`${API_BASE}/transactions`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    });
    const result = await res.json();
    if (result.success) {
        console.log("Loaded transactions:", result.data);
    }
}
```

---

## 🎯 Interview Talking Points

1. **Why bcrypt over SHA-256 for passwords?**
   - SHA-256 is a fast cryptographic hash designed for integrity, making it vulnerable to GPU brute-force attacks. `bcrypt` uses an adaptive salt and configurable work factor (cost 10) to make dictionary and rainbow table attacks computationally infeasible.
2. **Why JWT for authentication?**
   - Stateless authorization allows the API server to remain horizontally scalable without storing session tokens in a central database or cache like Redis.
3. **Data Isolation Strategy**:
   - Every Mongoose query filters with `{ user: req.user.id }`. Even if a malicious user guesses another resource's ObjectId, the query will return `404 Not Found`, enforcing multitenant tenant isolation at the query level.
4. **Automated Testing & Isolated DB**:
   - Tests execute against an isolated in-memory test database via `mongodb-memory-server` and `supertest`, ensuring test runs never mutate or pollute production or development databases.

---

## 🧪 Automated Testing (Jest + Supertest)

The backend includes a comprehensive automated test suite in `/backend/tests`:
- `tests/setup.js`: Manages the isolated test database lifecycle.
- `tests/auth.test.js`: Covers user registration, bcrypt hashing, login with correct/wrong password, and 401 unauthorized access.
- `tests/transactions.test.js`: Covers 401 access control without tokens, and full CRUD operations (Create, Read, Update, Delete) with resource isolation.
- `tests/budgets.test.js`: Covers budget limits initialization, bulk updates, and individual category adjustments.
- `tests/savingsGoal.test.js`: Covers savings goals and quick deposit contributions.

### Run Tests with Coverage Report:
```bash
npm test
```

### Watch Mode (Re-run on change during development):
```bash
npm run test:watch
```
