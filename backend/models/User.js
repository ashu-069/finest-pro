const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

/**
 * User Schema
 * Represents a registered user in FinNest.
 * Includes password hashing using bcrypt before saving.
 */
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: [2, "Name must be at least 2 characters long"]
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
            match: [
                /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
                "Please provide a valid email address"
            ]
        },
        phone: {
            type: String,
            unique: true,
            sparse: true,
            trim: true
        },
        phoneVerified: {
            type: Boolean,
            default: false
        },
        emailVerified: {
            type: Boolean,
            get: function (v) {
                // Treat missing emailVerified on existing users as verified so nobody is locked out
                return v === undefined || v === null ? true : v;
            }
        },
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [8, "Password must be at least 8 characters long"]
        },
        resetPasswordTokenHash: {
            type: String
        },
        resetPasswordExpires: {
            type: Date
        },
        googleId: {
            type: String
        },
        alertPreferences: {
            emailBudgetAlerts: {
                type: Boolean,
                default: true
            },
            smsBillReminders: {
                type: Boolean,
                default: false
            }
        }
    },
    {
        timestamps: true,
        toJSON: { getters: true },
        toObject: { getters: true }
    }
);

// Treat missing emailVerified on existing loaded documents as verified
userSchema.post("init", function () {
    if (this.emailVerified === undefined || this.emailVerified === null) {
        this.emailVerified = true;
    }
});

// Pre-save hook: Hash password with bcrypt before saving if it was modified
userSchema.pre("save", async function (next) {
    if (!this.isModified("password")) {
        return next();
    }
    // If password is already a valid bcrypt hash, do not hash it again
    if (/^\$2[abxy]\$\d{2}\$[A-Za-z0-9./]{53}$/.test(this.password)) {
        return next();
    }
    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (err) {
        next(err);
    }
});

// Instance method to compare candidate password with stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Transform output to exclude password hash and reset tokens when converting to JSON
userSchema.methods.toJSON = function () {
    const obj = this.toObject({ getters: true });
    delete obj.password;
    delete obj.resetPasswordTokenHash;
    delete obj.resetPasswordExpires;
    return obj;
};

module.exports = mongoose.model("User", userSchema);
