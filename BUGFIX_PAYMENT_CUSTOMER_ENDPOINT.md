# Bug Fix: Failed to fetch customers (Wrong API Endpoint)

## Issue
**Error:** `Failed to fetch customers`  
**Location:** `app/dashboard/payments/new/page.tsx` (line 81)  
**Date Fixed:** October 11, 2025

## Root Cause

The payment form page was trying to fetch customers from an incorrect API endpoint:
```typescript
const response = await fetch('/api/sales/customers'); // ❌ Wrong endpoint
```

This endpoint does not exist. The correct endpoint is:
```typescript
const response = await fetch('/api/customers'); // ✅ Correct endpoint
```

## Solution

### Changed in: `app/dashboard/payments/new/page.tsx`

**Before (Broken):**
```typescript
const fetchCustomers = async () => {
  try {
    const response = await fetch('/api/sales/customers'); // ❌ Does not exist
    if (!response.ok) throw new Error('Failed to fetch customers');
    const data = await response.json();
    setCustomers(data.customers || []);
  } catch (err: any) {
    console.error('Error fetching customers:', err);
  }
};
```

**After (Fixed):**
```typescript
const fetchCustomers = async () => {
  try {
    const response = await fetch('/api/customers'); // ✅ Correct endpoint
    if (!response.ok) throw new Error('Failed to fetch customers');
    const data = await response.json();
    setCustomers(data.customers || []);
  } catch (err: any) {
    console.error('Error fetching customers:', err);
  }
};
```

## API Endpoint Reference

### Correct Endpoints:

| Resource | Correct Endpoint | Response Format |
|----------|-----------------|-----------------|
| Customers | `/api/customers` | `{ customers: [], pagination: {} }` |
| Suppliers | `/api/suppliers` | `{ suppliers: [], pagination: {} }` |
| Suppliers (alt) | `/api/procurement/suppliers` | `{ suppliers: [], pagination: {} }` |
| Sales Invoices | `/api/sales/invoices` | `{ invoices: [], pagination: {} }` |
| Purchase Invoices | `/api/procurement/invoices` | `{ invoices: [], pagination: {} }` |
| Purchase Orders | `/api/procurement/orders` | `{ orders: [], pagination: {} }` |
| Goods Receipt Notes | `/api/procurement/grns` | `{ grns: [], pagination: {} }` |

### Non-Existent Endpoints:
- ❌ `/api/sales/customers` (does not exist)
- ❌ `/api/sales/suppliers` (does not exist)

## Files Changed

### Fixed:
1. ✅ `app/dashboard/payments/new/page.tsx` - Changed `/api/sales/customers` → `/api/customers`

### Verified Correct:
- ✅ All other files are using correct endpoints
- ✅ No other instances of `/api/sales/customers` found
- ✅ No instances of `/api/sales/suppliers` found

## Testing

### Verification Steps:
1. Navigate to `/dashboard/payments/new`
2. Verify the customer dropdown loads without errors
3. Check browser console for no fetch errors
4. Select a customer from the dropdown
5. Verify customer invoices load correctly

### Expected Result:
- ✅ Customer list loads successfully
- ✅ Dropdown populates with customers
- ✅ No "Failed to fetch customers" error
- ✅ Customer selection works correctly

## Related Issues

This fix is part of a series of API-related fixes:

1. **Previous Fix:** `filteredCustomers.map is not a function`
   - Fixed customers and invoices list pages to properly handle API response structure
   - Changed from using `data` directly to extracting `data.customers` or `data.invoices`

2. **Current Fix:** Wrong API endpoint
   - Fixed payment form to use correct `/api/customers` endpoint
   - Removed non-existent `/api/sales/customers` reference

## API Structure Note

The ERP system has the following API structure:

```
/api/
├── customers/              # Customer management
├── suppliers/              # Supplier management
├── sales/
│   ├── invoices/          # Sales invoices
│   └── payments/          # Customer payments
└── procurement/
    ├── suppliers/         # Supplier management (duplicate)
    ├── orders/            # Purchase orders
    ├── grns/              # Goods receipt notes
    ├── invoices/          # Purchase invoices
    └── payments/          # Supplier payments
```

**Note:** There are two supplier endpoints (`/api/suppliers` and `/api/procurement/suppliers`) that return the same data format. Both are valid and can be used interchangeably.

## Prevention

To prevent similar issues:

1. **Use constants for API endpoints:**
   ```typescript
   // lib/api-endpoints.ts
   export const API_ENDPOINTS = {
     customers: '/api/customers',
     suppliers: '/api/suppliers',
     salesInvoices: '/api/sales/invoices',
     // etc...
   };
   ```

2. **Check existing API structure** before creating new endpoints

3. **Use TypeScript** to define API response types

4. **Add API documentation** for all endpoints

5. **Test API endpoints** before using them in components

## Status

✅ **RESOLVED**
- Incorrect endpoint identified
- Correct endpoint applied
- 0 TypeScript errors
- Payment form will now load customers correctly
- Ready for production

---

**Last Updated:** October 11, 2025  
**Fixed By:** GitHub Copilot  
**Status:** ✅ Complete
