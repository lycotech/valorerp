# Procurement Workflow Testing Guide

## Overview
This document provides comprehensive testing procedures for the complete procurement workflow, including purchase invoices and supplier payments with General Ledger integration.

## Test Scripts

### 1. Purchase Invoice Workflow Test
**File**: `scripts/test-purchase-invoice-workflow.ts`

**Purpose**: Validates the complete purchase invoice lifecycle from creation to GL posting.

**What It Tests**:
- ✅ Supplier creation
- ✅ Inventory item setup
- ✅ Purchase invoice creation with multiple line items
- ✅ Line item calculations (quantity × unit price × (1 - discount%))
- ✅ Subtotal, tax, and total calculations
- ✅ GL posting (createPurchaseInvoiceJournalEntry)
- ✅ Journal entry creation with 3 lines:
  - DR Inventory Asset
  - DR Input Tax Receivable
  - CR Accounts Payable
- ✅ Balanced entry verification (Total Debit = Total Credit)
- ✅ Amount matching (JE total = Invoice total)

**Run Command**:
```powershell
npx tsx scripts/test-purchase-invoice-workflow.ts
```

**Expected Output**:
```
🧪 Testing Purchase Invoice Workflow
════════════════════════════════════════════════════════════

📋 Step 1: Setup Test User
✓ Create test user: test@valorerp.com

📋 Step 2: Create Test Supplier
✓ Create test supplier: SUP-TEST-xxxxx - Test Supplier Ltd

📋 Step 3: Setup Test Inventory
✓ Create test inventory item: TEST-ITEM-001 - Test Product

📋 Step 4: Create Purchase Invoice
✓ Create purchase invoice: PINV-TEST-xxxxx - Total: ₦15,587.50
✓ Verify line items count: 2 items
✓ Verify subtotal: ₦14,500
✓ Verify tax amount: ₦1,087.50
✓ Verify total amount: ₦15,587.50

📋 Step 5: Post Invoice to General Ledger
✓ Check financial configuration: 3 accounts configured
✓ Post to General Ledger: Journal Entry #JE-xxxxxx

📋 Step 6: Verify Journal Entry
✓ Find journal entry: Entry #JE-xxxxxx
✓ Verify journal entry lines: 3 lines

📊 Journal Entry Details:
────────────────────────────────────────────────────────────
Entry Number: JE-xxxxxx
Entry Date: xx/xx/xxxx
Description: Purchase Invoice PINV-TEST-xxxxx

Account Entries:
  DR  1200 - Inventory Asset          ₦14,500.00
  DR  1240 - Input Tax Receivable      ₦1,087.50
      CR  2100 - Accounts Payable                     ₦15,587.50
────────────────────────────────────────────────────────────
Total Debit:  ₦15,587.50
Total Credit: ₦15,587.50

✓ Verify balanced entry: Debit = Credit = ₦15,587.50
✓ Verify JE amount matches invoice: ₦15,587.50
✓ Verify Inventory Asset debit
✓ Verify Input Tax debit
✓ Verify Accounts Payable credit

📋 Step 7: Test Summary
════════════════════════════════════════════════════════════

Total Tests: 16
✓ Passed: 16
Success Rate: 100.0%

🎉 All tests passed! Purchase invoice workflow is working correctly.
```

**Test Data**:
- **Supplier**: Test Supplier Ltd (Lagos, Nigeria)
- **Invoice**: 2 line items totaling ₦15,587.50
  - Line 1: 10 pcs @ ₦1,000 = ₦10,000
  - Line 2: 5 pcs @ ₦1,000 with 10% discount = ₦4,500
  - Subtotal: ₦14,500
  - Tax (7.5%): ₦1,087.50
  - Total: ₦15,587.50

---

### 2. Supplier Payment Workflow Test
**File**: `scripts/test-supplier-payment-workflow.ts`

**Purpose**: Validates the complete supplier payment lifecycle including partial and full payments with automatic invoice balance updates.

**What It Tests**:
- ✅ Supplier creation with bank details
- ✅ Purchase invoice creation
- ✅ Initial invoice state (paid: ₦0, balance: ₦107,500, status: pending)
- ✅ First payment recording (partial - ₦50,000)
- ✅ Invoice balance update after payment 1
- ✅ Payment status transition (pending → partial)
- ✅ GL posting for payment 1
- ✅ Journal entry for payment 1:
  - DR Accounts Payable
  - CR Cash/Bank Account
- ✅ Second payment recording (remaining - ₦57,500)
- ✅ Invoice balance update after payment 2
- ✅ Payment status transition (partial → paid)
- ✅ GL posting for payment 2
- ✅ Journal entry for payment 2
- ✅ Balanced entries for both payments
- ✅ Amount matching for both payments
- ✅ Final invoice state verification (fully paid)

**Run Command**:
```powershell
npx tsx scripts/test-supplier-payment-workflow.ts
```

**Expected Output**:
```
🧪 Testing Supplier Payment Workflow
════════════════════════════════════════════════════════════

📋 Step 1: Setup Test User
✓ Use existing test user: test@valorerp.com

📋 Step 2: Create Test Supplier
✓ Create test supplier: SUP-PAY-xxxxx - Payment Test Supplier Ltd

📋 Step 3: Create Test Purchase Invoice
✓ Create test invoice: PINV-PAY-xxxxx - Total: ₦107,500
✓ Verify initial balances: Paid: ₦0, Balance: ₦107,500
✓ Verify initial payment status: pending

📋 Step 4: Record First Payment (Partial)
✓ Create first payment: SPAY-TEST-xxxxx-1 - ₦50,000
✓ Verify paid amount after payment 1: ₦50,000
✓ Verify balance after payment 1: ₦57,500
✓ Verify payment status after payment 1: partial

📋 Step 5: Post First Payment to General Ledger
✓ Check financial configuration: 2 accounts configured
✓ Post payment 1 to GL: Journal Entry #JE-xxxxxx

📋 Step 6: Verify First Journal Entry
✓ Find journal entry 1: Entry #JE-xxxxxx

📊 First Payment Journal Entry:
────────────────────────────────────────────────────────────
Entry Number: JE-xxxxxx
Entry Date: xx/xx/xxxx
Description: Supplier Payment SPAY-TEST-xxxxx-1

Account Entries:
  DR  2100 - Accounts Payable        ₦50,000.00
      CR  1000 - Cash Account                       ₦50,000.00
────────────────────────────────────────────────────────────
Total Debit:  ₦50,000.00
Total Credit: ₦50,000.00

✓ Verify payment 1 balanced entry: Debit = Credit = ₦50,000
✓ Verify JE amount matches payment 1: ₦50,000

📋 Step 7: Record Second Payment (Full Payment)
✓ Create second payment: SPAY-TEST-xxxxx-2 - ₦57,500
✓ Verify paid amount after payment 2: ₦107,500
✓ Verify balance after payment 2: ₦0
✓ Verify payment status after payment 2: paid (fully paid)

📋 Step 8: Post Second Payment to General Ledger
✓ Post payment 2 to GL: Journal Entry #JE-xxxxxx

📊 Second Payment Journal Entry:
────────────────────────────────────────────────────────────
Entry Number: JE-xxxxxx
Entry Date: xx/xx/xxxx

Account Entries:
  DR  2100 - Accounts Payable        ₦57,500.00
      CR  1000 - Cash Account                       ₦57,500.00
────────────────────────────────────────────────────────────
Total Debit:  ₦57,500.00
Total Credit: ₦57,500.00

✓ Verify payment 2 balanced entry: Debit = Credit = ₦57,500
✓ Verify JE amount matches payment 2: ₦57,500

📋 Step 9: Verify Account Types
✓ Verify Accounts Payable debit (payment 1)
✓ Verify Cash/Bank credit (payment 1)
✓ Verify Accounts Payable debit (payment 2)
✓ Verify Cash/Bank credit (payment 2)

📋 Step 10: Test Summary
════════════════════════════════════════════════════════════

Total Tests: 29
✓ Passed: 29
Success Rate: 100.0%

🎉 All tests passed! Supplier payment workflow is working correctly.

✅ Verified Scenarios:
   • Partial payment (₦50,000)
   • Full payment (₦57,500)
   • Invoice balance updates
   • Payment status transitions (pending → partial → paid)
   • GL journal entries for both payments
   • Balanced accounting entries

📝 Test Data Created:
────────────────────────────────────────────────────────────
Supplier ID: xxx
Supplier Code: SUP-PAY-xxxxx
Invoice ID: xxx
Invoice Number: PINV-PAY-xxxxx
Payment 1 ID: xxx (SPAY-TEST-xxxxx-1)
Payment 2 ID: xxx (SPAY-TEST-xxxxx-2)
Journal Entry 1: JE-xxxxxx
Journal Entry 2: JE-xxxxxx

Final Invoice Status:
  Total: ₦107,500
  Paid: ₦107,500
  Balance: ₦0
  Status: paid
```

**Test Scenarios**:
1. **Initial State**: Invoice ₦107,500, paid ₦0, balance ₦107,500, status: pending
2. **After Payment 1** (₦50,000): Paid ₦50,000, balance ₦57,500, status: partial
3. **After Payment 2** (₦57,500): Paid ₦107,500, balance ₦0, status: paid

---

## Prerequisites

### 1. Database Setup
Ensure your database is properly configured and migrated:
```powershell
npx prisma migrate dev
```

### 2. Financial Configuration
The system requires the following accounts to be configured in `AppSettings`:

**For Purchase Invoices**:
- `accountsPayableId` - Accounts Payable (Liability)
- `inventoryAssetId` - Inventory Asset
- `purchaseTaxReceivableId` - Input Tax Receivable (Asset)

**For Supplier Payments**:
- `accountsPayableId` - Accounts Payable
- `cashAccountId` - Cash/Bank Account

Run the seed script to set up accounts:
```powershell
npx tsx scripts/seed.ts
```

### 3. Test User
The scripts will automatically create a test user (`test@valorerp.com`) if it doesn't exist.

---

## Running All Tests

### Sequential Execution
Run tests one at a time to see detailed output:

```powershell
# Test purchase invoice workflow
npx tsx scripts/test-purchase-invoice-workflow.ts

# Test supplier payment workflow
npx tsx scripts/test-supplier-payment-workflow.ts
```

### Combined Test Run
Create a batch file to run all procurement tests:

**File**: `test-procurement.ps1`
```powershell
Write-Host "Running Procurement Workflow Tests" -ForegroundColor Cyan
Write-Host "==================================`n" -ForegroundColor Cyan

Write-Host "Test 1: Purchase Invoice Workflow" -ForegroundColor Yellow
npx tsx scripts/test-purchase-invoice-workflow.ts

Write-Host "`n`nTest 2: Supplier Payment Workflow" -ForegroundColor Yellow
npx tsx scripts/test-supplier-payment-workflow.ts

Write-Host "`n`nAll procurement tests completed!" -ForegroundColor Green
```

Run: `.\test-procurement.ps1`

---

## Troubleshooting

### Common Issues

#### 1. "Missing required account mappings"
**Problem**: Financial accounts not configured in AppSettings.

**Solution**: 
```powershell
npx tsx scripts/seed.ts
```

#### 2. "Supplier not found" or "Invoice not found"
**Problem**: Test data creation failed.

**Solution**: Check database connection and permissions. Verify Prisma schema is synced:
```powershell
npx prisma generate
npx prisma db push
```

#### 3. "Journal entry creation failed"
**Problem**: Financial integration function error.

**Solution**: Check `lib/financial-integration.ts` for errors. Verify fiscal year and period are set up:
```sql
SELECT * FROM fiscal_years WHERE is_closed = false;
SELECT * FROM fiscal_periods WHERE status = 'open';
```

#### 4. TypeScript compilation errors
**Problem**: Outdated Prisma client.

**Solution**:
```powershell
npx prisma generate
```

---

## Validation Checklist

### Purchase Invoice Tests
- [ ] Supplier created successfully
- [ ] Inventory item created/retrieved
- [ ] Invoice created with correct line items
- [ ] Subtotal calculated correctly
- [ ] Tax amount calculated correctly (7.5%)
- [ ] Total amount matches subtotal + tax
- [ ] Journal entry created
- [ ] Journal entry has 3 lines (DR Inventory, DR Tax, CR AP)
- [ ] Journal entry is balanced (Debit = Credit)
- [ ] JE amount matches invoice total

### Supplier Payment Tests
- [ ] Supplier created with bank details
- [ ] Invoice created with correct total
- [ ] Initial balances correct (paid: 0, balance: total)
- [ ] Payment status starts as 'pending'
- [ ] First payment recorded
- [ ] Invoice balance updated after payment 1
- [ ] Payment status changed to 'partial'
- [ ] Journal entry 1 created (DR AP, CR Cash)
- [ ] Journal entry 1 is balanced
- [ ] Second payment recorded
- [ ] Invoice fully paid (balance: 0)
- [ ] Payment status changed to 'paid'
- [ ] Journal entry 2 created
- [ ] Journal entry 2 is balanced
- [ ] Total payments match invoice total

---

## Expected Results

### Success Criteria
All tests should pass with:
- ✅ 100% success rate
- ✅ All journal entries balanced
- ✅ Invoice balances updated correctly
- ✅ Payment statuses transitioned properly
- ✅ All account types verified (Inventory, Tax, AP, Cash)

### Performance Benchmarks
- Purchase invoice test: < 3 seconds
- Supplier payment test: < 5 seconds
- Total test suite: < 10 seconds

---

## Test Data Cleanup

Test scripts create data with unique timestamps but don't auto-cleanup. To remove test data:

```sql
-- Remove test suppliers (will cascade to invoices and payments)
DELETE FROM suppliers WHERE supplier_code LIKE 'SUP-TEST-%' OR supplier_code LIKE 'SUP-PAY-%';

-- Remove test inventory items
DELETE FROM inventory WHERE barcode = 'TEST-ITEM-001';

-- Remove test users (optional)
DELETE FROM users WHERE email = 'test@valorerp.com';

-- Remove test journal entries
DELETE FROM journal_entries WHERE description LIKE '%TEST%';
```

**Note**: Use with caution. Only run in development/test environments.

---

## Integration with CI/CD

### GitHub Actions Example
```yaml
name: Procurement Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm install
      - run: npx prisma generate
      - run: npx prisma db push
      - run: npx tsx scripts/seed.ts
      - run: npx tsx scripts/test-purchase-invoice-workflow.ts
      - run: npx tsx scripts/test-supplier-payment-workflow.ts
```

---

## Next Steps

After validating the procurement workflow:

1. **Test via UI**: 
   - Navigate to `/dashboard/procurement/invoices`
   - Create a purchase invoice manually
   - Record payments via `/dashboard/procurement/payments`

2. **Integration Tests**:
   - Test with Purchase Orders
   - Test with Goods Receipt Notes
   - Test three-way matching (PO → GRN → Invoice)

3. **Load Testing**:
   - Create bulk test data
   - Test with hundreds of invoices/payments
   - Verify performance at scale

4. **User Acceptance Testing**:
   - Have end users test workflows
   - Gather feedback on UI/UX
   - Document any edge cases

---

## Support

For issues or questions:
1. Check test output for detailed error messages
2. Review `PURCHASE_INVOICE_MODULE_COMPLETE.md`
3. Review `SUPPLIER_PAYMENTS_MODULE_COMPLETE.md`
4. Check database logs for SQL errors
5. Verify Prisma schema matches database structure

---

**Last Updated**: October 11, 2025
**Version**: 1.0.0
**Status**: ✅ Production Ready
