const request = require("supertest");
const app = require("../server");
const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");

describe("Roadmap Features 1-6 APIs", () => {
    describe("1-Second Logging: SMS Parser & CSV Importer", () => {
        it("should parse debit UPI SMS without saving when autoSave is false", async () => {
            const { token } = await createTestUser();

            const res = await request(app)
                .post("/api/transactions/parse-sms")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    text: "INR 420.50 debited from A/c XX1234 via UPI to Zomato on 12-04-2026",
                    autoSave: false
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.parsed.amount).toBe(420.5);
            expect(res.body.parsed.type).toBe("expense");
            expect(res.body.parsed.category).toBe("food");
            expect(res.body.data).toBeUndefined();
        });

        it("should parse credit SMS and save transaction when autoSave is true", async () => {
            const { token, user } = await createTestUser();

            const res = await request(app)
                .post("/api/transactions/parse-sms")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    text: "Rs.50000 credited to your A/c towards monthly Salary",
                    autoSave: true
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.parsed.type).toBe("income");
            expect(res.body.data.amount).toBe(50000);

            const saved = await Transaction.find({ user: user._id });
            expect(saved.length).toBe(1);
        });

        it("should return 400 when SMS text contains no parseable amount", async () => {
            const { token } = await createTestUser();

            const res = await request(app)
                .post("/api/transactions/parse-sms")
                .set("Authorization", `Bearer ${token}`)
                .send({ text: "Hello welcome to FinNest", autoSave: false });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });

        it("should bulk import standard bank CSV rows", async () => {
            const { token, user } = await createTestUser();

            const csvText = [
                "Date,Narration,Debit,Credit",
                "2026-04-01,Monthly Salary Credit,,85000",
                "2026-04-02,Swiggy Food Order,650,",
                "2026-04-03,Uber Ride,320,"
            ].join("\n");

            const res = await request(app)
                .post("/api/transactions/import-csv")
                .set("Authorization", `Bearer ${token}`)
                .send({ csvText });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.count).toBe(3);

            const rows = await Transaction.find({ user: user._id });
            expect(rows.length).toBe(3);
        });
    });

    describe("Shared Bills / Splits CRUD & Settlement", () => {
        it("should create a split, toggle participant settlement, and enforce user isolation", async () => {
            const { token } = await createTestUser({ email: "user1@example.com", phone: "+919876543210" });
            const { token: otherToken } = await createTestUser({ email: "user2@example.com", phone: "+919876543211" });

            const createRes = await request(app)
                .post("/api/splits")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "Goa Trip Dinner",
                    totalAmount: 3000,
                    paidBy: "me",
                    category: "food",
                    participants: [
                        { name: "Rohan", shareAmount: 1000, settled: false },
                        { name: "Priya", shareAmount: 1000, settled: false }
                    ]
                });

            expect(createRes.status).toBe(201);
            const splitId = createRes.body.data._id;
            const rohanId = createRes.body.data.participants[0]._id;

            const listRes = await request(app)
                .get("/api/splits")
                .set("Authorization", `Bearer ${token}`);

            expect(listRes.status).toBe(200);
            expect(listRes.body.summary.owedToMe).toBe(2000);

            const settleRes = await request(app)
                .patch(`/api/splits/${splitId}/settle`)
                .set("Authorization", `Bearer ${token}`)
                .send({ participantId: rohanId, settled: true });

            expect(settleRes.status).toBe(200);

            const listAfter = await request(app)
                .get("/api/splits")
                .set("Authorization", `Bearer ${token}`);

            expect(listAfter.body.summary.owedToMe).toBe(1000);

            const isolationRes = await request(app)
                .delete(`/api/splits/${splitId}`)
                .set("Authorization", `Bearer ${otherToken}`);

            expect(isolationRes.status).toBe(404);

            const delRes = await request(app)
                .delete(`/api/splits/${splitId}`)
                .set("Authorization", `Bearer ${token}`);

            expect(delRes.status).toBe(200);
        });
    });

    describe("Debt & EMI Payoff Planner", () => {
        it("should compare Avalanche vs Snowball and record EMI payments", async () => {
            const { token, user } = await createTestUser();

            const debt1 = await request(app)
                .post("/api/debts")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    name: "Credit Card",
                    type: "credit_card",
                    principal: 30000,
                    remainingBalance: 30000,
                    interestRate: 36,
                    emiAmount: 4000,
                    dueDay: 10
                });

            const debt2 = await request(app)
                .post("/api/debts")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    name: "Education Loan",
                    type: "loan",
                    principal: 100000,
                    remainingBalance: 100000,
                    interestRate: 9,
                    emiAmount: 5000,
                    dueDay: 5
                });

            expect(debt1.status).toBe(201);
            expect(debt2.status).toBe(201);

            const listRes = await request(app)
                .get("/api/debts?extra=2000")
                .set("Authorization", `Bearer ${token}`);

            expect(listRes.status).toBe(200);
            expect(listRes.body.summary.totalRemaining).toBe(130000);
            expect(listRes.body.summary.avalanche.totalInterest).toBeLessThanOrEqual(
                listRes.body.summary.snowball.totalInterest
            );

            const payRes = await request(app)
                .patch(`/api/debts/${debt1.body.data._id}/pay`)
                .set("Authorization", `Bearer ${token}`)
                .send({ amount: 4000, logTransaction: true });

            expect(payRes.status).toBe(200);
            expect(payRes.body.data.remainingBalance).toBe(26000);
            expect(payRes.body.transaction).toBeTruthy();

            const txns = await Transaction.find({ user: user._id });
            expect(txns.length).toBe(1);
        });
    });

    describe("Safe-to-Spend, Health Score, AI Advisor & Proactive Alerts", () => {
        it("should compute insights, respond contextually in AI chat, and dispatch alerts", async () => {
            const { token, user } = await createTestUser();

            const todayStr = new Date().toISOString().slice(0, 10);
            const pastDateStr = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

            await Transaction.create([
                {
                    user: user._id,
                    title: "Monthly Salary",
                    amount: 80000,
                    type: "income",
                    category: "salary",
                    date: todayStr
                },
                {
                    user: user._id,
                    title: "Grocery & Dining",
                    amount: 9000,
                    type: "expense",
                    category: "food",
                    date: todayStr
                },
                {
                    user: user._id,
                    title: "Internet Fiber",
                    amount: 1200,
                    type: "expense",
                    category: "bills",
                    isRecurring: true,
                    recurringInterval: "monthly",
                    date: pastDateStr
                }
            ]);

            await Budget.create({
                user: user._id,
                category: "food",
                limit: 10000
            });

            const summaryRes = await request(app)
                .get("/api/insights/summary")
                .set("Authorization", `Bearer ${token}`);

            expect(summaryRes.status).toBe(200);
            expect(summaryRes.body.success).toBe(true);
            expect(summaryRes.body.data.monthlyIncome).toBe(80000);
            expect(summaryRes.body.data.healthScore.score).toBeGreaterThanOrEqual(0);
            expect(summaryRes.body.data.healthScore.score).toBeLessThanOrEqual(100);
            expect(typeof summaryRes.body.data.safeToSpendToday).toBe("number");

            const aiRes = await request(app)
                .post("/api/ai/chat")
                .set("Authorization", `Bearer ${token}`)
                .send({ message: "Can I afford 5000 today?", currency: "INR" });

            expect(aiRes.status).toBe(200);
            expect(aiRes.body.success).toBe(true);
            expect(aiRes.body.reply).toContain("Safe-to-Spend");

            const prefPut = await request(app)
                .put("/api/insights/alert-preferences")
                .set("Authorization", `Bearer ${token}`)
                .send({ emailBudgetAlerts: true, smsBillReminders: true });

            expect(prefPut.status).toBe(200);
            expect(prefPut.body.preferences.smsBillReminders).toBe(true);

            const alertRes = await request(app)
                .post("/api/insights/send-alerts")
                .set("Authorization", `Bearer ${token}`);

            expect(alertRes.status).toBe(200);
            expect(alertRes.body.success).toBe(true);
            expect(alertRes.body.alerts.length).toBeGreaterThanOrEqual(1);
        });
    });
});
