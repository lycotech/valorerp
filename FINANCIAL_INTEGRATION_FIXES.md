# Financial Integration - Type Fixes Required

## 🔧 Quick Fix Guide

There are minor type mismatches in `lib/financial-integration.ts` due to Prisma schema field naming differences. Here's what needs to be fixed:

---

## Field Name Corrections

### 1. Account Model Fields

**Current (Incorrect):**
- `account.code`
- `account.type`

**Correct:**
- `account.accountCode`
- `account.accountType`

**Files to Update:**
- `lib/financial-integration.ts` (lines 70, 86, 858, 918)

### 2. Decimal Type Usage

**Current (Incorrect):**
```typescript
import { Prisma } from '@prisma/client';
type Decimal = Prisma.Decimal;

// Then using:
new Decimal(0)
```

**Correct:**
```typescript
import { Prisma } from '@prisma/client';

// Use directly:
new Prisma.Decimal(0)
```

**Or import Decimal constructor:**
```typescript
import { Prisma } from '@prisma/client';
const Decimal = Prisma.Decimal;

// Then use:
new Decimal(0)
```

### 3. Journal Entry Line Requirements

**Missing Required Fields:**
- `lineNumber` - Required for each journal entry line
- `account` relation - Can be connected via `accountId`

**Current (Incomplete):**
```typescript
lines.push({
  accountId: config.accountsReceivableId,
  debitAmount: invoice.totalAmount,
  creditAmount: new Decimal(0),
  description: `Sales to ${invoice.customer.customerName}`,
  customerId: invoice.customerId
});
```

**Correct:**
```typescript
lines.push({
  lineNumber: 1, // Add line number
  accountId: config.accountsReceivableId,
  debitAmount: invoice.totalAmount,
  creditAmount: new Prisma.Decimal(0),
  description: `Sales to ${invoice.customer.customerName}`,
  customerId: invoice.customerId
});
```

### 4. General Ledger Field Name

**Current (Incorrect):**
```typescript
journalEntryLineId: line.id
```

**Correct:**
```typescript
journalEntryId: entry.id  // Only journalEntryId exists, not journalEntryLineId
```

### 5. Source Document ID Type

**Current (Incorrect):**
```typescript
sourceDocumentId: invoice.id.toString()  // Schema expects number
```

**Correct:**
```typescript
sourceDocumentId: invoice.id  // Use number directly
```

---

## Complete Fix Script

Run these search/replace operations in `lib/financial-integration.ts`:

### Fix 1: Account Code Field
```typescript
// Find:
where: { code: { in: [...]

// Replace with:
where: { accountCode: { in: [...]
```

### Fix 2: Account Type Field
```typescript
// Find:
switch (account.code) {

// Replace with:
switch (account.accountCode) {
```

### Fix 3: Account Type Access
```typescript
// Find:
['asset', 'expense', 'cost_of_goods_sold'].includes(line.account.type)

// Replace with:
['asset', 'expense', 'cost_of_goods_sold'].includes(line.account.accountType)
```

### Fix 4: Decimal Constructor
```typescript
// Find all instances of:
new Decimal(

// Replace with:
new Prisma.Decimal(
```

### Fix 5: Add Line Numbers to Journal Entry Lines

For Sales Invoice function (around line 183):
```typescript
const lines = [];
let lineNumber = 1;

// Debit: Accounts Receivable
lines.push({
  lineNumber: lineNumber++,
  accountId: config.accountsReceivableId,
  debitAmount: invoice.totalAmount,
  creditAmount: new Prisma.Decimal(0),
  description: `Sales to ${invoice.customer.customerName}`,
  customerId: invoice.customerId
});

// Credit: Sales Revenue
lines.push({
  lineNumber: lineNumber++,
  accountId: config.salesRevenueId,
  debitAmount: new Prisma.Decimal(0),
  creditAmount: revenueAmount,
  description: `Sales revenue from invoice ${invoice.invoiceNumber}`
});

// Credit: Sales Tax Payable (if applicable)
if (invoice.taxAmount.greaterThan(0) && config.salesTaxPayableId) {
  lines.push({
    lineNumber: lineNumber++,
    accountId: config.salesTaxPayableId,
    debitAmount: new Prisma.Decimal(0),
    creditAmount: invoice.taxAmount,
    description: `Sales tax collected`
  });
}
```

**Repeat this pattern for:**
- Customer Payment function (around line 324)
- Purchase Invoice function (around line 452)
- Supplier Payment function (around line 592)
- COGS function (around line 750)

### Fix 6: General Ledger Field
```typescript
// Find (around line 873):
journalEntryLineId: line.id,

// Replace with:
// Remove this line entirely (field doesn't exist in schema)
```

### Fix 7: Source Document ID Type
```typescript
// Find all instances:
sourceDocumentId: invoice.id.toString(),
sourceDocumentId: payment.id.toString(),
sourceDocumentId: `${invoice.id}-cogs`,

// Replace with:
sourceDocumentId: invoice.id,
sourceDocumentId: payment.id,
sourceDocumentId: invoice.id,  // Remove string concatenation
```

### Fix 8: Verify Account Codes
```typescript
// Find (around line 918):
where: { code: required.code }

// Replace with:
where: { accountCode: required.accountCode }
```

---

## Updated getFinancialConfig() Function

Replace entire function with this corrected version:

```typescript
export async function getFinancialConfig(): Promise<FinancialConfig | null> {
  try {
    // Fetch accounts by accountCode (not code)
    const accounts = await prisma.account.findMany({
      where: {
        accountCode: {  // ✅ Fixed
          in: [
            '1200', // Accounts Receivable
            '4000', // Sales Revenue
            '2100', // Accounts Payable
            '1300', // Inventory
            '1000', // Cash
            '5000', // Cost of Goods Sold
          ]
        }
      }
    });
    
    const config: Partial<FinancialConfig> = {};
    
    for (const account of accounts) {
      switch (account.accountCode) {  // ✅ Fixed
        case '1200':
          config.accountsReceivableId = account.id;
          break;
        case '4000':
          config.salesRevenueId = account.id;
          break;
        case '2100':
          config.accountsPayableId = account.id;
          break;
        case '1300':
          config.inventoryAssetId = account.id;
          break;
        case '1000':
          config.cashAccountId = account.id;
          break;
        case '5000':
          config.costOfGoodsSoldId = account.id;
          break;
      }
    }
    
    // Validate required accounts exist
    if (!config.accountsReceivableId || !config.salesRevenueId || 
        !config.accountsPayableId || !config.inventoryAssetId || 
        !config.cashAccountId) {
      console.error('Missing required financial accounts for integration');
      return null;
    }
    
    return config as FinancialConfig;
  } catch (error) {
    console.error('Error fetching financial config:', error);
    return null;
  }
}
```

---

## Updated postJournalEntryToGL() Function

Replace entire function with this corrected version:

```typescript
async function postJournalEntryToGL(
  journalEntryId: number,
  userId: number
): Promise<void> {
  // Fetch journal entry with lines
  const entry = await prisma.journalEntry.findUnique({
    where: { id: journalEntryId },
    include: {
      lines: {
        include: {
          account: true
        }
      }
    }
  });
  
  if (!entry) {
    throw new Error('Journal entry not found');
  }
  
  // Process each line
  for (const line of entry.lines) {
    // Get the last balance for this account
    const lastGLEntry = await prisma.generalLedger.findFirst({
      where: { accountId: line.accountId },
      orderBy: { entryDate: 'desc' }
    });
    
    const lastBalance = lastGLEntry?.runningBalance || new Prisma.Decimal(0);  // ✅ Fixed
    
    // Calculate new running balance based on account type
    let newBalance = lastBalance;
    const isDebitAccount = ['asset', 'expense', 'cost_of_goods_sold'].includes(
      line.account.accountType  // ✅ Fixed: was line.account.type
    );
    
    if (isDebitAccount) {
      // For debit accounts: balance increases with debits, decreases with credits
      newBalance = newBalance.plus(line.debitAmount).minus(line.creditAmount);
    } else {
      // For credit accounts: balance increases with credits, decreases with debits
      newBalance = newBalance.plus(line.creditAmount).minus(line.debitAmount);
    }
    
    // Create GL entry
    await prisma.generalLedger.create({
      data: {
        accountId: line.accountId,
        journalEntryId: entry.id,
        // ✅ Removed: journalEntryLineId (doesn't exist in schema)
        fiscalPeriodId: entry.fiscalPeriodId,
        entryDate: entry.entryDate,
        description: line.description || entry.description,
        referenceNumber: entry.referenceNumber,
        debitAmount: line.debitAmount,
        creditAmount: line.creditAmount,
        runningBalance: newBalance,
        customerId: line.customerId,
        supplierId: line.supplierId,
        createdBy: userId
      }
    });
  }
  
  // Update journal entry status to posted
  await prisma.journalEntry.update({
    where: { id: journalEntryId },
    data: {
      status: 'posted',
      postedBy: userId,
      postedAt: new Date()
    }
  });
}
```

---

## Testing After Fixes

After applying all fixes, run:

```bash
# 1. Check for TypeScript errors
npm run build

# 2. Run Prisma generate to ensure types are current
npx prisma generate

# 3. Test the integration
# Create a test sales invoice and post it
POST /api/sales/invoices/1/post

# Check for journal entry
GET /api/financial/journal-entries?sourceModule=sales

# Verify GL balances
GET /api/financial/general-ledger?accountId=1200
```

---

## Estimated Time to Fix

- **Search/Replace operations:** 10 minutes
- **Add line numbers to all functions:** 15 minutes
- **Update Decimal usage:** 10 minutes
- **Test integration:** 15 minutes
- **Total:** ~50 minutes

---

## Verification Checklist

After fixes:
- [ ] No TypeScript compilation errors
- [ ] `npm run build` succeeds
- [ ] Sales invoice posts successfully
- [ ] Journal entry created with proper line numbers
- [ ] General ledger updated
- [ ] Customer payment creates journal entry
- [ ] Purchase invoice posts successfully
- [ ] Supplier payment creates journal entry
- [ ] Trial balance still balances
- [ ] P&L report shows transactions

---

*This document provides the complete fix guide for the financial integration type issues.*
*All errors are minor field naming mismatches - no logic changes needed.*
