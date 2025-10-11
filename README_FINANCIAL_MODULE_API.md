# Financial Module API Documentation

## Overview
The Financial Module provides comprehensive accounting functionality with double-entry bookkeeping, hierarchical chart of accounts, journal entries, general ledger, and fiscal period management.

## Table of Contents
1. [Chart of Accounts](#chart-of-accounts)
2. [Journal Entries](#journal-entries)
3. [General Ledger](#general-ledger)
4. [Fiscal Management](#fiscal-management)

---

## Chart of Accounts

### 1. Get All Accounts
**GET** `/api/financial/accounts`

Retrieve all accounts with filtering and pagination.

**Query Parameters:**
- `accountType` (optional): Filter by account type (asset, liability, equity, revenue, expense, cost_of_goods_sold)
- `accountSubType` (optional): Filter by sub-type
- `isActive` (optional): Filter by active status (true/false)
- `parentAccountId` (optional): Filter by parent account
- `search` (optional): Search in account code, name, or description
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)

**Response:**
```json
{
  "accounts": [
    {
      "id": 1,
      "accountCode": "1000",
      "accountName": "Cash",
      "accountType": "asset",
      "accountSubType": "current_asset",
      "parentAccountId": null,
      "level": 1,
      "currentBalance": "50000.00",
      "currency": "USD",
      "taxable": false,
      "reconcilable": true,
      "isActive": true,
      "description": "Company cash accounts",
      "parentAccount": null,
      "childAccounts": [],
      "creator": {
        "id": 1,
        "username": "admin"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 45,
    "totalPages": 1
  }
}
```

### 2. Create Account
**POST** `/api/financial/accounts`

Create a new account in the chart of accounts.

**Request Body:**
```json
{
  "accountCode": "1010",
  "accountName": "Petty Cash",
  "accountType": "asset",
  "accountSubType": "current_asset",
  "parentAccountId": 1,
  "description": "Small cash for daily expenses",
  "currency": "USD",
  "openingBalance": "1000.00",
  "taxable": false,
  "reconcilable": true,
  "isActive": true
}
```

**Validation Rules:**
- `accountCode` must be unique
- If `parentAccountId` is provided, parent account must exist
- Account level is automatically calculated based on parent
- Account type must match parent's type (if parent exists)

**Response:**
```json
{
  "success": true,
  "account": { /* account object */ },
  "message": "Account created successfully"
}
```

### 3. Get Single Account
**GET** `/api/financial/accounts/:id`

Retrieve detailed information about a specific account.

**Response:**
```json
{
  "account": {
    "id": 1,
    "accountCode": "1000",
    "accountName": "Cash",
    "accountType": "asset",
    "accountSubType": "current_asset",
    "parentAccountId": null,
    "level": 1,
    "currentBalance": "50000.00",
    "currency": "USD",
    "taxable": false,
    "reconcilable": true,
    "isActive": true,
    "description": "Company cash accounts",
    "parentAccount": null,
    "childAccounts": [
      {
        "id": 2,
        "accountCode": "1010",
        "accountName": "Petty Cash",
        "accountType": "asset",
        "accountSubType": "current_asset",
        "currentBalance": "1000.00",
        "isActive": true
      }
    ],
    "creator": {
      "id": 1,
      "username": "admin",
      "firstName": "John",
      "lastName": "Doe"
    }
  }
}
```

### 4. Update Account
**PATCH** `/api/financial/accounts/:id`

Update an existing account. Cannot change account type if transactions exist.

**Request Body:**
```json
{
  "accountName": "Updated Cash Account",
  "description": "Updated description",
  "isActive": false
}
```

**Restrictions:**
- Cannot change `accountType` if account has journal entries
- Cannot make account its own parent
- Level is recalculated if parent changes

**Response:**
```json
{
  "success": true,
  "account": { /* updated account */ },
  "message": "Account updated successfully"
}
```

### 5. Delete Account
**DELETE** `/api/financial/accounts/:id`

Delete an account (admin only).

**Requirements:**
- Account must have no journal entries
- Account must have no child accounts
- User must be admin

**Response:**
```json
{
  "success": true,
  "message": "Account deleted successfully"
}
```

---

## Journal Entries

### 1. Get All Journal Entries
**GET** `/api/financial/journal-entries`

Retrieve journal entries with filtering and pagination.

**Query Parameters:**
- `status` (optional): Filter by status (draft, posted, approved, reversed)
- `fiscalPeriodId` (optional): Filter by fiscal period
- `startDate` (optional): Filter from date
- `endDate` (optional): Filter to date
- `sourceModule` (optional): Filter by source module (sales, procurement, inventory, etc.)
- `search` (optional): Search in entry number, description, or reference
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)

**Response:**
```json
{
  "entries": [
    {
      "id": 1,
      "entryNumber": "JE-20250110-000001",
      "entryDate": "2025-01-10T00:00:00.000Z",
      "fiscalPeriodId": 1,
      "description": "Sales invoice payment",
      "reference": "INV-001",
      "sourceModule": "sales",
      "sourceDocumentId": "123",
      "totalDebit": "5000.00",
      "totalCredit": "5000.00",
      "status": "posted",
      "postedAt": "2025-01-10T10:30:00.000Z",
      "lines": [
        {
          "lineNumber": 1,
          "accountId": 1,
          "account": {
            "id": 1,
            "accountCode": "1000",
            "accountName": "Cash",
            "accountType": "asset"
          },
          "description": "Cash received",
          "debitAmount": "5000.00",
          "creditAmount": "0.00",
          "customerId": 5
        },
        {
          "lineNumber": 2,
          "accountId": 10,
          "account": {
            "id": 10,
            "accountCode": "1200",
            "accountName": "Accounts Receivable",
            "accountType": "asset"
          },
          "description": "Clear AR",
          "debitAmount": "0.00",
          "creditAmount": "5000.00",
          "customerId": 5
        }
      ],
      "fiscalPeriod": {
        "id": 1,
        "periodName": "January 2025",
        "startDate": "2025-01-01T00:00:00.000Z",
        "endDate": "2025-01-31T23:59:59.999Z",
        "status": "open"
      },
      "creator": {
        "id": 1,
        "username": "admin",
        "firstName": "John",
        "lastName": "Doe"
      },
      "poster": {
        "id": 1,
        "username": "admin"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "totalPages": 3
  }
}
```

### 2. Create Journal Entry
**POST** `/api/financial/journal-entries`

Create a new journal entry (manual or system-generated).

**Request Body:**
```json
{
  "entryDate": "2025-01-10",
  "description": "Monthly rent payment",
  "reference": "RENT-JAN-2025",
  "sourceModule": "manual",
  "lines": [
    {
      "accountId": 45,
      "description": "Rent expense",
      "debitAmount": "2500.00",
      "creditAmount": "0.00"
    },
    {
      "accountId": 1,
      "description": "Cash payment",
      "debitAmount": "0.00",
      "creditAmount": "2500.00"
    }
  ]
}
```

**Validation Rules:**
- At least 2 lines required
- Total debits must equal total credits
- Each line must have either debit or credit (not both, not zero)
- Entry date must fall within an open fiscal period
- Entry number is auto-generated (format: JE-YYYYMMDD-000001)

**Response:**
```json
{
  "success": true,
  "entry": {
    "id": 25,
    "entryNumber": "JE-20250110-000025",
    "entryDate": "2025-01-10T00:00:00.000Z",
    "status": "draft",
    "totalDebit": "2500.00",
    "totalCredit": "2500.00",
    "lines": [ /* line items */ ]
  },
  "message": "Journal entry created successfully"
}
```

### 3. Get Single Journal Entry
**GET** `/api/financial/journal-entries/:id`

Retrieve detailed information about a specific journal entry.

**Response:**
```json
{
  "entry": {
    "id": 1,
    "entryNumber": "JE-20250110-000001",
    "entryDate": "2025-01-10T00:00:00.000Z",
    "description": "Sales invoice payment",
    "status": "posted",
    "lines": [ /* lines with account details */ ],
    "reversalEntry": null,
    "reversedEntry": null,
    "creator": { /* user info */ },
    "poster": { /* user info */ },
    "approver": null
  }
}
```

### 4. Update Journal Entry
**PATCH** `/api/financial/journal-entries/:id`

Update a journal entry (only draft entries can be updated).

**Request Body:**
```json
{
  "entryDate": "2025-01-11",
  "description": "Updated description",
  "lines": [
    /* new lines array (replaces all existing lines) */
  ]
}
```

**Restrictions:**
- Only draft entries can be updated
- Same validation rules as creation apply
- Updating lines replaces all existing lines

**Response:**
```json
{
  "success": true,
  "entry": { /* updated entry */ },
  "message": "Journal entry updated successfully"
}
```

### 5. Delete Journal Entry
**DELETE** `/api/financial/journal-entries/:id`

Delete a journal entry (only draft entries can be deleted).

**Requirements:**
- Entry must be in draft status

**Response:**
```json
{
  "success": true,
  "message": "Journal entry deleted successfully"
}
```

### 6. Post Journal Entry
**POST** `/api/financial/journal-entries/:id/post`

Post a journal entry to the general ledger.

**Process:**
1. Validates entry is in draft or approved status
2. Validates fiscal period is open
3. Creates general ledger entries for each line
4. Updates account balances based on account type:
   - **Debit increases**: Asset, Expense, COGS
   - **Credit increases**: Liability, Equity, Revenue
5. Calculates running balance for each account
6. Marks entry as posted

**Response:**
```json
{
  "success": true,
  "entry": { /* posted entry */ },
  "message": "Journal entry posted successfully"
}
```

### 7. Approve Journal Entry
**POST** `/api/financial/journal-entries/:id/approve`

Approve a draft journal entry (admin/manager only).

**Requirements:**
- Entry must be in draft status
- User must be admin or manager

**Response:**
```json
{
  "success": true,
  "entry": { /* approved entry */ },
  "message": "Journal entry approved successfully"
}
```

### 8. Reverse Journal Entry
**POST** `/api/financial/journal-entries/:id/reverse`

Reverse a posted journal entry (admin/manager only).

**Request Body:**
```json
{
  "reversalDate": "2025-01-15",
  "reason": "Correction required"
}
```

**Process:**
1. Creates a new journal entry with swapped debits/credits
2. Posts the reversal entry automatically
3. Updates account balances
4. Marks original entry as reversed
5. Links both entries via reversalEntryId

**Requirements:**
- Entry must be posted
- Entry must not already be reversed
- User must be admin or manager
- Reversal date must fall within an open fiscal period

**Response:**
```json
{
  "success": true,
  "reversalEntry": { /* new reversal entry */ },
  "originalEntry": { /* original entry marked reversed */ },
  "message": "Journal entry reversed successfully"
}
```

---

## General Ledger

### 1. Get General Ledger Entries
**GET** `/api/financial/general-ledger`

Retrieve general ledger entries (posted journal entry lines).

**Query Parameters:**
- `accountId` (optional): Filter by account
- `startDate` (optional): Filter from date
- `endDate` (optional): Filter to date
- `fiscalPeriodId` (optional): Filter by fiscal period
- `customerId` (optional): Filter by customer (AR tracking)
- `supplierId` (optional): Filter by supplier (AP tracking)
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 100)

**Response:**
```json
{
  "entries": [
    {
      "id": 1,
      "journalEntryId": 5,
      "accountId": 1,
      "entryDate": "2025-01-10T00:00:00.000Z",
      "description": "Cash received from customer",
      "debitAmount": "5000.00",
      "creditAmount": "0.00",
      "runningBalance": "55000.00",
      "reference": "INV-001",
      "account": {
        "id": 1,
        "accountCode": "1000",
        "accountName": "Cash",
        "accountType": "asset"
      },
      "journalEntry": {
        "id": 5,
        "entryNumber": "JE-20250110-000005",
        "description": "Customer payment",
        "status": "posted"
      }
    }
  ],
  "totals": {
    "totalDebit": "125000.00",
    "totalCredit": "75000.00"
  },
  "pagination": {
    "page": 1,
    "limit": 100,
    "total": 450,
    "totalPages": 5
  }
}
```

### 2. Get Trial Balance
**GET** `/api/financial/general-ledger/trial-balance`

Generate trial balance report showing balances for all accounts.

**Query Parameters:**
- `asOfDate` (optional): Date for balance calculation (default: today)
- `fiscalPeriodId` (optional): Filter by fiscal period
- `includeZeroBalance` (optional): Include accounts with zero balance (default: false)

**Response:**
```json
{
  "trialBalance": [
    {
      "accountId": 1,
      "accountCode": "1000",
      "accountName": "Cash",
      "accountType": "asset",
      "accountSubType": "current_asset",
      "level": 1,
      "parentAccount": null,
      "totalDebit": "125000.00",
      "totalCredit": "75000.00",
      "balance": 50000.00
    },
    {
      "accountId": 20,
      "accountCode": "2000",
      "accountName": "Accounts Payable",
      "accountType": "liability",
      "accountSubType": "current_liability",
      "level": 1,
      "parentAccount": null,
      "totalDebit": "30000.00",
      "totalCredit": "80000.00",
      "balance": 50000.00
    }
  ],
  "totals": {
    "totalDebit": "500000.00",
    "totalCredit": "500000.00",
    "totalDebitBalance": "300000.00",
    "totalCreditBalance": "300000.00"
  },
  "asOfDate": "2025-01-10"
}
```

**Balance Calculation:**
- **Debit balance accounts** (Asset, Expense, COGS): Balance = Total Debits - Total Credits
- **Credit balance accounts** (Liability, Equity, Revenue): Balance = Total Credits - Total Debits

---

## Fiscal Management

### 1. Get All Fiscal Years
**GET** `/api/financial/fiscal-years`

Retrieve all fiscal years with their periods.

**Query Parameters:**
- `isActive` (optional): Filter by active status (true for open, false for closed)

**Response:**
```json
{
  "fiscalYears": [
    {
      "id": 1,
      "yearName": "FY 2025",
      "startDate": "2025-01-01T00:00:00.000Z",
      "endDate": "2025-12-31T23:59:59.999Z",
      "isCurrent": true,
      "isClosed": false,
      "periods": [
        {
          "id": 1,
          "fiscalYearId": 1,
          "periodNumber": 1,
          "periodName": "January 2025",
          "startDate": "2025-01-01T00:00:00.000Z",
          "endDate": "2025-01-31T23:59:59.999Z",
          "status": "open"
        },
        /* more periods */
      ],
      "creator": {
        "id": 1,
        "username": "admin"
      }
    }
  ]
}
```

### 2. Create Fiscal Year
**POST** `/api/financial/fiscal-years`

Create a new fiscal year with automatic period generation (admin only).

**Request Body:**
```json
{
  "yearName": "FY 2025",
  "startDate": "2025-01-01",
  "endDate": "2025-12-31"
}
```

**Process:**
- Validates no overlapping fiscal years exist
- Automatically generates monthly periods
- All periods start with "open" status
- Period names are auto-generated (e.g., "January 2025")

**Response:**
```json
{
  "success": true,
  "fiscalYear": {
    "id": 1,
    "yearName": "FY 2025",
    "startDate": "2025-01-01T00:00:00.000Z",
    "endDate": "2025-12-31T23:59:59.999Z",
    "periods": [
      /* 12 monthly periods */
    ]
  },
  "message": "Fiscal year created with 12 periods"
}
```

### 3. Get Current Fiscal Period
**GET** `/api/financial/fiscal-periods/current`

Get the currently active fiscal period.

**Response:**
```json
{
  "period": {
    "id": 1,
    "fiscalYearId": 1,
    "periodNumber": 1,
    "periodName": "January 2025",
    "startDate": "2025-01-01T00:00:00.000Z",
    "endDate": "2025-01-31T23:59:59.999Z",
    "status": "open",
    "fiscalYear": {
      "id": 1,
      "yearName": "FY 2025",
      "startDate": "2025-01-01T00:00:00.000Z",
      "endDate": "2025-12-31T23:59:59.999Z",
      "isCurrent": true,
      "isClosed": false
    }
  }
}
```

### 4. Close Fiscal Period
**POST** `/api/financial/fiscal-periods/:id/close`

Close a fiscal period to prevent new transactions (admin only).

**Requirements:**
- Period must be in "open" status
- All journal entries for the period must be posted (no draft entries)

**Response:**
```json
{
  "success": true,
  "period": {
    "id": 1,
    "periodName": "January 2025",
    "status": "closed"
  },
  "message": "Fiscal period closed successfully"
}
```

**Error Response:**
```json
{
  "error": "Cannot close period with draft journal entries",
  "draftEntriesCount": 5
}
```

### 5. Reopen Fiscal Period
**POST** `/api/financial/fiscal-periods/:id/reopen`

Reopen a closed fiscal period (admin only).

**Requirements:**
- Period must be in "closed" status

**Response:**
```json
{
  "success": true,
  "period": {
    "id": 1,
    "periodName": "January 2025",
    "status": "open"
  },
  "message": "Fiscal period reopened successfully"
}
```

---

## Data Models

### Account Types
```typescript
enum AccountType {
  asset = "Asset"
  liability = "Liability"
  equity = "Equity"
  revenue = "Revenue"
  expense = "Expense"
  cost_of_goods_sold = "COGS"
}
```

### Account Sub-Types
```typescript
enum AccountSubType {
  current_asset = "Current Asset"
  fixed_asset = "Fixed Asset"
  other_asset = "Other Asset"
  current_liability = "Current Liability"
  long_term_liability = "Long-term Liability"
  owners_equity = "Owner's Equity"
  retained_earnings = "Retained Earnings"
  operating_revenue = "Operating Revenue"
  non_operating_revenue = "Non-operating Revenue"
  operating_expense = "Operating Expense"
  administrative_expense = "Administrative Expense"
  financial_expense = "Financial Expense"
  cogs = "Cost of Goods Sold"
}
```

### Journal Entry Status
```typescript
enum JournalEntryStatus {
  draft = "Draft"          // Can be edited
  approved = "Approved"    // Approved but not posted
  posted = "Posted"        // Posted to GL, affects balances
  reversed = "Reversed"    // Has been reversed
  rejected = "Rejected"    // Rejected in approval workflow
}
```

### Fiscal Period Status
```typescript
enum FiscalPeriodStatus {
  open = "Open"      // Accepts new transactions
  closed = "Closed"  // No new transactions
  locked = "Locked"  // Permanently closed
}
```

---

## Business Rules

### Double-Entry Bookkeeping
1. Every journal entry must have at least 2 lines
2. Total debits must equal total credits
3. Each line must have either debit OR credit (never both, never zero)

### Account Balance Calculation
- **Debit balance accounts** (Asset, Expense, COGS):
  - Increase with debits, decrease with credits
  - Balance = Debits - Credits
- **Credit balance accounts** (Liability, Equity, Revenue):
  - Increase with credits, decrease with debits
  - Balance = Credits - Debits

### Fiscal Period Rules
1. Journal entries must fall within an open fiscal period
2. Periods must be closed in sequential order
3. Cannot post to closed or locked periods
4. Closing a period requires all entries to be posted

### Journal Entry Workflow
1. **Draft**: Entry is created, can be edited/deleted
2. **Approved**: Entry is approved by manager/admin, can be posted
3. **Posted**: Entry is posted to GL, affects account balances, cannot be edited
4. **Reversed**: Entry has been reversed with a reversal entry

### Reversal Rules
1. Only posted entries can be reversed
2. Reversal creates a new entry with swapped debits/credits
3. Reversal entry is automatically posted
4. Original entry is marked as reversed
5. Both entries are linked for audit trail

---

## Security & Permissions

### Role-Based Access
- **Admin**: Full access to all operations
- **Manager**: Can approve and reverse journal entries
- **Accountant**: Can create and view journal entries
- **User**: Read-only access to reports

### Restricted Operations
- Create Fiscal Year: Admin only
- Close/Reopen Period: Admin only
- Approve Entry: Admin or Manager
- Reverse Entry: Admin or Manager
- Delete Account: Admin only (and only if no transactions)

---

## Integration Points

### Sales Module
- Customer payments create journal entries:
  - Debit: Cash/Bank
  - Credit: Accounts Receivable

### Procurement Module
- Supplier payments create journal entries:
  - Debit: Accounts Payable
  - Credit: Cash/Bank

### Inventory Module
- Stock adjustments affect COGS:
  - Debit: COGS
  - Credit: Inventory

---

## Error Codes

| Code | Message | Solution |
|------|---------|----------|
| 400 | Total debits must equal total credits | Ensure journal entry is balanced |
| 400 | Cannot change account type with transactions | Account has journal entries |
| 400 | No open fiscal period found | Create or open a fiscal period |
| 400 | Cannot post to closed period | Reopen period or change entry date |
| 400 | Only draft entries can be updated | Cannot modify posted entries |
| 400 | Cannot delete account with child accounts | Delete child accounts first |
| 404 | Account not found | Invalid account ID |
| 404 | Journal entry not found | Invalid entry ID |
| 403 | Forbidden | Insufficient permissions |

---

## Example Workflows

### Workflow 1: Manual Journal Entry
1. Create draft entry with balanced lines
2. Review and approve (manager)
3. Post to general ledger
4. Verify account balances updated

### Workflow 2: Month-End Close
1. Ensure all entries for the period are posted
2. Generate trial balance report
3. Close the fiscal period
4. Period is now read-only

### Workflow 3: Correcting an Error
1. Identify posted entry with error
2. Create reversal entry with reason
3. System posts reversal automatically
4. Create new correct entry
5. Approve and post new entry

---

## Testing Endpoints

All endpoints can be tested using Postman or similar tools. Ensure you:
1. Include authentication token in headers
2. Use correct content-type (application/json)
3. Validate response structure matches documentation
4. Test error scenarios (validation, permissions, etc.)

---

## Next Steps

1. **Financial Reports**: Create P&L, Balance Sheet, Cash Flow APIs
2. **Tax Integration**: Link tax rates to transactions
3. **Budget Management**: Add budget tracking vs actual
4. **Multi-currency**: Enhance for foreign exchange
5. **Audit Trail**: Enhanced logging for compliance

---

*Last Updated: January 2025*
