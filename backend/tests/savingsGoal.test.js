const request = require("supertest");
const app = require("../server");

describe("Savings Goal API - CRUD and Contribution Tests", () => {
    let token;

    beforeEach(async () => {
        const res = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Savings User",
                email: "savingsuser@example.com",
                password: "password123"
            });
        token = res.body.token;
    });

    describe("GET /api/savings-goal", () => {
        it("should return the default savings goal if none exists", async () => {
            const res = await request(app)
                .get("/api/savings-goal")
                .set("Authorization", `Bearer ${token}`);

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.title).toBe("Emergency Fund");
            expect(res.body.data.target).toBe(100000);
            expect(res.body.data.current).toBe(72000);
        });
    });

    describe("PUT /api/savings-goal", () => {
        it("should update savings goal details", async () => {
            const res = await request(app)
                .put("/api/savings-goal")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "New Car Downpayment",
                    target: 200000,
                    current: 50000
                });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.title).toBe("New Car Downpayment");
            expect(res.body.data.target).toBe(200000);
            expect(res.body.data.current).toBe(50000);
        });

        it("should reject 400 for empty title or negative target", async () => {
            const res = await request(app)
                .put("/api/savings-goal")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "",
                    target: -5000
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });

    describe("POST /api/savings-goal/contribute", () => {
        it("should deposit amount into active savings goal", async () => {
            const res = await request(app)
                .post("/api/savings-goal/contribute")
                .set("Authorization", `Bearer ${token}`)
                .send({ amount: 5000 });

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.current).toBe(77000); // 72000 default + 5000
        });

        it("should reject 400 for negative or zero contribution amount", async () => {
            const res = await request(app)
                .post("/api/savings-goal/contribute")
                .set("Authorization", `Bearer ${token}`)
                .send({ amount: 0 });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });

    describe("POST /api/savings-goal & DELETE /api/savings-goal/:id", () => {
        it("should create a new goal and delete it by ID", async () => {
            // Create
            const postRes = await request(app)
                .post("/api/savings-goal")
                .set("Authorization", `Bearer ${token}`)
                .send({
                    title: "Vacation Trip",
                    target: 50000,
                    current: 10000
                });

            expect(postRes.status).toBe(201);
            expect(postRes.body.data.title).toBe("Vacation Trip");

            const goalId = postRes.body.data._id;

            // Delete
            const delRes = await request(app)
                .delete(`/api/savings-goal/${goalId}`)
                .set("Authorization", `Bearer ${token}`);

            expect(delRes.status).toBe(200);
            expect(delRes.body.deletedId).toBe(goalId);
        });
    });
});
