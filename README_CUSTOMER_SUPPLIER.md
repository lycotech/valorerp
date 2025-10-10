# Customer and Supplier Management Module

## 🎯 Overview

The Customer and Supplier Management module is the foundation for your ERP system's financial and procurement capabilities. This module allows you to maintain comprehensive databases of customers and suppliers, which will later integrate with sales orders, purchase orders, invoicing, and payments.

## ✨ Features

### Customer Management
- **Complete Customer Database**: Store detailed customer information including contact details, addresses, and business information
- **Credit Management**: Track credit limits for each customer
- **Payment Terms**: Define payment terms (Net 30, Net 60, etc.)
- **Tax Information**: Store tax IDs/VAT numbers for compliance
- **Status Management**: Active/Inactive customer status
- **Search & Filter**: Fast search by customer code, name, email, or phone
- **CRUD Operations**: Full Create, Read, Update, Delete functionality

### Supplier Management
- **Complete Supplier Database**: Store detailed supplier information
- **Banking Details**: Store bank information for payments
- **Payment Terms**: Define supplier payment terms
- **Tax Information**: Store supplier tax IDs for compliance
- **Status Management**: Active/Inactive supplier status
- **Search & Filter**: Fast search by supplier code, name, email, or phone
- **CRUD Operations**: Full Create, Read, Update, Delete functionality

## 📊 Database Schema

### Customer Table
```typescript
Customer {
  id              Int       // Auto-increment primary key
  customerCode    String    // Unique customer code (e.g., "CUST001")
  customerName    String    // Customer/Company name
  contactPerson   String?   // Primary contact person
  email           String?   // Contact email
  phone           String?   // Contact phone
  address         String?   // Street address
  city            String?   // City
  state           String?   // State/Province
  country         String?   // Country
  postalCode      String?   // Postal/ZIP code
  taxId           String?   // Tax ID / VAT Number
  creditLimit     Decimal?  // Credit limit amount
  paymentTerms    String?   // Payment terms (e.g., "Net 30")
  notes           String?   // Additional notes
  isActive        Boolean   // Active status (default: true)
  createdAt       DateTime  // Creation timestamp
  updatedAt       DateTime  // Last update timestamp
}
```

### Supplier Table
```typescript
Supplier {
  id              Int       // Auto-increment primary key
  supplierCode    String    // Unique supplier code (e.g., "SUP001")
  supplierName    String    // Supplier/Company name
  contactPerson   String?   // Primary contact person
  email           String?   // Contact email
  phone           String?   // Contact phone
  address         String?   // Street address
  city            String?   // City
  state           String?   // State/Province
  country         String?   // Country
  postalCode      String?   // Postal/ZIP code
  taxId           String?   // Tax ID / VAT Number
  paymentTerms    String?   // Payment terms
  bankName        String?   // Bank name for payments
  bankAccount     String?   // Bank account number
  notes           String?   // Additional notes
  isActive        Boolean   // Active status (default: true)
  createdAt       DateTime  // Creation timestamp
  updatedAt       DateTime  // Last update timestamp
}
```

## 🔌 API Endpoints

### Customer Endpoints

#### `GET /api/customers`
List all customers with pagination and search.

**Query Parameters:**
- `search` (optional): Search by code, name, email, or phone
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)

**Response:**
```json
{
  "customers": [...],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 50,
    "totalPages": 2
  }
}
```

#### `POST /api/customers`
Create a new customer.

**Request Body:**
```json
{
  "customerCode": "CUST001",
  "customerName": "ABC Corporation",
  "contactPerson": "John Doe",
  "email": "john@abc.com",
  "phone": "+1 234 567 8900",
  "address": "123 Main St",
  "city": "New York",
  "state": "NY",
  "country": "United States",
  "postalCode": "10001",
  "taxId": "123-45-6789",
  "creditLimit": "10000.00",
  "paymentTerms": "Net 30",
  "notes": "Premium customer",
  "isActive": true
}
```

#### `GET /api/customers/[id]`
Get a single customer by ID.

#### `PATCH /api/customers/[id]`
Update a customer.

#### `DELETE /api/customers/[id]`
Soft delete a customer (sets `isActive` to false). **Admin only.**

---

### Supplier Endpoints

#### `GET /api/suppliers`
List all suppliers with pagination and search.

**Query Parameters:**
- `search` (optional): Search by code, name, email, or phone
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)

**Response:**
```json
{
  "suppliers": [...],
  "pagination": {
    "total": 50,
    "page": 1,
    "limit": 50,
    "totalPages": 1
  }
}
```

#### `POST /api/suppliers`
Create a new supplier.

**Request Body:**
```json
{
  "supplierCode": "SUP001",
  "supplierName": "XYZ Supplies Ltd",
  "contactPerson": "Jane Smith",
  "email": "jane@xyz.com",
  "phone": "+1 234 567 8901",
  "address": "456 Industrial Blvd",
  "city": "Los Angeles",
  "state": "CA",
  "country": "United States",
  "postalCode": "90001",
  "taxId": "987-65-4321",
  "paymentTerms": "Net 30",
  "bankName": "First National Bank",
  "bankAccount": "1234567890",
  "notes": "Preferred supplier",
  "isActive": true
}
```

#### `GET /api/suppliers/[id]`
Get a single supplier by ID.

#### `PATCH /api/suppliers/[id]`
Update a supplier.

#### `DELETE /api/suppliers/[id]`
Soft delete a supplier (sets `isActive` to false). **Admin only.**

---

## 🖥️ User Interface

### Customer Page (`/dashboard/customers`)
- **Table View**: Displays all customers with key information
- **Search Bar**: Real-time search across multiple fields
- **Add Button**: Opens modal to create new customer
- **Action Buttons**: 
  - 👁️ View: Show full customer details
  - ✏️ Edit: Open edit modal
  - 🗑️ Delete: Soft delete customer (admin only)

### Supplier Page (`/dashboard/suppliers`)
- **Table View**: Displays all suppliers with key information
- **Search Bar**: Real-time search across multiple fields
- **Add Button**: Opens modal to create new supplier
- **Action Buttons**:
  - 👁️ View: Show full supplier details
  - ✏️ Edit: Open edit modal
  - 🗑️ Delete: Soft delete supplier (admin only)

### Add/Edit Modal
Full-featured modal forms with:
- **Basic Information**: Code, name, contact person, email, phone
- **Address Information**: Full address fields
- **Business Information**: Tax ID, credit limit (customers), payment terms, bank details (suppliers)
- **Notes**: Free-form notes field
- **Active Status**: Toggle for active/inactive status
- **Validation**: Real-time validation with error messages

### View Details Modal
Read-only view showing all customer/supplier information in a clean, organized layout.

---

## 🔐 Access Control

### Menu Access
- **Admin**: Full access to Customers and Suppliers modules
- **Manager**: Full access to Customers and Suppliers modules
- **User**: No access by default (can be granted via user privileges)

### Operation Privileges
- **View**: All users with menu access can view
- **Create/Edit**: All users with menu access can create and edit
- **Delete**: Admin only (soft delete)

### How to Grant Access
1. Go to `/dashboard/users`
2. Edit a user
3. Under "Menu Permissions", enable "Customers" or "Suppliers"
4. Save changes

---

## 🚀 Getting Started

### 1. Database Migration
The database tables are already created. If you need to recreate:
```bash
npx prisma migrate dev --name add_customer_supplier_modules
```

### 2. Grant User Access
Run the privilege setup script:
```bash
npx tsx ./scripts/update-customer-supplier-privileges.ts
```

This grants access to:
- ✅ All admin users
- ✅ All manager users
- ❌ Regular users (grant manually)

### 3. Access the Modules
1. Login to your dashboard
2. Look for "Customers" and "Suppliers" in the sidebar
3. Click to access the modules

---

## 📝 Usage Examples

### Adding a Customer
1. Navigate to `/dashboard/customers`
2. Click "Add Customer" button
3. Fill in required fields (Customer Code, Customer Name)
4. Optionally fill in contact, address, and business information
5. Click "Create Customer"

### Searching for Customers
1. Use the search bar at the top
2. Type customer code, name, email, or phone
3. Results update in real-time

### Editing a Customer
1. Find the customer in the list
2. Click the Edit (✏️) icon
3. Modify fields as needed
4. Click "Update Customer"

### Viewing Customer Details
1. Find the customer in the list
2. Click the View (👁️) icon
3. Review all customer information
4. Click "Close" when done

---

## 🔄 Next Steps for ERP Expansion

Now that you have Customer and Supplier modules, the logical next steps are:

### Phase 2A: Sales Module (2-3 weeks)
1. **Sales Orders**
   - Link to customers
   - Select items from inventory
   - Calculate totals
   
2. **Sales Invoices**
   - Generate from sales orders
   - Link to accounting (future)
   - Track payment status

3. **Customer Payments**
   - Record payments received
   - Link to invoices
   - Outstanding balance tracking

### Phase 2B: Procurement Module (2-3 weeks)
1. **Purchase Orders**
   - Link to suppliers
   - Define items to purchase
   - Approval workflow
   
2. **Goods Receipt Notes (GRN)**
   - Link to your existing "Stock Receive"
   - Match with purchase orders
   
3. **Purchase Invoices**
   - Match with GRN
   - Link to accounting (future)
   - Track payment due

4. **Supplier Payments**
   - Record payments made
   - Link to purchase invoices
   - Outstanding payables tracking

### Phase 3: Financial Module (3-4 weeks)
1. **Chart of Accounts**
2. **General Ledger**
3. **Financial Reporting** (P&L, Balance Sheet)

---

## 🛠️ Technical Notes

### Code Structure
```
app/
  api/
    customers/           # Customer API routes
      route.ts          # GET, POST
      [id]/
        route.ts        # GET, PATCH, DELETE
    suppliers/          # Supplier API routes
      route.ts          # GET, POST
      [id]/
        route.ts        # GET, PATCH, DELETE
  dashboard/
    customers/
      page.tsx          # Customer list page with modals
    suppliers/
      page.tsx          # Supplier list page with modals

prisma/
  schema.prisma         # Database schema with Customer and Supplier models

scripts/
  update-customer-supplier-privileges.ts  # Setup script
```

### Key Technologies
- **Next.js 15**: App Router with API routes
- **Prisma**: ORM for database operations
- **TypeScript**: Type-safe code
- **Tailwind CSS**: Styling
- **React Hooks**: State management

### Performance Considerations
- Pagination implemented (50 items per page default)
- Search queries optimized with indexes
- Soft delete preserves data integrity
- Real-time validation reduces API calls

---

## 🐛 Troubleshooting

### Can't See Customers/Suppliers in Sidebar?
1. Check your user role (must be admin or manager)
2. Run privilege setup script: `npx tsx ./scripts/update-customer-supplier-privileges.ts`
3. Logout and login again

### "Customer code already exists" Error?
- Customer codes must be unique across all customers
- Try a different code or check if the customer already exists

### Can't Delete Customer/Supplier?
- Only admins can delete
- Deletion is "soft delete" - sets `isActive` to false
- Records are preserved in database

---

## 📚 Related Documentation
- [README_USER_PRIVILEGES.md](./README_USER_PRIVILEGES.md) - User privilege system
- [README_WAREHOUSE_MANAGEMENT.md](./README_WAREHOUSE_MANAGEMENT.md) - Warehouse system
- [README.md](./README.md) - Main system documentation

---

## ✅ Module Checklist

- ✅ Database schema created
- ✅ Migrations applied
- ✅ Customer API endpoints
- ✅ Supplier API endpoints
- ✅ Customer UI page
- ✅ Supplier UI page
- ✅ Navigation menu updated
- ✅ User privileges configured
- ✅ Search functionality
- ✅ CRUD operations
- ✅ Form validation
- ✅ Documentation

**Status**: ✅ **COMPLETE AND READY FOR PRODUCTION**

---

**Created**: October 10, 2025  
**Version**: 1.0.0  
**Module**: Customer & Supplier Management  
**Part of**: ValorERP System
