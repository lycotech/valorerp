# Payment Module - Complete Implementation

## Overview

The Payment Module has been successfully built to complete the sales cycle in the ERP system. It allows recording customer payments, allocating them to invoices, and automatically posting to the General Ledger with proper double-entry bookkeeping.

## Features Implemented

### 1. Currency Support
- **File**: `lib/currency.ts`
- **Default Currency**: Nigerian Naira (NGN) ₦
- **Supported Currencies**: USD ($), NGN (₦), EUR (€), GBP (£)
- **Functions**:
  - `formatCurrency(amount, currencyCode)` - Format with currency symbol
  - `formatAmount(amount, decimals)` - Format without symbol
  - `parseCurrency(value)` - Parse currency string to number
  - `getDefaultCurrency()` - Get default currency (NGN)
  - `getCurrencySymbol(currencyCode)` - Get symbol only

### 2. API Endpoints

#### GET /api/payments
**Purpose**: List all customer payments with filters

**Query Parameters**:
- `customerId` - Filter by customer
- `invoiceId` - Filter by invoice
- `paymentMethod` - Filter by payment method
- `startDate` - Filter by start date
- `endDate` - Filter by end date
- `page` - Pagination page number
- `limit` - Items per page

**Response**:
```json
{
  "payments": [
    {
      "id": 1,
      "paymentNumber": "PAY-000001",
      "paymentDate": "2025-01-15",
      "amount": "30000.00",
      "paymentMethod": "bank_transfer",
      "reference": "TRX123456",
      "customer": {
        "id": 1,
        "customerName": "ABC Corp",
        "customerCode": "CUST-001"
      },
      "invoice": {
        "id": 5,
        "invoiceNumber": "INV-000005",
        "totalAmount": "55000.00"
      }
    }
  ],
  "pagination": {
    "total": 25,
    "page": 1,
    "limit": 50,
    "totalPages": 1
  }
}
```

#### POST /api/payments
**Purpose**: Create a new customer payment

**Request Body**:
```json
{
  "customerId": 1,
  "invoiceId": 5,
  "paymentDate": "2025-01-15",
  "paymentMethod": "bank_transfer",
  "amount": 30000,
  "reference": "TRX123456",
  "notes": "Partial payment via bank transfer"
}
```

**Validation Rules**:
- Customer must exist
- Invoice must belong to the customer (if provided)
- Amount must be greater than zero
- Amount cannot exceed invoice remaining balance
- Invoice can be null for advance payments

**Response**: Created payment object with HTTP 201

#### GET /api/payments/[id]
**Purpose**: Get payment details including journal entry

**Response**: Payment with customer, invoice, creator, and journal entry details

#### POST /api/payments/[id]/post
**Purpose**: Post payment to General Ledger

**Business Rules**:
- Cannot post if already posted
- Creates journal entry with 2 lines:
  - DR Cash/Bank (based on payment method)
  - CR Accounts Receivable
- Automatically posts to GL
- Updates account balances

### 3. UI Pages

#### Payment List Page
**Route**: `/dashboard/payments`

**Features**:
- Display all payments in a table
- Filter by date range and payment method
- Show customer name, invoice number, amount
- Link to payment detail view
- Link to invoice detail view
- Display total payments summary
- Format amounts in Naira (₦)

**Actions**:
- View payment details
- Record new payment

#### Payment Form Page
**Route**: `/dashboard/payments/new`

**Features**:
- Select customer from dropdown
- Auto-load unpaid invoices for selected customer
- Optional invoice selection (for advance payments)
- Show invoice balance details
- Select payment date and method
- Enter payment amount with validation
- Add reference number (check #, transaction ID)
- Add notes
- Real-time validation

**Payment Methods**:
- Cash
- Check
- Bank Transfer
- Credit Card
- Online Payment
- Mobile Payment

**Validation**:
- Amount cannot exceed invoice remaining balance
- All required fields must be filled
- Customer must be selected

#### Payment Detail Page
**Route**: `/dashboard/payments/[id]`

**Features**:
- Display complete payment information
- Show customer details with contact info
- Show related invoice with link
- Display payment method and reference
- Show creator and timestamp
- **Post to GL** button (if not posted)
- Display journal entry after posting
- Show all GL lines with account details
- Verify balanced entry (DR = CR)
- Format all amounts in Naira

**Journal Entry Display**:
- Entry number and date
- Status indicator
- Table with: Line #, Account Code & Name, Description, Debit, Credit
- Totals row
- Balance verification

### 4. Financial Integration

#### Journal Entry Structure
**Function**: `createCustomerPaymentJournalEntry(paymentId, userId)`

**Location**: `lib/financial-integration.ts` (already existed)

**Journal Entry Example**:
```
Payment: PAY-000001 - ₦30,000.00

DR  1000 - Cash/Bank                ₦30,000.00
    CR  1200 - Accounts Receivable              ₦30,000.00

Total DR: ₦30,000.00 = Total CR: ₦30,000.00 ✓
```

**Account Mapping** (from AppSettings):
- Cash Account: 1000
- Bank Account: (optional, for bank transfers)
- Accounts Receivable: 1200

**Process Flow**:
1. Fetch payment with customer details
2. Get current fiscal period for payment date
3. Generate journal entry number
4. Determine cash/bank account based on payment method
5. Create 2-line journal entry (DR Cash, CR AR)
6. Post to General Ledger
7. Update account running balances

### 5. Navigation Integration

**Sidebar Menu**: Sales → Payments

**Menu Structure**:
```
Sales (ShoppingCart icon)
  ├─ Customers
  ├─ Invoices
  └─ Payments (new)
```

**Privilege Check**: `customer_payments` menu permission

## Test Script

**File**: `scripts/test-payment-workflow.ts`

**Test Coverage**:
1. ✓ Verify prerequisites (customer, invoice)
2. ✓ Create customer payment
3. ✓ Post payment to GL
4. ✓ Verify journal entry created
5. ✓ Verify GL entries posted
6. ✓ Verify account balances updated

**Usage**:
```bash
npx tsx scripts/test-payment-workflow.ts
```

**Prerequisites**:
- Customer must exist (creates TEST-CUST-001 if not)
- Invoice must exist (create via UI first)
- Chart of Accounts configured
- Fiscal Year and Period active

## Usage Examples

### Record a Full Payment

1. Navigate to Payments → Record Payment
2. Select customer
3. Select invoice (shows remaining balance)
4. Enter payment amount = invoice balance
5. Select payment method and add reference
6. Click "Record Payment"
7. View payment detail
8. Click "Post to GL"
9. Verify journal entry

### Record a Partial Payment

1. Same as above, but enter amount < invoice balance
2. System shows remaining balance after payment
3. Multiple partial payments allowed until fully paid

### Record an Advance Payment

1. Navigate to Payments → Record Payment
2. Select customer
3. Leave invoice dropdown as "Advance Payment (No Invoice)"
4. Enter payment amount
5. Record and post
6. Can be allocated to future invoices

## Database Schema

### CustomerPayment Table
```prisma
model CustomerPayment {
  id                Int               @id @default(autoincrement())
  paymentNumber     String            @unique
  customerId        Int
  invoiceId         Int?              // Nullable for advance payments
  paymentDate       DateTime          @default(now())
  paymentMethod     PaymentMethod
  amount            Decimal           @db.Decimal(15, 2)
  reference         String?
  notes             String?
  createdBy         Int
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt
  
  customer          Customer          @relation(...)
  invoice           SalesInvoice?     @relation(...)
  creator           User              @relation(...)
}
```

### JournalEntry Link
- `sourceModule`: "sales"
- `sourceDocumentId`: payment.id
- `referenceNumber`: payment.paymentNumber

## Business Rules

1. **Payment Amount**:
   - Must be > 0
   - Cannot exceed invoice remaining balance
   - Can be partial or full

2. **GL Posting**:
   - Can only post once
   - Cannot edit/delete after posting
   - Automatically updates account balances
   - Creates balanced journal entry

3. **Invoice Allocation**:
   - Optional for advance payments
   - Invoice must belong to customer
   - Multiple payments can be applied to one invoice
   - System tracks total paid and remaining balance

4. **Payment Methods**:
   - Cash → posts to Cash account (1000)
   - Bank Transfer → posts to Bank account (or Cash if not configured)
   - Others → default to Cash account

## Security & Validation

- ✓ Authentication required for all endpoints
- ✓ User session validation
- ✓ Amount validation (> 0, <= remaining balance)
- ✓ Customer-invoice relationship validation
- ✓ Double-entry bookkeeping validation
- ✓ Fiscal period validation
- ✓ No duplicate posting prevention

## Integration Points

### With Sales Module
- Links to invoices
- Updates invoice payment status
- Tracks invoice balances

### With Financial Module
- Auto-generates journal entries
- Posts to General Ledger
- Updates account balances
- Maintains fiscal period integrity

### With User Management
- Tracks payment creator
- Tracks GL poster
- Respects menu privileges

## Next Steps

### Recommended Enhancements
1. **Payment Receipts**: Generate printable receipts
2. **Email Notifications**: Send receipt to customer email
3. **Payment Reports**: 
   - Payments by customer
   - Payments by date
   - Outstanding AR report
4. **Payment Reversal**: Add ability to reverse posted payments
5. **Batch Payments**: Record multiple payments at once
6. **Payment Matching**: Auto-match bank statements

### Procurement Module
Similar structure needed for:
- Supplier Payments
- Purchase Invoice Payments
- Payment vouchers

## File Structure

```
app/
  api/
    payments/
      route.ts                  # GET, POST
      [id]/
        route.ts                # GET detail
        post/
          route.ts              # POST to GL
  dashboard/
    payments/
      page.tsx                  # Payment list
      new/
        page.tsx                # Payment form
      [id]/
        page.tsx                # Payment detail

lib/
  currency.ts                   # Currency utilities
  financial-integration.ts      # Journal entry creation (existing)

components/
  nav/
    sidebar.tsx                 # Updated with Sales menu

scripts/
  test-payment-workflow.ts      # Test script
```

## Configuration Required

### AppSettings
Ensure these settings exist:
```
cashAccountId = 1              # Account 1000 - Cash
bankAccountId = 2              # Account 1050 - Bank (optional)
accountsReceivableId = 4       # Account 1200 - AR
```

### Menu Privileges
Enable for users:
```
sales                          # Access Sales module
customer_payments              # Access Payments menu
```

### Operation Privileges
```
create                         # Record payments
read                          # View payments
```

## Success Metrics

✅ Complete payment workflow implemented
✅ API endpoints tested and working
✅ UI pages responsive and intuitive
✅ Financial integration validated
✅ Currency support (Naira) implemented
✅ Navigation menu updated
✅ Test script created
✅ Documentation complete

## Support

For issues or questions:
1. Check console logs for API errors
2. Verify financial configuration in AppSettings
3. Ensure fiscal year/period is active
4. Run test script to validate setup
5. Check privilege assignments for users

---

**Status**: ✅ PRODUCTION READY

**Version**: 1.0.0

**Last Updated**: January 15, 2025
