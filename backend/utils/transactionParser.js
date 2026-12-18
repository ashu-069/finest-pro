/**
 * Parses UPI / Bank SMS alerts and Bank Statement CSV text into FinNest transactions.
 */

const KEYWORD_RULES = [
    { cat: "food", type: "expense", keywords: ["swiggy", "zomato", "mcdonald", "kfc", "starbucks", "domino", "pizza", "burger", "restaurant", "cafe", "coffee", "blinkit", "zepto", "instamart", "grocery", "groceries", "bigbasket", "dmart", "food", "dining"] },
    { cat: "shopping", type: "expense", keywords: ["amazon", "flipkart", "myntra", "ajio", "nykaa", "zara", "nike", "apple", "croma", "mall", "shopping", "store", "retail"] },
    { cat: "bills", type: "expense", keywords: ["netflix", "spotify", "hotstar", "prime", "rent", "electricity", "water", "wifi", "internet", "broadband", "bill", "recharge", "airtel", "jio", "vi ", "gas", "power", "utility", "insurance", "emi"] },
    { cat: "transport", type: "expense", keywords: ["uber", "ola", "rapido", "metro", "irctc", "flight", "indigo", "petrol", "fuel", "diesel", "fastag", "toll", "cab", "bus"] },
    { cat: "entertainment", type: "expense", keywords: ["bookmyshow", "pvr", "inox", "cinema", "movie", "steam", "playstation", "gaming"] },
    { cat: "investment", type: "income", keywords: ["dividend", "interest credited", "int.pd", "stock return", "redemption"] },
    { cat: "investment", type: "expense", keywords: ["zerodha", "groww", "upstox", "mutual fund", "sip", "kuvera", "coin", "etf", "invest"] },
    { cat: "salary", type: "income", keywords: ["salary", "payroll", "stipend", "bonus", "freelance", "neft cr", "imps cr", "wages"] }
];

const SUPPORTED_CATEGORIES = new Set([
    "salary", "investment", "food", "shopping", "bills", "transport", "entertainment", "other"
]);

function detectCategoryAndType(text = "", explicitType = null) {
    const lower = String(text).toLowerCase();
    for (const rule of KEYWORD_RULES) {
        if (rule.keywords.some((kw) => lower.includes(kw))) {
            return {
                category: rule.cat,
                type: explicitType || rule.type
            };
        }
    }
    return {
        category: explicitType === "income" ? "salary" : "other",
        type: explicitType || "expense"
    };
}

/**
 * Parses a single UPI / Bank SMS alert string.
 * Examples:
 * - "Debited Rs.420.50 from A/c XX1234 at Zomato via UPI on 18-12-26"
 * - "Credited INR 80,000.00 to A/c XX9900 Salary NEFT"
 * - "Paid ₹1,499 to Amazon Pay via GPay"
 */
function parseSmsOrUpiText(rawText) {
    const text = String(rawText || "").trim();
    if (!text) {
        throw new Error("Please paste an SMS or UPI alert message to parse.");
    }

    // 1. Extract amount (supports Rs., INR, ₹, $, €, £ with commas and decimals)
    const amountMatch =
        text.match(/(?:rs\.?|inr|₹|\$|€|£)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i) ||
        text.match(/([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees)/i) ||
        text.match(/\b(?:debited|credited|paid|spent|received|sent)\s+(?:by\s+|of\s+)?([0-9][0-9,]*(?:\.\d{1,2})?)/i);

    if (!amountMatch) {
        throw new Error("Could not detect a valid transaction amount in the pasted text.");
    }

    const amount = Math.round(parseFloat(amountMatch[1].replace(/,/g, "")) * 100) / 100;
    if (!isFinite(amount) || amount <= 0) {
        throw new Error("Detected amount must be greater than zero.");
    }

    // 2. Detect type (income vs expense)
    const lower = text.toLowerCase();
    const isIncome = /\b(credited|received|deposited|salary|refund|cashback|dividend)\b/i.test(lower) &&
        !/\b(debited|spent|paid|withdrawn|deducted)\b/i.test(lower);
    const detectedType = isIncome ? "income" : "expense";

    // 3. Extract merchant / title
    let merchant = "";
    const merchantMatch =
        text.match(/\b(?:at|to|towards|merchant|vpa|from)\s+([A-Za-z0-9][A-Za-z0-9 &._'-]{1,40}?)(?=\s+(?:via|on|using|ref|utr|upi|avl|bal|a\/c|acct|$|\.|,))/i) ||
        text.match(/\b(?:at|to|towards)\s+([A-Za-z0-9][A-Za-z0-9 &._'-]{1,35})/i);

    if (merchantMatch && merchantMatch[1]) {
        merchant = merchantMatch[1].trim();
        // Clean noisy trailing bank/account tokens
        merchant = merchant.replace(/\b(a\/c|acct|xx+\d+|upi)\b.*$/i, "").trim();
    }

    if (!merchant || /^a\/c|xx+\d+/i.test(merchant)) {
        // Fallback: look for known keywords inside the SMS
        for (const rule of KEYWORD_RULES) {
            const hit = rule.keywords.find((kw) => lower.includes(kw));
            if (hit) {
                merchant = hit.trim().replace(/\b\w/g, (c) => c.toUpperCase());
                break;
            }
        }
    }

    if (!merchant) {
        merchant = detectedType === "income" ? "Bank Credit" : "UPI Payment";
    }
    merchant = merchant.slice(0, 100);

    // 4. Optional date extraction (YYYY-MM-DD or DD-MM-YYYY / DD/MM/YY)
    let parsedDate = new Date().toISOString().split("T")[0];
    const isoDate = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    const dmyDate = text.match(/\b(\d{2})[-/](\d{2})[-/](20\d{2}|\d{2})\b/);
    if (isoDate) {
        parsedDate = `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;
    } else if (dmyDate) {
        const year = dmyDate[3].length === 2 ? `20${dmyDate[3]}` : dmyDate[3];
        const m = Number(dmyDate[2]);
        const d = Number(dmyDate[1]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
            parsedDate = `${year}-${dmyDate[2]}-${dmyDate[1]}`;
        }
    }

    const { category, type } = detectCategoryAndType(`${merchant} ${text}`, detectedType);

    return {
        title: merchant,
        amount,
        type,
        category,
        date: parsedDate
    };
}

function splitCsvLine(line) {
    const cells = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === "," && !inQuotes) {
            cells.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}

function normalizeDate(raw) {
    const s = String(raw || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})$/);
    if (dmy) {
        const dd = dmy[1].padStart(2, "0");
        const mm = dmy[2].padStart(2, "0");
        const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
        return `${yyyy}-${mm}-${dd}`;
    }
    return new Date().toISOString().split("T")[0];
}

/**
 * Parses CSV bank statements or FinNest CSV exports into validated transaction objects.
 */
function parseBankCsv(csvText, maxRows = 100) {
    const lines = String(csvText || "")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

    if (lines.length < 2) {
        throw new Error("CSV must include a header row and at least one transaction row.");
    }

    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const findCol = (...candidates) => headers.findIndex((h) => candidates.some((c) => h.includes(c)));

    const dateIdx = findCol("date");
    const titleIdx = findCol("title", "description", "narration", "particular", "merchant", "memo");
    const catIdx = findCol("category");
    const typeIdx = findCol("type");
    const amountIdx = findCol("amount", "value");
    const debitIdx = findCol("debit", "withdrawal", "dr");
    const creditIdx = findCol("credit", "deposit", "cr");

    if (titleIdx === -1 && amountIdx === -1 && debitIdx === -1 && creditIdx === -1) {
        throw new Error("Unrecognized CSV columns. Include Date, Title/Description, and Amount (or Debit/Credit).");
    }

    const parsed = [];
    for (let i = 1; i < lines.length && parsed.length < maxRows; i++) {
        const cols = splitCsvLine(lines[i]);
        if (cols.every((c) => !c)) continue;

        const rawTitle = (titleIdx !== -1 ? cols[titleIdx] : cols[1] || "").trim().slice(0, 100);
        if (!rawTitle) continue;

        let amount = 0;
        let explicitType = null;

        if (debitIdx !== -1 || creditIdx !== -1) {
            const debitVal = debitIdx !== -1 ? parseFloat((cols[debitIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;
            const creditVal = creditIdx !== -1 ? parseFloat((cols[creditIdx] || "").replace(/[^0-9.-]/g, "")) : NaN;
            if (!isNaN(creditVal) && creditVal > 0) {
                amount = creditVal;
                explicitType = "income";
            } else if (!isNaN(debitVal) && debitVal > 0) {
                amount = debitVal;
                explicitType = "expense";
            }
        }

        if (amount <= 0 && amountIdx !== -1) {
            const rawAmt = parseFloat((cols[amountIdx] || "").replace(/[^0-9.-]/g, ""));
            if (!isNaN(rawAmt) && rawAmt !== 0) {
                if (rawAmt < 0) explicitType = "expense";
                amount = Math.abs(rawAmt);
            }
        }

        amount = Math.round(amount * 100) / 100;
        if (!isFinite(amount) || amount <= 0) continue;

        if (typeIdx !== -1 && cols[typeIdx]) {
            const tVal = cols[typeIdx].toLowerCase().trim();
            if (tVal === "income" || tVal === "credit" || tVal === "cr") explicitType = "income";
            else if (tVal === "expense" || tVal === "debit" || tVal === "dr") explicitType = "expense";
        }

        const detected = detectCategoryAndType(rawTitle, explicitType);
        let category = detected.category;
        if (catIdx !== -1 && cols[catIdx]) {
            const rawCat = cols[catIdx].toLowerCase().trim();
            if (SUPPORTED_CATEGORIES.has(rawCat)) category = rawCat;
        }

        parsed.push({
            title: rawTitle,
            category,
            type: detected.type,
            amount,
            date: dateIdx !== -1 ? normalizeDate(cols[dateIdx]) : new Date().toISOString().split("T")[0]
        });
    }

    if (parsed.length === 0) {
        throw new Error("No valid transaction rows found in the CSV file.");
    }

    return parsed;
}

module.exports = {
    detectCategoryAndType,
    parseSmsOrUpiText,
    parseBankCsv
};
