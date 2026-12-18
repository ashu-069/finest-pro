const mongoose = require("mongoose");
const User = require("../models/User");

describe("User Model OTP & Verification Enhancements (backend/models/User.js)", () => {
    it("should default phoneVerified to false", async () => {
        const user = new User({
            name: "Test User",
            email: "test.phoneverified@example.com",
            password: "Password123!"
        });
        await user.save();

        expect(user.phoneVerified).toBe(false);
    });

    it("should treat missing emailVerified on existing documents as verified (true)", async () => {
        // Direct collection insert without emailVerified simulating existing pre-OTP users
        const userId = new mongoose.Types.ObjectId();
        await mongoose.connection.collection("users").insertOne({
            _id: userId,
            name: "Existing Legacy User",
            email: "legacy@example.com",
            password: "HashedPassword123",
            createdAt: new Date(),
            updatedAt: new Date()
        });

        const foundUser = await User.findById(userId);
        expect(foundUser).not.toBeNull();
        expect(foundUser.emailVerified).toBe(true);

        const json = foundUser.toJSON();
        expect(json.emailVerified).toBe(true);
    });

    it("should preserve explicitly set emailVerified = false", async () => {
        const user = new User({
            name: "Unverified User",
            email: "unverified@example.com",
            password: "Password123!",
            emailVerified: false
        });
        await user.save();

        const foundUser = await User.findById(user._id);
        expect(foundUser.emailVerified).toBe(false);
    });

    it("should preserve explicitly set emailVerified = true", async () => {
        const user = new User({
            name: "Verified User",
            email: "verified@example.com",
            password: "Password123!",
            emailVerified: true
        });
        await user.save();

        const foundUser = await User.findById(user._id);
        expect(foundUser.emailVerified).toBe(true);
    });

    it("should allow multiple users with null/undefined phone (sparse index)", async () => {
        const user1 = new User({
            name: "User One",
            email: "one@example.com",
            password: "Password123!"
        });
        const user2 = new User({
            name: "User Two",
            email: "two@example.com",
            password: "Password123!"
        });

        await user1.save();
        await user2.save();

        expect(user1.phone).toBeUndefined();
        expect(user2.phone).toBeUndefined();
    });

    it("should enforce phone uniqueness when phone is specified", async () => {
        await User.init(); // Ensure indexes are created

        const user1 = new User({
            name: "Phone User 1",
            email: "phone1@example.com",
            password: "Password123!",
            phone: "+919876543210"
        });
        await user1.save();

        const user2 = new User({
            name: "Phone User 2",
            email: "phone2@example.com",
            password: "Password123!",
            phone: "+919876543210"
        });

        let duplicateErr;
        try {
            await user2.save();
        } catch (err) {
            duplicateErr = err;
        }

        expect(duplicateErr).toBeDefined();
        expect(duplicateErr.code).toBe(11000);
    });
});
