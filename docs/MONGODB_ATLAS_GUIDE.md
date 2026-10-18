# ☁️ MongoDB Atlas Cloud Setup & Persistence Guide

By default, FinNest runs using an **embedded in-memory MongoDB database** when running locally without a local MongoDB service. While convenient for rapid testing, data in in-memory mode is cleared whenever the backend server restarts.

To persist your financial transactions, custom categories, budgets, and savings goals permanently, connect a free **MongoDB Atlas** cloud cluster.

---

## 🚀 5-Minute Quick Setup

### Step 1: Create a Free Cluster
1. Visit [mongodb.com/cloud/atlas/register](https://www.mongodb.com/cloud/atlas/register) and create a free account.
2. Select the **M0 Shared (Free forever)** cluster tier.
3. Choose your nearest cloud region (e.g. AWS / Mumbai, Frankfurt, Virginia).
4. Click **Create Deployment**.

---

### Step 2: Configure Database User & Network Access
1. **Database Access**:
   - Create a database user with username (e.g. `finnest_user`) and a secure password.
   - Note down this password for the next step.
2. **Network Access**:
   - Go to **Network Access** in the left sidebar.
   - Click **Add IP Address** -> Select **"Allow Access from Anywhere" (`0.0.0.0/0`)** so your local machine and cloud servers (Render) can connect seamlessly.

---

### Step 3: Copy Your Connection String
1. Go to **Database Overview** -> Click **Connect**.
2. Select **Drivers** (Node.js).
3. Copy the standard connection string URI format:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/finnest?retryWrites=true&w=majority
   ```

---

### Step 4: Configure `backend/.env`
Open `backend/.env` in this project and replace `MONGO_URI`:

```ini
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://finnest_user:YOUR_ACTUAL_PASSWORD@cluster0.xxxxx.mongodb.net/finnest?retryWrites=true&w=majority
JWT_SECRET=finnest_dev_jwt_secret_key_learning_demo_2026
JWT_EXPIRES_IN=7d
```

---

### Step 5: Verify Live Connection
Restart the backend server. The server terminal output will display:
```text
📡 [MongoDB] Connecting to database (mongodb+srv://...)...
✅ [MongoDB] Successfully connected to database.
🚀 [Server] FinNest API server running on port 5000
```
In the FinNest Dashboard header, the green indicator pill will display **"MongoDB Live"**. All changes will now be stored safely in your cloud database!
