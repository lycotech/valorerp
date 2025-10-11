# Financial Integration Testing Guide

## Overview
This guide explains how to test the Financial Integration system that automatically generates journal entries from Sales and Procurement transactions.

## Prerequisites

✅ **Completed Setup:**
1. Chart of Accounts (38 accounts) - DONE ✓
2. Fiscal Year 2025 with 12 periods - DONE ✓
3. Required accounts verified - DONE ✓
4. Database user exists - DONE ✓
5. Customers and Suppliers exist - DONE ✓

## Test Scripts

### 1. Chart of Accounts Seed Script
**File:** `scripts/seed-chart-of-accounts.ts`

**Purpose:** Creates the complete Chart of Accounts with all required accounts for financial integration.

**Run:**
```bash
npx tsx scripts/seed-chart-of-accounts.ts
```

**Creates:**
- 38 accounts across all types (Assets, Liabilities, Equity, Revenue, COGS, Expenses)
- Fiscal Year 2025
- 12 fiscal periods (Jan-Dec 2025)

---

### 2. Simple Financial Integration Test
**File:** `scripts/test-financial-integration-simple.ts`

**Purpose:** Tests the integration with existing data in your database.

**Run:**
```bash
npx tsx scripts/test-financial-integration-simple.ts
```

**Tests:**
1. ✅ Verifies financial configuration
2. ✅ Checks for required master data
3. Tests Sales Invoice → Journal Entry creation
4. Tests Customer Payment → Journal Entry creation
5. Tests Purchase Invoice → Journal Entry creation
6. Tests Supplier Payment → Journal Entry creation
7. Shows summary of all journal entries and GL postings

---

## Testing Workflow

### Phase 1: Setup (COMPLETED ✅)
```bash
# Run the seed script
npx tsx scripts/seed-chart-of-accounts.ts
```

**Result:**
- ✅ 38 accounts created
- ✅ Fiscal Year 2025 created
- ✅ 12 periods created (Jan-Oct open, Nov-Dec closed)

---

### Phase 2: Create Test Transactions (NEXT STEP)

#### Option A: Using API Endpoints

##### 1. Create Sales Invoice
```bash
POST http://localhost:3000/api/sales/invoices
Content-Type: application/json

{
  "customerId": 1,
  "invoiceDate": "2025-10-11",
  "dueDate": "2025-11-10",
  "status": "confirmed",
  "lineItems": [
    {
      "inventoryId": 1,
      "description": "Test Product",
      "quantity": 5,
      "unitPrice": 100.00,
      "taxAmount": 50.00
    }
  ],
  "notes": "Test sales invoice"
}
```

##### 2. Post Sales Invoice to GL
```bash
POST http://localhost:3000/api/sales/invoices/{invoiceId}/post
```

**Expected Journal Entry:**
```
DR  Accounts Receivable (1200)    $550.00
    CR  Sales Revenue (4000)                $500.00
    CR  Tax Payable                          $50.00
```

##### 3. Record Customer Payment
```bash
POST http://localhost:3000/api/sales/payments
Content-Type: application/json

{
  "customerId": 1,
  "invoiceId": 1,
  "amount": 300.00,
  "paymentDate": "2025-10-15",
  "paymentMethod": "bank_transfer",
  "notes": "Partial payment"
}
```

**Expected Journal Entry:**
```
DR  Cash (1000)                   $300.00
    CR  Accounts Receivable (1200)          $300.00
```

##### 4. Create Purchase Invoice
```bash
POST http://localhost:3000/api/procurement/purchase-invoices
Content-Type: application/json

{
  "supplierId": 1,
  "invoiceDate": "2025-10-12",
  "dueDate": "2025-11-26",
  "status": "confirmed",
  "lineItems": [
    {
      "inventoryId": 1,
      "description": "Test Product Purchase",
      "quantity": 10,
      "unitPrice": 60.00,
      "taxAmount": 60.00
    }
  ]
}
```

##### 5. Post Purchase Invoice to GL
```bash
POST http://localhost:3000/api/procurement/purchase-invoices/{invoiceId}/post
```

**Expected Journal Entry:**
```
DR  Inventory (1300)              $600.00
DR  Input Tax                      $60.00
    CR  Accounts Payable (2000)             $660.00
```

##### 6. Record Supplier Payment
```bash
POST http://localhost:3000/api/procurement/payments
Content-Type: application/json

{
  "supplierId": 1,
  "invoiceId": 1,
  "amount": 660.00,
  "paymentDate": "2025-10-20",
  "paymentMethod": "bank_transfer",
  "notes": "Full payment"
}
```

**Expected Journal Entry:**
```
DR  Accounts Payable (2000)       $660.00
    CR  Cash (1000)                          $660.00
```

#### Option B: Using Database Scripts (Alternative)
You can also create test data directly in the database or through a UI you'll build later.

---

### Phase 3: Run Integration Test
```bash
npx tsx scripts/test-financial-integration-simple.ts
```

**Expected Output:**
```
🧪 FINANCIAL INTEGRATION TEST
============================================================

1️⃣ Verifying financial configuration...
   ✅ All required accounts found!

2️⃣ Checking for test data...
   ✅ Found user: admin
   ✅ Found open period: October 2025
   ✅ Found customer: ABC Corporation
   ✅ Found supplier: Premier Wholesalers Inc

3️⃣ Testing Sales Invoice Integration...
   ✅ Found invoice: INV-001 ($550.00)
   📤 Posting to General Ledger...
   ✅ Journal Entry created! ID: 1

   📊 Journal Entry: JE-00001
      Date: 2025-10-11
      Reference: INV-001
      Description: Sales Invoice INV-001 to ABC Corporation

      Lines:
      1. 1200 - Accounts Receivable
         DR: $550.00  |  CR: $0.00
      2. 4000 - Sales Revenue
         DR: $0.00    |  CR: $500.00
      3. 2XXX - Tax Payable
         DR: $0.00    |  CR: $50.00

      Total Debits:  $550.00
      Total Credits: $550.00
      Balanced: ✅ YES

4️⃣ Testing Customer Payment Integration...
   ✅ Found payment: PAY-001 ($300.00)
   📤 Posting to General Ledger...
   ✅ Journal Entry created! ID: 2

... etc ...
```

---

## Verification Checklist

### ✅ Journal Entry Verification
For each journal entry, verify:
- [ ] Entry number is sequential (JE-00001, JE-00002, etc.)
- [ ] Entry date matches transaction date
- [ ] Reference number matches source document
- [ ] Description is clear and informative
- [ ] All lines have correct accounts
- [ ] Debits = Credits (balanced entry)
- [ ] Status is "draft" (before posting)

### ✅ General Ledger Verification
For each GL posting, verify:
- [ ] Account balances are updated correctly
- [ ] Running balance is calculated properly
- [ ] Debit accounts increase with debits
- [ ] Credit accounts increase with credits
- [ ] Fiscal period is correct
- [ ] Fiscal year is correct

### ✅ Account Balance Verification
```sql
-- Check account balances
SELECT 
    a.accountCode,
    a.accountName,
    SUM(gl.debitAmount) as totalDebits,
    SUM(gl.creditAmount) as totalCredits,
    SUM(gl.debitAmount) - SUM(gl.creditAmount) as balance
FROM accounts a
LEFT JOIN general_ledger gl ON gl.accountId = a.id
WHERE a.accountCode IN ('1000', '1200', '2000', '4000', '5000')
GROUP BY a.id
ORDER BY a.accountCode;
```

**Expected Balances (after test transactions):**
- **1000 (Cash)**: Debit balance (Cash in minus Cash out)
- **1200 (AR)**: Debit balance (Sales minus Payments received)
- **1300 (Inventory)**: Debit balance (Purchases minus COGS)
- **2000 (AP)**: Credit balance (Purchases minus Payments made)
- **4000 (Revenue)**: Credit balance (Sales)
- **5000 (COGS)**: Debit balance (Cost of goods sold)

---

## Testing Scenarios

### Scenario 1: Simple Sales Cycle
1. Create sales invoice for $500
2. Post invoice to GL
3. Verify AR increases by $500
4. Verify Revenue increases by $500
5. Record payment of $500
6. Verify Cash increases by $500
7. Verify AR decreases by $500

### Scenario 2: Purchase Cycle
1. Create purchase invoice for $300
2. Post invoice to GL
3. Verify Inventory increases by $300
4. Verify AP increases by $300
5. Record payment of $300
6. Verify Cash decreases by $300
7. Verify AP decreases by $300

### Scenario 3: Complete Sales with COGS
1. Create sales invoice (triggers COGS entry)
2. Post invoice
3. Verify:
   - AR increase
   - Revenue increase
   - Inventory decrease
   - COGS increase

### Scenario 4: Multiple Invoices and Payments
1. Create 3 sales invoices
2. Post all 3 to GL
3. Record partial payments
4. Verify running balances are correct

---

## Troubleshooting

### Issue: "Missing required accounts"
**Solution:** Run the seed script again:
```bash
npx tsx scripts/seed-chart-of-accounts.ts
```

### Issue: "No open fiscal period found"
**Solution:** The seed script creates periods. Make sure October 2025 is open.

### Issue: "Journal entry not balanced"
**Cause:** Bug in integration function  
**Solution:** Check the journal entry creation logic in `lib/financial-integration.ts`

### Issue: "Running balance incorrect"
**Cause:** Wrong account type or calculation  
**Solution:** Verify account types in Chart of Accounts

---

## Next Steps

### 1. Build UI Components ⏭️
- Sales Invoice List page
- Sales Invoice Create/Edit form
- Purchase Invoice List page
- Purchase Invoice Create/Edit form
- Payment recording forms
- Posted invoice view with GL entries

### 2. Add Navigation ⏭️
- Add Sales menu to sidebar
- Add Procurement menu to sidebar
- Add submenu items

### 3. Enhanced Testing
- Test error scenarios
- Test edge cases (zero amounts, negative amounts, etc.)
- Test with different fiscal periods
- Test period closing/locking

### 4. Reports
- Trial Balance
- Profit & Loss Statement
- Balance Sheet
- Cash Flow Statement
- Account Ledger Report

---

## Success Criteria

✅ **Integration is working correctly when:**
1. All test scripts run without errors
2. Journal entries are created automatically
3. All entries are balanced (Debits = Credits)
4. GL postings show correct running balances
5. Account balances match expected values
6. Financial reports show correct numbers
7. Audit trail is complete and traceable

---

## Documentation References

- **Integration Library:** `lib/financial-integration.ts`
- **API Documentation:** `README_FINANCIAL_INTEGRATION.md`
- **Schema:** `prisma/schema.prisma`
- **Migration Files:** `prisma/migrations/`

---

## Current Status

| Component | Status | Notes |
|-----------|--------|-------|
| Chart of Accounts | ✅ Complete | 38 accounts created |
| Fiscal Year Setup | ✅ Complete | FY 2025 with 12 periods |
| Integration Library | ✅ Complete | All 6 functions type-safe |
| Test Scripts | ✅ Complete | Seed + Simple test ready |
| Test Data | ⏭️ Next Step | Create via API |
| UI Components | 📋 Planned | Sales/Procurement forms |
| Navigation | 📋 Planned | Add menu items |

---

**Last Updated:** October 11, 2025  
**Test Status:** Ready for transaction creation  
**Next Action:** Create test sales/purchase invoices via API
