# 🧪 Invoice Workflow Test Guide

## Overview
This guide walks you through testing the complete Sales Invoice workflow from creation to GL posting.

## ✅ Prerequisites

Before starting, ensure you have:

1. **Development server running**
   ```bash
   npm run dev
   ```
   Server should be at: http://localhost:3000

2. **Chart of Accounts seeded**
   ```bash
   npx tsx scripts/seed-chart-of-accounts.ts
   ```
   This creates 38 accounts and Fiscal Year 2025

3. **Test data available**
   - At least one customer
   - At least one inventory item
   - Open fiscal period (January-October 2025)

## 📋 Test Workflow

### Test Case 1: Create Draft Invoice

**Steps:**
1. Navigate to Sales Dashboard: http://localhost:3000/dashboard/sales
2. Click "New Invoice" button
3. Fill in invoice details:
   - **Customer**: Select from dropdown
   - **Invoice Date**: Today's date
   - **Due Date**: 30 days from today
   - **Line Items**:
     * Click "Add Line Item"
     * Select Inventory Item
     * Enter Quantity (e.g., 2)
     * Enter Unit Price (e.g., 1200.00)
     * Enter Tax Rate (e.g., 10)
     * Observe auto-calculated totals
     * Add more line items as needed
4. **Notes**: "Test invoice for workflow validation"
5. **Terms**: "Net 30"
6. Click "Save as Draft"

**Expected Results:**
- ✅ Invoice created with status "draft"
- ✅ Invoice number generated (INV-YYYYMMDD-####)
- ✅ Subtotal, Tax, and Total calculated correctly
- ✅ Redirected to invoice list
- ✅ New invoice appears in the list

---

### Test Case 2: View Draft Invoice

**Steps:**
1. From invoice list, click on the newly created invoice
2. Review invoice details

**Expected Results:**
- ✅ Customer information displayed
- ✅ All line items shown with calculations
- ✅ Totals match (Subtotal + Tax = Total)
- ✅ Status badge shows "DRAFT"
- ✅ Payment status shows "PENDING"
- ✅ Edit button visible
- ✅ No journal entry section (not posted yet)

---

### Test Case 3: Edit Draft Invoice

**Steps:**
1. From invoice detail page, click "Edit" button
2. Modify invoice:
   - Add another line item
   - Change quantity on existing item
   - Update notes
3. Click "Confirm Invoice" instead of "Save as Draft"

**Expected Results:**
- ✅ Changes saved successfully
- ✅ Invoice status changed to "confirmed"
- ✅ Totals recalculated correctly
- ✅ Can no longer edit the invoice

---

### Test Case 4: Post Invoice to General Ledger

**Steps:**
1. From invoice detail page (status: confirmed), click "Post to GL"
2. Confirm the action in the dialog
3. Wait for success message

**Expected Results:**
- ✅ Success message: "Invoice posted to General Ledger successfully!"
- ✅ Invoice status changed to "posted"
- ✅ Journal Entry section now visible
- ✅ Journal entry displays:
  * Entry Number (JE-######)
  * Entry Date
  * Reference Number (matches invoice number)
  * Description
- ✅ Journal entry lines shown with accounts:
  * **DR** Accounts Receivable (1200) - Total Amount
  * **CR** Sales Revenue (4000) - Subtotal
  * **CR** Sales Tax Payable (2300) - Tax Amount
- ✅ Debit = Credit (balanced entry)
- ✅ Edit and Post buttons now hidden

---

### Test Case 5: Verify General Ledger Postings

**Steps:**
1. Navigate to General Ledger (if available in your system)
2. Or run query:
   ```sql
   SELECT 
     gl.*, 
     a.accountCode, 
     a.accountName,
     je.entryNumber
   FROM general_ledger gl
   JOIN accounts a ON gl.accountId = a.id
   JOIN journal_entries je ON gl.journalEntryId = je.id
   WHERE je.referenceNumber = 'YOUR_INVOICE_NUMBER'
   ORDER BY gl.id;
   ```

**Expected Results:**
- ✅ 3 GL entries created (one per account)
- ✅ Entries in correct fiscal period
- ✅ Running balances updated
- ✅ All amounts match invoice totals

---

### Test Case 6: Verify Account Balances

**Steps:**
1. Check account balances:
   ```sql
   SELECT 
     accountCode,
     accountName,
     currentBalance
   FROM accounts
   WHERE accountCode IN ('1200', '4000', '2300');
   ```

**Expected Results:**
- ✅ **1200 - Accounts Receivable**: Balance increased by Total Amount (Debit)
- ✅ **4000 - Sales Revenue**: Balance increased by Subtotal (Credit)
- ✅ **2300 - Sales Tax Payable**: Balance increased by Tax Amount (Credit)

---

### Test Case 7: Create Multiple Invoices

**Steps:**
1. Create 3 more invoices following the same process
2. Confirm all invoices
3. Post all invoices to GL
4. View invoice list

**Expected Results:**
- ✅ All invoices listed with correct statuses
- ✅ Search functionality works
- ✅ Filter by status works
- ✅ Each invoice has unique journal entry
- ✅ Account balances reflect all transactions

---

### Test Case 8: Error Handling

**Steps:**
1. Try to create invoice without customer → Should show error
2. Try to create invoice without line items → Should show error
3. Try to post draft invoice → Button should not be visible
4. Try to edit posted invoice → Button should not be visible
5. Try to post same invoice twice → Should show error message

**Expected Results:**
- ✅ All validation errors displayed correctly
- ✅ Business rules enforced
- ✅ No duplicate journal entries created

---

## 🔍 Validation Checklist

### Journal Entry Validation
- [ ] Debits = Credits (always balanced)
- [ ] Reference number matches invoice number
- [ ] Entry date matches invoice date
- [ ] All account IDs are valid
- [ ] Amounts match invoice totals

### Invoice Validation
- [ ] Invoice number is unique and sequential
- [ ] Calculation formula correct: `Total = Subtotal + Tax`
- [ ] Line total formula: `Line Total = Qty × Price × (1 + TaxRate/100)`
- [ ] Status workflow: `draft → confirmed → posted`
- [ ] Cannot edit after confirmation
- [ ] Cannot delete after posting

### Database Integrity
- [ ] Foreign key constraints enforced
- [ ] No orphaned records
- [ ] Audit trails maintained (createdAt, updatedAt)
- [ ] Decimal precision preserved (2 decimal places)

---

## 📊 Expected Journal Entry Example

For an invoice with:
- Subtotal: $4,150.00
- Tax (10%): $415.00
- **Total: $4,565.00**

**Journal Entry:**
```
Date: 2025-10-11
Reference: INV-20251011-0001
Description: Sales Invoice to Acme Corporation

Line #  Account                          Debit        Credit
------  -------------------------------  -----------  -----------
1       1200 - Accounts Receivable      $4,565.00    $0.00
2       4000 - Sales Revenue             $0.00        $4,150.00
3       2300 - Sales Tax Payable         $0.00        $415.00
------  -------------------------------  -----------  -----------
        TOTALS:                          $4,565.00    $4,565.00
```

---

## 🐛 Common Issues & Solutions

### Issue: "Cannot find Chart of Accounts"
**Solution**: Run seed script
```bash
npx tsx scripts/seed-chart-of-accounts.ts
```

### Issue: "No open fiscal period"
**Solution**: Check fiscal year setup or adjust dates

### Issue: "Module parse failed" or TypeScript errors
**Solution**:
```bash
# Clear cache
rm -rf .next
# Restart TypeScript server in VS Code
# Rebuild
npm run build
```

### Issue: "Cannot post invoice"
**Solution**: Ensure invoice is in "confirmed" or "sent" status

### Issue: "Journal entry already exists"
**Solution**: Invoice was already posted, check journal entry in detail view

---

## 🎯 Success Criteria

✅ **All tests pass if:**
1. Can create draft invoices with multiple line items
2. Calculations are accurate and auto-update
3. Can confirm invoices (status changes)
4. Can post invoices to GL
5. Journal entries are created correctly
6. Journal entries are balanced (DR = CR)
7. GL entries are created in correct period
8. Account balances update correctly
9. Cannot edit/delete posted invoices
10. No duplicate postings occur

---

## 📈 Performance Test (Optional)

Create 100 invoices to test:
- [ ] System handles bulk operations
- [ ] No performance degradation
- [ ] Database queries optimized
- [ ] Page load times acceptable
- [ ] Search/filter remains responsive

---

## 📝 Test Report Template

```
INVOICE WORKFLOW TEST REPORT
Date: [DATE]
Tester: [NAME]
Environment: [Development/Staging/Production]

TEST RESULTS:
✅ Test Case 1: Create Draft Invoice - PASS/FAIL
✅ Test Case 2: View Draft Invoice - PASS/FAIL
✅ Test Case 3: Edit Draft Invoice - PASS/FAIL
✅ Test Case 4: Post to GL - PASS/FAIL
✅ Test Case 5: Verify GL Postings - PASS/FAIL
✅ Test Case 6: Verify Balances - PASS/FAIL
✅ Test Case 7: Multiple Invoices - PASS/FAIL
✅ Test Case 8: Error Handling - PASS/FAIL

ISSUES FOUND:
1. [Issue description]
2. [Issue description]

NOTES:
[Additional observations]

OVERALL STATUS: PASS/FAIL
```

---

## 🚀 Next Steps After Testing

Once all tests pass:
1. ✅ Mark Sales Invoice Module as production-ready
2. 📝 Create user documentation
3. 🎓 Train users on invoice creation process
4. 🔄 Build Payment Module (record payments against invoices)
5. 📊 Build Sales Reports (revenue, AR aging, etc.)
6. 🏭 Replicate structure for Procurement Module

---

## 📞 Support

If you encounter issues during testing:
- Check browser console for errors (F12)
- Check terminal output for server errors
- Review database logs
- Verify all migrations are applied
- Ensure environment variables are set correctly

**System Requirements:**
- Node.js 18+ (check: `node --version`)
- Next.js 15.5.4
- Prisma 6.14.0
- MySQL Database

---

**Last Updated**: October 11, 2025
**Test Document Version**: 1.0
**Module**: Sales Invoice with Financial Integration
