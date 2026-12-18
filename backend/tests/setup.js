const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

let mongoServer;

// Increase timeout for in-memory MongoDB binary initialization
jest.setTimeout(60000);

beforeAll(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "finnest_test_super_secret_jwt_key_2026";
    process.env.JWT_EXPIRES_IN = "1h";

    try {
        mongoServer = await MongoMemoryServer.create();
        const uri = mongoServer.getUri();
        await mongoose.connect(uri);
    } catch (err) {
        console.warn("MongoMemoryServer startup failed, connecting to fallback test database URI:", err.message);
        const fallbackUri = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/finnest_test";
        await mongoose.connect(fallbackUri);
    }
});

afterEach(async () => {
    // Clear all collections between test cases for absolute test isolation
    if (mongoose.connection.readyState === 1) {
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            await collections[key].deleteMany({});
        }
    }
});

afterAll(async () => {
    // Disconnect mongoose and stop the in-memory MongoDB instance
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
    if (mongoServer) {
        await mongoServer.stop();
    }
});

const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config/env");

global.createTestUser = async ({
    name = "Test User",
    email = "testuser@example.com",
    password = "Password123!",
    phone = "+919876543210",
    emailVerified = true,
    phoneVerified = true
} = {}) => {
    const user = new User({
        name,
        email: email.toLowerCase(),
        password,
        phone,
        emailVerified,
        phoneVerified
    });
    await user.save();

    const token = jwt.sign(
        { id: user._id.toString(), name: user.name, email: user.email },
        config.JWT_SECRET,
        { expiresIn: config.JWT_EXPIRES_IN }
    );

    return { user, token };
};
