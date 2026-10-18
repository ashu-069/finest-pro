const request = require("supertest");
const app = require("../server");
const Transaction = require("../models/Transaction");

describe("Transactions API - Protected CRUD and Authorization Tests", () => {
    let userToken;
    let otherUserToken;

    beforeEach(async () => {
        // Register primary user
        const userRes = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Primary User",
                email: "primary@example.com",
                password: "password123"
            });
        userToken = userRes.body.token;

        // Register secondary user for data isolation tests
        const otherRes = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Secondary User",
                email: "secondary@example.com",
                password: "password123"
            });
        otherUserToken = otherRes.body.token;
    });

    // ========================================================
    // 1. Access Without Token (401 Unauthorized) Tests
    // ========================================================
    describe("Access Without Token (401)", () => {

        it("should return 401 when fetching transactions without a token", async () => {
            const res = await request(app).get("/api/transactions");

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Access denied");
        });

        it("should return 401 when creating a transaction without a token", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .send({
                    title: "Groceries",
                    category: "food",
                    type: "expense",
                    amount: 500
                });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Access denied");
        });

        it("should return 401 when updating a transaction without a token", async () => {
            const res = await request(app)
                .put("/api/transactions/664a12345678901234567890")
                .send({ title: "Updated Title" });

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Access denied");
        });

        it("should return 401 when deleting a transaction without a token", async () => {
            const res = await request(app)
                .delete("/api/transactions/664a12345678901234567890");

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Access denied");
        });

        it("should return 401 when providing an invalid or forged token", async () => {
            const res = await request(app)
                .get("/api/transactions")
                .set("Authorization", "Bearer invalid_forged_jwt_token_xyz");

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("Invalid authentication token");
        });
    });

    // ========================================================
    // 2. Create Transaction Tests (POST)
    // ========================================================
    describe("POST /api/transactions - Create", () => {

        it("should successfully create an expense transaction with valid token", async () => {
            const newTxn = {
                title: "Supermarket Groceries",
                category: "food",
                type: "expense",
                amount: 2450,
                date: "2026-07-15"
            };

            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send(newTxn);

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toBeDefined();
            expect(res.body.data.title).toBe("Supermarket Groceries");
            expect(res.body.data.amount).toBe(2450);
            expect(res.body.data.type).toBe("expense");
            expect(res.body.data.category).toBe("food");

            // Verify record exists in DB
            const dbRecord = await Transaction.findById(res.body.data._id);
            expect(dbRecord).not.toBeNull();
            expect(dbRecord.title).toBe("Supermarket Groceries");
        });

        it("should successfully create an income transaction", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Freelance Project",
                    category: "salary",
                    type: "income",
                    amount: 35000,
                    date: "2026-07-20"
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.type).toBe("income");
            expect(res.body.data.amount).toBe(35000);
        });

        it("should fail with 400 if required fields are missing", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Missing category and amount",
                    type: "expense"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("required");
        });

        it("should fail with 400 if amount is zero or negative", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Invalid Amount",
                    category: "food",
                    type: "expense",
                    amount: -100
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("positive number");
        });

        it("should fail with 400 if type is not 'income' or 'expense'", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Invalid Type",
                    category: "bills",
                    type: "transfer", // invalid
                    amount: 1000
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("either 'income' or 'expense'");
        });
    });

    // ========================================================
    // 3. Read Transaction Tests (GET)
    // ========================================================
    describe("GET /api/transactions - Read", () => {

        let createdTxnId;

        beforeEach(async () => {
            // Seed transactions for primary user
            const txn1 = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Monthly Salary",
                    category: "salary",
                    type: "income",
                    amount: 75000,
                    date: "2026-07-01"
                });
            createdTxnId = txn1.body.data._id;

            await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Electricity Bill",
                    category: "bills",
                    type: "expense",
                    amount: 2500,
                    date: "2026-07-05"
                });

            // Seed a transaction for secondary user
            await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${otherUserToken}`)
                .send({
                    title: "Other User Gym Membership",
                    category: "other",
                    type: "expense",
                    amount: 1500,
                    date: "2026-07-10"
                });
        });

        it("should return only transactions belonging to the authenticated user", async () => {
            const res = await request(app)
                .get("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.count).toBe(2);
            expect(res.body.summary).toBeDefined();
            expect(res.body.summary.totalIncome).toBe(75000);
            expect(res.body.summary.totalExpense).toBe(2500);
            expect(res.body.summary.balance).toBe(72500);

            // Verify none of other user's records are leaked
            const titles = res.body.data.map(t => t.title);
            expect(titles).toContain("Monthly Salary");
            expect(titles).toContain("Electricity Bill");
            expect(titles).not.toContain("Other User Gym Membership");
        });

        it("should fetch a single transaction by ID", async () => {
            const res = await request(app)
                .get(`/api/transactions/${createdTxnId}`)
                .set("Authorization", `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data._id).toBe(createdTxnId);
            expect(res.body.data.title).toBe("Monthly Salary");
        });

        it("should return 404 when user attempts to access another user's transaction", async () => {
            // Secondary user tries to fetch primary user's transaction ID
            const res = await request(app)
                .get(`/api/transactions/${createdTxnId}`)
                .set("Authorization", `Bearer ${otherUserToken}`);

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
            expect(res.body.error).toContain("not found or you do not have permission");
        });
    });

    // ========================================================
    // 4. Update Transaction Tests (PUT)
    // ========================================================
    describe("PUT /api/transactions/:id - Update", () => {

        let txnId;

        beforeEach(async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Movie Tickets",
                    category: "other",
                    type: "expense",
                    amount: 600,
                    date: "2026-07-12"
                });
            txnId = res.body.data._id;
        });

        it("should successfully update a transaction title and amount", async () => {
            const res = await request(app)
                .put(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "IMAX Movie Night",
                    amount: 950
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.title).toBe("IMAX Movie Night");
            expect(res.body.data.amount).toBe(950);
            expect(res.body.data.category).toBe("other"); // preserved
        });

        it("should return 404 if updating a non-existent transaction ID", async () => {
            const res = await request(app)
                .put("/api/transactions/664a12345678901234567890")
                .set("Authorization", `Bearer ${userToken}`)
                .send({ title: "Non-existent" });

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });

        it("should return 404 if attempting to update another user's transaction", async () => {
            const res = await request(app)
                .put(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${otherUserToken}`)
                .send({ title: "Hacked Title" });

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);

            // Verify record remains unaltered in DB
            const original = await Transaction.findById(txnId);
            expect(original.title).toBe("Movie Tickets");
        });
    });

    // ========================================================
    // 5. Delete Transaction Tests (DELETE)
    // ========================================================
    describe("DELETE /api/transactions/:id - Delete", () => {

        let txnId;

        beforeEach(async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Online Subscription",
                    category: "bills",
                    type: "expense",
                    amount: 499,
                    date: "2026-07-02"
                });
            txnId = res.body.data._id;
        });

        it("should successfully delete a transaction", async () => {
            const res = await request(app)
                .delete(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.deletedId).toBe(txnId);

            // Verify it is gone from the database
            const found = await Transaction.findById(txnId);
            expect(found).toBeNull();

            // Verify GET /:id returns 404
            const getRes = await request(app)
                .get(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${userToken}`);
            expect(getRes.status).toBe(404);
        });

        it("should return 404 when attempting to delete another user's transaction", async () => {
            const res = await request(app)
                .delete(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${otherUserToken}`);

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);

            // Record should still exist in database
            const stillExists = await Transaction.findById(txnId);
            expect(stillExists).not.toBeNull();
        });

        it("should return 404 when deleting a non-existent transaction ID", async () => {
            const res = await request(app)
                .delete("/api/transactions/664a12345678901234567890")
                .set("Authorization", `Bearer ${userToken}`);

            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });
    });

    // ========================================================
    // 6. Recurring Transactions Integration Tests
    // ========================================================
    describe("Recurring Transactions Support", () => {

        it("should create a recurring transaction with recurringInterval", async () => {
            const res = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Netflix Subscription",
                    category: "bills",
                    type: "expense",
                    amount: 649,
                    isRecurring: true,
                    recurringInterval: "monthly"
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.isRecurring).toBe(true);
            expect(res.body.data.recurringInterval).toBe("monthly");
        });

        it("should update a transaction to be recurring", async () => {
            const createRes = await request(app)
                .post("/api/transactions")
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    title: "Gym Membership",
                    category: "other",
                    type: "expense",
                    amount: 2000
                });

            const txnId = createRes.body.data._id;

            const updateRes = await request(app)
                .put(`/api/transactions/${txnId}`)
                .set("Authorization", `Bearer ${userToken}`)
                .send({
                    isRecurring: true,
                    recurringInterval: "monthly"
                });

            expect(updateRes.status).toBe(200);
            expect(updateRes.body.success).toBe(true);
            expect(updateRes.body.data.isRecurring).toBe(true);
            expect(updateRes.body.data.recurringInterval).toBe("monthly");
        });
    });
});

