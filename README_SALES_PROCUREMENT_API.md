# Sales & Procurement Modules - API Documentation

## Overview
Complete REST API implementation for Sales and Procurement modules with full business cycle workflows, document tracking, and payment management.

---

## 🎯 SALES MODULE

### 1. Sales Quotations (`/api/sales/quotations`)

#### GET `/api/sales/quotations`
**Description:** Retrieve all sales quotations with pagination and filtering

**Query Parameters:**
- `status` - Filter by status (draft, sent, approved, rejected, cancelled)
- `customerId` - Filter by customer ID
- `search` - Search in quotation number, customer name/code, notes
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)

**Response:**
```json
{
  "quotations": [
    {
      "id": 1,
      "quotationNumber": "QT000001",
      "customer": { "customerCode": "C001", "customerName": "ABC Corp" },
      "quotationDate": "2025-10-10",
      "validUntil": "2025-10-20",
      "status": "sent",
      "totalAmount": 15000.00,
      "lineItems": [...],
      "salesOrders": [...]
    }
  ],
  "pagination": { "page": 1, "limit": 10, "totalCount": 25, "totalPages": 3 }
}
```

#### POST `/api/sales/quotations`
**Description:** Create a new sales quotation

**Request Body:**
```json
{
  "customerId": 1,
  "quotationDate": "2025-10-10",
  "validUntil": "2025-10-20",
  "lineItems": [
    {
      "inventoryId": 10,
      "quantity": 100,
      "unitPrice": 150.00,
      "discountPercent": 5,
      "notes": "Bulk order discount"
    }
  ],
  "taxAmount": 1425.00,
  "discountAmount": 750.00,
  "notes": "Special pricing for valued customer",
  "terms": "Payment within 30 days"
}
```

**Features:**
- ✅ Automatic quotation number generation (QT000001, QT000002, etc.)
- ✅ Line item calculations with discounts
- ✅ Tax and discount handling
- ✅ Customer validation
- ✅ Inventory item validation

#### GET `/api/sales/quotations/[id]`
**Description:** Get detailed quotation by ID with all relations

#### PATCH `/api/sales/quotations/[id]`
**Description:** Update a quotation (only draft quotations can be edited)

#### DELETE `/api/sales/quotations/[id]`
**Description:** Delete a quotation (admin only, no linked orders)

---

### 2. Sales Orders (`/api/sales/orders`)

#### GET `/api/sales/orders`
**Query Parameters:** `status`, `customerId`, `search`, `page`, `limit`

#### POST `/api/sales/orders`
**Description:** Create a new sales order (can be created from quotation)

**Request Body:**
```json
{
  "customerId": 1,
  "quotationId": 5,
  "orderDate": "2025-10-10",
  "requiredDate": "2025-10-25",
  "lineItems": [...],
  "taxAmount": 1500.00,
  "discountAmount": 500.00,
  "notes": "Urgent order",
  "terms": "Net 30"
}
```

**Features:**
- ✅ Automatic order number generation (SO000001)
- ✅ Conversion from quotation (auto-updates quotation status)
- ✅ Delivery quantity tracking
- ✅ Invoice quantity tracking
- ✅ Status management (pending → confirmed → completed)

#### POST `/api/sales/orders/[id]`
**Description:** Update delivery status

**Request Body:**
```json
{
  "action": "update_delivery",
  "deliveryData": [
    { "lineItemId": 1, "deliveredQty": 50 },
    { "lineItemId": 2, "deliveredQty": 100 }
  ]
}
```

---

### 3. Sales Invoices (`/api/sales/invoices`)

#### POST `/api/sales/invoices`
**Description:** Create invoice (can be generated from order)

**Request Body:**
```json
{
  "customerId": 1,
  "orderId": 10,
  "invoiceDate": "2025-10-10",
  "dueDate": "2025-11-09",
  "lineItems": [
    {
      "inventoryId": 10,
      "orderLineId": 15,
      "quantity": 100,
      "unitPrice": 150.00,
      "discountPercent": 5
    }
  ],
  "taxAmount": 1425.00,
  "discountAmount": 750.00
}
```

**Features:**
- ✅ Automatic invoice number generation (INV000001)
- ✅ Payment tracking (paidAmount, balanceAmount)
- ✅ Payment status (pending → partial → paid)
- ✅ Links to order line items
- ✅ Auto-updates order quantities invoiced

---

### 4. Customer Payments (`/api/sales/payments`)

#### POST `/api/sales/payments`
**Description:** Record customer payment

**Request Body:**
```json
{
  "customerId": 1,
  "invoiceId": 5,
  "paymentDate": "2025-10-10",
  "paymentMethod": "bank_transfer",
  "amount": 5000.00,
  "reference": "TXN123456789",
  "notes": "Partial payment"
}
```

**Features:**
- ✅ Automatic payment number generation (PAY000001)
- ✅ Payment methods (cash, check, bank_transfer, credit_card, online_payment, mobile_payment)
- ✅ Auto-updates invoice balances
- ✅ Auto-updates payment status
- ✅ Supports advance payments (invoiceId is optional)
- ✅ Balance validation (cannot exceed invoice balance)

---

## 📦 PROCUREMENT MODULE

### 1. Purchase Requisitions (`/api/procurement/requisitions`)

#### POST `/api/procurement/requisitions`
**Description:** Create purchase requisition (request to purchase)

**Request Body:**
```json
{
  "requisitionDate": "2025-10-10",
  "requiredDate": "2025-10-20",
  "priority": "high",
  "lineItems": [
    {
      "inventoryId": 10,
      "quantity": 500,
      "estimatedPrice": 120.00,
      "notes": "Need for production"
    }
  ],
  "notes": "Urgent requirement for Project X"
}
```

**Features:**
- ✅ Automatic requisition number (PR000001)
- ✅ Priority levels (low, medium, high)
- ✅ Approval workflow
- ✅ Requested by current user
- ✅ Status tracking (draft → pending → approved → rejected → completed)

#### POST `/api/procurement/requisitions/[id]`
**Description:** Approve or reject requisition

**Request Body:**
```json
{
  "action": "approve"  // or "reject"
}
```

---

### 2. Purchase Orders (`/api/procurement/purchase-orders`)

#### POST `/api/procurement/purchase-orders`
**Description:** Create purchase order to supplier

**Request Body:**
```json
{
  "supplierId": 2,
  "requisitionId": 5,
  "orderDate": "2025-10-10",
  "requiredDate": "2025-10-25",
  "lineItems": [
    {
      "inventoryId": 10,
      "quantity": 500,
      "unitPrice": 115.00,
      "discountPercent": 2
    }
  ],
  "taxAmount": 5635.00,
  "discountAmount": 1150.00,
  "notes": "Order for Q4 inventory",
  "terms": "Net 45"
}
```

**Features:**
- ✅ Automatic order number (PO000001)
- ✅ Conversion from requisition
- ✅ Receive quantity tracking
- ✅ Invoice quantity tracking
- ✅ Links to GRNs and invoices

---

### 3. Goods Receipt Notes (`/api/procurement/grns`)

#### POST `/api/procurement/grns`
**Description:** Record receipt of goods from supplier

**Request Body:**
```json
{
  "supplierId": 2,
  "purchaseOrderId": 8,
  "receiptDate": "2025-10-15",
  "warehouseName": "Main Warehouse",
  "lineItems": [
    {
      "inventoryId": 10,
      "purchaseOrderLineId": 20,
      "quantityReceived": 480,
      "notes": "20 units short"
    }
  ],
  "notes": "Partial delivery - balance to follow"
}
```

**Features:**
- ✅ Automatic GRN number (GRN000001)
- ✅ Links to purchase order
- ✅ Auto-updates PO received quantities
- ✅ Auto-updates PO status when fully received
- ✅ Warehouse assignment
- ✅ Status: completed (GRNs are immediately completed)

---

### 4. Purchase Invoices (`/api/procurement/invoices`)

#### POST `/api/procurement/invoices`
**Description:** Record supplier invoice

**Request Body:**
```json
{
  "supplierId": 2,
  "purchaseOrderId": 8,
  "invoiceDate": "2025-10-15",
  "dueDate": "2025-11-29",
  "lineItems": [
    {
      "inventoryId": 10,
      "purchaseOrderLineId": 20,
      "quantity": 480,
      "unitPrice": 115.00,
      "discountPercent": 2
    }
  ],
  "taxAmount": 5407.20,
  "discountAmount": 1104.00
}
```

**Features:**
- ✅ Automatic invoice number (PINV000001)
- ✅ Links to purchase order
- ✅ Auto-updates PO invoiced quantities
- ✅ Payment tracking
- ✅ Balance management

---

### 5. Supplier Payments (`/api/procurement/payments`)

#### POST `/api/procurement/payments`
**Description:** Record payment to supplier

**Request Body:**
```json
{
  "supplierId": 2,
  "invoiceId": 3,
  "paymentDate": "2025-10-20",
  "paymentMethod": "bank_transfer",
  "amount": 30000.00,
  "reference": "CHK789012",
  "notes": "Payment for Invoice PINV000003"
}
```

**Features:**
- ✅ Automatic payment number (SPAY000001)
- ✅ Auto-updates invoice balances
- ✅ Auto-updates payment status
- ✅ Supports advance payments
- ✅ Balance validation

---

## 🔄 Business Workflows

### Sales Cycle
1. **Quotation** → Customer inquiry/RFQ
2. **Sales Order** → Quotation accepted, order placed
3. **Delivery Tracking** → Update quantities delivered
4. **Sales Invoice** → Bill customer for delivered goods
5. **Customer Payment** → Receive payment, update balances

### Procurement Cycle
1. **Purchase Requisition** → Request to purchase items
2. **Approval** → Manager approves requisition
3. **Purchase Order** → Send order to supplier
4. **Goods Receipt** → Receive items from supplier
5. **Purchase Invoice** → Supplier invoice received
6. **Supplier Payment** → Pay supplier

---

## 🔒 Security & Validation

### Authentication
- All endpoints require valid session
- Uses `getSession()` from auth library

### Authorization
- **Delete operations**: Admin only
- **Approval operations**: Authorized users only
- **Modify operations**: Validation for linked documents

### Business Rules
- ✅ Cannot edit documents with linked children (e.g., paid invoices)
- ✅ Cannot delete documents with dependencies
- ✅ Payment amounts validated against invoice balances
- ✅ Quantity tracking prevents over-invoicing
- ✅ Status transitions enforced
- ✅ Automatic number generation prevents duplicates

### Data Validation
- Required fields validation
- Existence checks (customers, suppliers, inventory items)
- Amount calculations with decimals
- Date validation
- Enum validation for status and payment methods

---

## 📊 Response Formats

### Success Response
```json
{
  "success": true,
  "quotation": { /* full object with relations */ },
  "message": "Sales quotation created successfully"
}
```

### Error Response
```json
{
  "error": "Customer not found"
}
```

### List Response
```json
{
  "quotations": [ /* array of objects */ ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalCount": 125,
    "totalPages": 13
  }
}
```

---

## 🎯 Next Steps

1. **UI Development**: Create React components and pages
2. **Navigation**: Add menu items and privilege configuration
3. **Testing**: API endpoint testing with real data
4. **Documentation**: User guides and workflows
5. **Reports**: Generate reports for sales and procurement analysis

---

## 📝 Document Numbering

| Module | Prefix | Example |
|--------|--------|---------|
| Sales Quotation | QT | QT000001 |
| Sales Order | SO | SO000001 |
| Sales Invoice | INV | INV000001 |
| Customer Payment | PAY | PAY000001 |
| Purchase Requisition | PR | PR000001 |
| Purchase Order | PO | PO000001 |
| Goods Receipt Note | GRN | GRN000001 |
| Purchase Invoice | PINV | PINV000001 |
| Supplier Payment | SPAY | SPAY000001 |

All numbers are 6 digits, zero-padded, auto-incrementing.

---

## 🎨 Status Enums

### DocumentStatus
- `draft` - Initial state
- `sent` - Sent to customer/supplier
- `confirmed` - Order confirmed
- `approved` - Requisition approved
- `rejected` - Requisition rejected
- `cancelled` - Document cancelled
- `completed` - Fully completed
- `partially_completed` - Partial completion
- `pending` - Awaiting action
- `overdue` - Past due date

### PaymentStatus
- `pending` - No payment yet
- `partial` - Partially paid
- `paid` - Fully paid
- `overdue` - Payment overdue
- `cancelled` - Payment cancelled

### PaymentMethod
- `cash`
- `check`
- `bank_transfer`
- `credit_card`
- `online_payment`
- `mobile_payment`

---

**Implementation Date:** October 10, 2025  
**Status:** ✅ Complete - All APIs functional  
**Test Coverage:** Ready for integration testing
