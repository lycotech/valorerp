# 🧪 Quick Start: Testing Financial Integration

## TL;DR - 3 Commands to Test Everything

```bash
# 1. Create Chart of Accounts (one time)
npx tsx scripts/seed-chart-of-accounts.ts

# 2. Run integration test
npx tsx scripts/test-financial-integration-simple.ts

# 3. View in database
npx prisma studio
```

---

## What Just Happened?

### ✅ Phase 1: Setup (DONE)
- Created 38 accounts in Chart of Accounts
- Created Fiscal Year 2025 with 12 periods
- Verified all required accounts exist

### ⏭️ Phase 2: Create Transactions (NEXT)
Use the API endpoints to create test data:

#### Create a Sales Invoice
```bash
curl -X POST http://localhost:3000/api/sales/invoices \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": 1,
    "invoiceDate": "2025-10-11",
    "dueDate": "2025-11-10",
    "status": "confirmed",
    "lineItems": [{
      "inventoryId": 1,
      "description": "Test Product",
      "quantity": 5,
      "unitPrice": 100.00
    }]
  }'
```

#### Post Invoice to General Ledger
```bash
curl -X POST http://localhost:3000/api/sales/invoices/1/post
```

#### Run Test Again
```bash
npx tsx scripts/test-financial-integration-simple.ts
```

**You'll see:**
```
✅ Journal Entry created! ID: 1

📊 Journal Entry: JE-00001
   1. 1200 - Accounts Receivable  DR: $500.00
   2. 4000 - Sales Revenue        CR: $500.00

   Balanced: ✅ YES
```

---

## Files You Need to Know

| File | Purpose |
|------|---------|
| `scripts/seed-chart-of-accounts.ts` | Creates CoA (run once) |
| `scripts/test-financial-integration-simple.ts` | Tests integration |
| `lib/financial-integration.ts` | Integration functions |
| `FINANCIAL_INTEGRATION_TESTING.md` | Complete guide |
| `FINANCIAL_INTEGRATION_TEST_SUMMARY.md` | What was done |

---

## Verification

### Check Journal Entries
```bash
npx prisma studio
# Navigate to: journal_entries table
```

### Check General Ledger
```bash
npx prisma studio
# Navigate to: general_ledger table
```

### Check Account Balances
```bash
npx prisma studio  
# Navigate to: accounts table
# Look at: currentBalance field
```

---

## What's Working ✅

- [x] All TypeScript errors fixed
- [x] Chart of Accounts created (38 accounts)
- [x] Fiscal Year 2025 created
- [x] 6 integration functions ready
- [x] Test scripts working
- [x] Documentation complete

## What's Next ⏭️

- [ ] Create test transactions via API
- [ ] Build Sales Module UI
- [ ] Build Procurement Module UI
- [ ] Add navigation menus

---

## Need Help?

**See:** `FINANCIAL_INTEGRATION_TESTING.md` for complete testing guide

**Issues?** Check:
1. Database is running
2. All migrations applied
3. User exists in database
4. Fiscal periods are open

---

**Status:** ✅ Ready to create transactions!
