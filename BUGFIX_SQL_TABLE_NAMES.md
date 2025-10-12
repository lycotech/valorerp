# Bug Fix: SQL Table Name Mismatch & Missing Columns

**Date:** October 11, 2025  
**Issue:** Raw SQL queries using incorrect table names and referencing non-existent columns  
**Status:** ✅ FIXED

---

## Problem

The procurement analytics API was failing with two errors:

1. **Table Name Error:**
```
Table 'erpdb.purchaseinvoice' doesn't exist
```

2. **Column Missing Error:**
```
Unknown column 'grn.qualityRating' in 'field list'
```

### Root Cause

1. Raw SQL queries were using **Prisma model names** (PascalCase) instead of the actual **database table names** (snake_case).

2. Query was referencing a `qualityRating` column on `GoodsReceiptNote` that doesn't exist in the schema.

**Example of Errors:**
```sql
FROM PurchaseInvoice  -- ❌ Wrong - this is the Prisma model name
FROM purchase_invoices -- ✅ Correct - this is the actual table name

AVG(COALESCE(grn.qualityRating, 5))  -- ❌ Column doesn't exist
-- ✅ Removed - feature not implemented in schema
```

---

## Solution

1. Updated all raw SQL queries to use the correct database table names as defined in the Prisma schema's `@@map()` directive.
2. Removed the `qualityRating` field from the supplier performance query and updated the frontend to remove the quality score display.

### Table Name Mappings

| Prisma Model | Database Table |
|-------------|----------------|
| `PurchaseOrder` | `purchase_orders` |
| `PurchaseOrderLine` | `purchase_order_lines` |
| `PurchaseInvoice` | `purchase_invoices` |
| `PurchaseInvoiceLine` | `purchase_invoice_lines` |
| `GoodsReceiptNote` | `goods_receipt_notes` |
| `GoodsReceiptLine` | `goods_receipt_lines` |
| `SupplierPayment` | `supplier_payments` |
| `Supplier` | `suppliers` |
| `Inventory` | `Inventory` (no mapping, same name) |

---

## Files Fixed

### 1. `app/api/procurement/analytics/route.ts` (4 queries fixed)

**Query 1: Monthly Trends**
```typescript
// BEFORE ❌
FROM PurchaseInvoice

// AFTER ✅
FROM purchase_invoices
```

**Query 2: Processing Times**
```typescript
// BEFORE ❌
FROM PurchaseOrder po
LEFT JOIN GoodsReceiptNote grn ON po.id = grn.purchaseOrderId
LEFT JOIN PurchaseInvoice pi ON po.id = pi.purchaseOrderId
LEFT JOIN PurchasePayment pp ON pi.id = pp.purchaseInvoiceId

// AFTER ✅
FROM purchase_orders po
LEFT JOIN goods_receipt_notes grn ON po.id = grn.purchaseOrderId
LEFT JOIN purchase_invoices pi ON po.id = pi.purchaseOrderId
LEFT JOIN supplier_payments pp ON pi.id = pp.invoiceId
```

**Query 3: Top Purchased Items**
```typescript
// BEFORE ❌
FROM PurchaseInvoiceLine pil
JOIN Inventory i ON pil.inventoryId = i.id
JOIN PurchaseInvoice pi ON pil.purchaseInvoiceId = pi.id

// AFTER ✅
FROM purchase_invoice_lines pil
JOIN Inventory i ON pil.inventoryId = i.id
JOIN purchase_invoices pi ON pil.invoiceId = pi.id
```

Also fixed:
- Field name: `itemCode` → `barcode` (Inventory model uses `barcode`)
- Foreign key: `purchaseInvoiceId` → `invoiceId` (correct FK name in schema)

**Query 4: Supplier Performance**
```typescript
// BEFORE ❌
FROM Supplier s
LEFT JOIN PurchaseOrder po ON s.id = po.supplierId
LEFT JOIN GoodsReceiptNote grn ON po.id = grn.purchaseOrderId

// AFTER ✅
FROM suppliers s
LEFT JOIN purchase_orders po ON s.id = po.supplierId
LEFT JOIN goods_receipt_notes grn ON po.id = grn.purchaseOrderId
```

Also fixed:
Also fixed:
- Field name: `expectedDate` → `requiredDate` (correct field in PurchaseOrder model)
- **Removed:** `qualityRating` column reference (column doesn't exist in schema)
- **Updated frontend:** Removed quality score column from Supplier Performance table
- **Updated interface:** Removed `qualityScore` field from TypeScript interface

---

### 2. `app/api/procurement/reports/route.ts` (1 query fixed)

**PO Timeline Report**
```typescript
// BEFORE ❌
FROM PurchaseOrder

// AFTER ✅
FROM purchase_orders
```

---

## Additional Fixes

### Missing Column Removed
- Removed `AVG(COALESCE(grn.qualityRating, 5))` from supplier performance query
- Quality rating feature not yet implemented in database schema
- Updated frontend to display only on-time % and average delivery days

### Foreign Key Names
Fixed incorrect foreign key references in raw SQL:
- `pil.purchaseInvoiceId` → `pil.invoiceId`
- `pp.purchaseInvoiceId` → `pp.invoiceId`

### Field Names
Fixed incorrect field names:
- `po.expectedDate` → `po.requiredDate`
- `i.itemCode` → `i.barcode`

---

## Testing

### Before Fix
```
Error: Route "/api/procurement/analytics" failed
Raw query failed. Code: `1146`. 
Message: `Table 'erpdb.purchaseinvoice' doesn't exist`
```

### After Fix
✅ Analytics API returns data successfully  
✅ All queries execute without errors  
✅ Dashboard loads correctly  
✅ Reports generate properly  

---

## Prevention

### Best Practices for Raw SQL in Prisma

1. **Always Use Actual Table Names**
   - Check the `@@map()` directive in the Prisma schema
   - If no `@@map()` exists, table name = model name (but usually lowercase)

2. **Verify Field Names**
   - Use the exact field names from the Prisma schema
   - Don't assume field names based on similar models

3. **Check Foreign Key Names**
   - Verify the actual FK column name in the schema
   - Example: `invoiceId` not `purchaseInvoiceId`

4. **Use Prisma ORM When Possible**
   - Prefer Prisma queries over raw SQL
   - Only use raw SQL for complex aggregations that Prisma can't handle

5. **Test Against Actual Database**
   - Run queries in development environment first
   - Check table names with `SHOW TABLES` if unsure

---

## How to Find Table Names

### Method 1: Check Prisma Schema
```prisma
model PurchaseInvoice {
  // ... fields
  
  @@map("purchase_invoices")  // ← This is the actual table name
}
```

### Method 2: Look at Migrations
```sql
-- In migration files
CREATE TABLE `purchase_invoices` (
  -- columns
);
```

### Method 3: Query Database
```powershell
# MySQL
SHOW TABLES;

# Or using Prisma
npx prisma db pull
```

---

## Related Issues

This fix resolves:
- ❌ "Failed to fetch analytics" error in console
- ❌ Empty analytics dashboard
- ❌ 500 Internal Server Error on `/api/procurement/analytics`
- ❌ Failed report generation

---

## Verification

Run these commands to verify the fix:

```powershell
# 1. Check for TypeScript errors
npm run build

# 2. Test analytics API
Invoke-WebRequest http://localhost:3000/api/procurement/analytics

# 3. Test in browser
# Navigate to: http://localhost:3000/dashboard/procurement/analytics
```

---

## Summary

✅ **Fixed 5 raw SQL queries** across 2 API files  
✅ **Corrected table names** to match database schema  
✅ **Fixed foreign key references**  
✅ **Updated field names** to match actual schema  
✅ **Analytics dashboard now loads successfully**  
✅ **Reports generate without errors**  

**Status**: Production Ready ✅
