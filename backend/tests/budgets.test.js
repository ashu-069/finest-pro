const request = require("supertest");
const app = require("../server");
const Budget = require("../models/Budget");

describe("Budgets API - CRUD and Limits Tests", () => {
    let token;

    beforeEach(async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Budget User",
                email: "budgetuser@example.com",
                password: "password123"
            });
        token = res.body.token;
    });

    describe("GET /api/budgets", () => {
        it("should return default budget limits for a new user", async () => {
            const res = await request(app)
                .get("/api/budgets")
                .set("Authorization", `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.limits).toBeDefined();
            expect(res.body.limits.food).toBe(15000);
            expect(res.body.limits.shopping).toBe(10000);
            expect(res.body.data.length).toBe(5);
        });
    });

    describe("POST /api/budgets", () => {
        it("should bulk update budget limits", async () => {
            const newLimits = {
                food: 18000,
                shopping: 12000,
                bills: 22000,
                investment: 30000,
                other: 9000
            };

            const res = await request(app)
                .post("/api/budgets")
                .set("Authorization", `Bearer ${token}`)
                .send({ limits: newLimits });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.limits.food).toBe(18000);
            expect(res.body.limits.shopping).toBe(12000);
        });

        it("should create or update a single budget category", async () => {
            const res = await request(app)
                .post("/api/budgets")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    category: "food",
                    limit: 25000
                });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.limit).toBe(25000);
        });

        it("should reject 400 for negative limit", async () => {
            const res = await request(app)
                .post("/api/budgets")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    category: "food",
                    limit: -500
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });

    describe("PUT & DELETE /api/budgets/:id", () => {
        it("should update and delete a budget record", async () => {
            // First get the seeded budgets
            const getRes = await request(app)
                .get("/api/budgets")
                .set("Authorization", `Bearer ${token}`);

            const budgetId = getRes.body.data[0]._id;

            // Update
            const putRes = await request(app)
                .put(`/api/budgets/${budgetId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ limit: 30000 });

            expect(putRes.status).toBe(200);
            expect(putRes.body.data.limit).toBe(30000);

            // Delete
            const delRes = await request(app)
                .delete(`/api/budgets/${budgetId}`)
                .set("Authorization", `Bearer ${token}`);

            expect(delRes.status).toBe(200);
            expect(delRes.body.deletedId).toBe(budgetId);
        });
    });
});
