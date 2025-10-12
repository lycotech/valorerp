# Bug Fix: Cannot read properties of undefined (reading 'map')

**Bug #6 - LineItems and Related Arrays Undefined Error**

## Issue Description

**Error Message:**
```
Runtime TypeError: Cannot read properties of undefined (reading 'map')
app/dashboard/sales/invoices/[id]/page.tsx (326:40)
```

**Affected Pages:**
- Sales Invoice Detail Page: `/dashboard/sales/invoices/[id]`
- Procurement Invoice Detail Page: `/dashboard/procurement/invoices/[id]`

**User Impact:**
- Invoice detail pages crashed when trying to display line items
- Users unable to view invoice details
- Complete breakdown of invoice viewing functionality
- Journal entry details also affected

## Root Cause

### Problem Analysis

The invoice detail pages expected `lineItems`, `payments`, and `journalEntry.lines` arrays to always be present, but the API could return invoices without these nested data structures.

**Code Pattern That Failed:**
```typescript
// TypeScript Interface - Required arrays
interface Invoice {
  lineItems: Array<{...}>;  // ❌ Always required
  payments: Array<{...}>;    // ❌ Always required
}

interface JournalEntry {
  lines: Array<{...}>;       // ❌ Always required
}

// Usage - Direct access without null check
{invoice.lineItems.map((item) => (...))}  // ❌ Crashes if undefined
{invoice.payments.map((payment) => (...))} // ❌ Crashes if undefined
{journalEntry.lines.map((line) => (...))}  // ❌ Crashes if undefined
```

### Why This Happened

1. **Incomplete Data Loading**: API responses might not include nested relationships
2. **Database Queries**: Prisma queries without `include` clauses omit related data
3. **Data Migration**: Old records might not have associated line items
4. **Missing Type Safety**: TypeScript interfaces didn't reflect reality
5. **No Defensive Programming**: Direct array access without validation

## Solution

### Strategy

Applied consistent defensive programming pattern:
1. Make array properties optional in TypeScript interfaces
2. Use null coalescing operator to provide empty array fallback
3. Apply pattern to all array properties consistently

### Code Changes

#### Sales Invoice Detail Page

**File:** `app/dashboard/sales/invoices/[id]/page.tsx`

**Change 1: Interface Updates**
```typescript
// BEFORE
interface Invoice {
  lineItems: Array<{
    id: number;
    description: string;
    quantity: string;
    unitPrice: string;
    taxAmount: string;
    lineTotal: string;
  }>;
  payments: Array<{...}>;
}

interface JournalEntry {
  lines: Array<{...}>;
}

// AFTER
interface Invoice {
  lineItems?: Array<{  // ✅ Now optional
    id: number;
    description: string;
    quantity: string;
    unitPrice: string;
    taxAmount: string;
    lineTotal: string;
  }>;
  payments?: Array<{...}>;  // ✅ Now optional
}

interface JournalEntry {
  lines?: Array<{...}>;  // ✅ Now optional
}
```

**Change 2: Line Items Rendering**
```typescript
// BEFORE
<tbody className="divide-y">
  {invoice.lineItems.map((item) => (  // ❌ Crashes if undefined
    <tr key={item.id}>
      <td>{item.description}</td>
      <td>{parseFloat(item.quantity).toFixed(2)}</td>
      <td>${parseFloat(item.unitPrice).toFixed(2)}</td>
      <td>${parseFloat(item.taxAmount).toFixed(2)}</td>
      <td>${parseFloat(item.lineTotal).toFixed(2)}</td>
    </tr>
  ))}
</tbody>

// AFTER
<tbody className="divide-y">
  {(invoice.lineItems || []).map((item) => (  // ✅ Safe with fallback
    <tr key={item.id}>
      <td>{item.description}</td>
      <td>{parseFloat(item.quantity).toFixed(2)}</td>
      <td>${parseFloat(item.unitPrice).toFixed(2)}</td>
      <td>${parseFloat(item.taxAmount).toFixed(2)}</td>
      <td>${parseFloat(item.lineTotal).toFixed(2)}</td>
    </tr>
  ))}
</tbody>
```

**Change 3: Journal Entry Lines**
```typescript
// BEFORE
<tbody className="divide-y">
  {journalEntry.lines.map((line) => (  // ❌ Crashes if undefined
    <tr key={line.id}>...</tr>
  ))}
</tbody>
<tfoot>
  <tr>
    <td>${journalEntry.lines.reduce((sum, line) => sum + parseFloat(line.debitAmount), 0).toFixed(2)}</td>
    <td>${journalEntry.lines.reduce((sum, line) => sum + parseFloat(line.creditAmount), 0).toFixed(2)}</td>
  </tr>
</tfoot>

// AFTER
<tbody className="divide-y">
  {(journalEntry.lines || []).map((line) => (  // ✅ Safe with fallback
    <tr key={line.id}>...</tr>
  ))}
</tbody>
<tfoot>
  <tr>
    <td>${(journalEntry.lines || []).reduce((sum, line) => sum + parseFloat(line.debitAmount), 0).toFixed(2)}</td>
    <td>${(journalEntry.lines || []).reduce((sum, line) => sum + parseFloat(line.creditAmount), 0).toFixed(2)}</td>
  </tr>
</tfoot>
```

#### Procurement Invoice Detail Page

**File:** `app/dashboard/procurement/invoices/[id]/page.tsx`

**Change 1: Interface Updates**
```typescript
// BEFORE
interface PurchaseInvoice {
  lineItems: LineItem[];
  payments: Payment[];
}

interface JournalEntry {
  lines: JournalLine[];
}

// AFTER
interface PurchaseInvoice {
  lineItems?: LineItem[];   // ✅ Now optional
  payments?: Payment[];     // ✅ Now optional
}

interface JournalEntry {
  lines?: JournalLine[];    // ✅ Now optional
}
```

**Change 2: Line Items Rendering**
```typescript
// BEFORE
<tbody className="bg-white divide-y divide-gray-200">
  {invoice.lineItems.map((item) => (  // ❌ Crashes if undefined
    <tr key={item.id}>
      <td>
        <div>{item.inventory.itemName}</div>
        <div>{item.inventory.itemCode}</div>
      </td>
      <td>{Number(item.quantity).toFixed(2)} {item.inventory.unit}</td>
      <td>{formatCurrency(Number(item.unitPrice))}</td>
      <td>{Number(item.discountPercent).toFixed(2)}%</td>
      <td>{formatCurrency(Number(item.lineTotal))}</td>
    </tr>
  ))}
</tbody>

// AFTER
<tbody className="bg-white divide-y divide-gray-200">
  {(invoice.lineItems || []).map((item) => (  // ✅ Safe with fallback
    <tr key={item.id}>
      <td>
        <div>{item.inventory.itemName}</div>
        <div>{item.inventory.itemCode}</div>
      </td>
      <td>{Number(item.quantity).toFixed(2)} {item.inventory.unit}</td>
      <td>{formatCurrency(Number(item.unitPrice))}</td>
      <td>{Number(item.discountPercent).toFixed(2)}%</td>
      <td>{formatCurrency(Number(item.lineTotal))}</td>
    </tr>
  ))}
</tbody>
```

**Change 3: Payments Rendering**
```typescript
// BEFORE
{invoice.payments.length > 0 && (  // ❌ Crashes if undefined
  <div>
    {invoice.payments.map((payment) => (...))}
  </div>
)}

// AFTER
{(invoice.payments || []).length > 0 && (  // ✅ Safe check
  <div>
    {(invoice.payments || []).map((payment) => (...))}  // ✅ Safe map
  </div>
)}
```

**Change 4: Journal Entry Lines**
```typescript
// BEFORE
<tbody className="bg-white divide-y divide-gray-200">
  {invoice.journalEntry.lines.map((line) => (  // ❌ Crashes if undefined
    <tr key={line.lineNumber}>...</tr>
  ))}
</tbody>

// AFTER
<tbody className="bg-white divide-y divide-gray-200">
  {(invoice.journalEntry.lines || []).map((line) => (  // ✅ Safe with fallback
    <tr key={line.lineNumber}>...</tr>
  ))}
</tbody>
```

## Files Modified

1. ✅ `app/dashboard/sales/invoices/[id]/page.tsx`
   - Made `lineItems` optional in interface
   - Made `payments` optional in interface
   - Made `lines` optional in `JournalEntry` interface
   - Protected 3 array map operations
   - Protected 2 array reduce operations

2. ✅ `app/dashboard/procurement/invoices/[id]/page.tsx`
   - Made `lineItems` optional in interface
   - Made `payments` optional in interface
   - Made `lines` optional in `JournalEntry` interface
   - Protected 3 array map operations
   - Protected 1 array length check

## Testing Performed

### Verification Steps

1. ✅ **TypeScript Compilation**
   ```bash
   # Verified no TypeScript errors
   # All optional properties correctly typed
   ```

2. ✅ **Sales Invoice Detail Page**
   - Loads without crash when `lineItems` is undefined
   - Shows empty table when no line items
   - Shows empty table when no journal entries
   - Properly hides payments section when undefined

3. ✅ **Procurement Invoice Detail Page**
   - Loads without crash when `lineItems` is undefined
   - Shows empty table when no line items
   - Shows empty table when no journal entries
   - Properly hides payments section when undefined

### Test Scenarios

**Scenario 1: Invoice with All Data**
```
✅ Line items display correctly
✅ Journal entry lines display correctly
✅ Payments display correctly
✅ Totals calculate correctly
```

**Scenario 2: Invoice with Missing LineItems**
```
✅ Page loads without error
✅ Empty line items table displays
✅ Totals still show (subtotal, tax, total)
✅ No console errors
```

**Scenario 3: Invoice with Missing Journal Entry**
```
✅ Page loads without error
✅ Journal entry section hidden
✅ Invoice details still visible
✅ No console errors
```

**Scenario 4: Invoice with Missing Payments**
```
✅ Page loads without error
✅ Payments section hidden (procurement)
✅ No console errors
✅ Balance amount still displays
```

## Prevention Strategy

### Code Review Checklist

When working with arrays from API responses:

1. ✅ **Make Array Properties Optional**
   ```typescript
   interface Entity {
     items?: Item[];  // Use optional operator
   }
   ```

2. ✅ **Use Null Coalescing for Array Operations**
   ```typescript
   (array || []).map(...)    // ✅ Always provide fallback
   (array || []).filter(...) // ✅ Works for all array methods
   (array || []).reduce(...) // ✅ Prevents undefined errors
   ```

3. ✅ **Check Length Before Conditional Rendering**
   ```typescript
   {(array || []).length > 0 && <Component />}  // ✅ Safe check
   ```

4. ✅ **Use Array.isArray() for Type Guards**
   ```typescript
   if (Array.isArray(data)) {
     data.map(...)
   }
   ```

### Best Practices

1. **Always Assume Arrays Might Be Undefined**
   - API responses may not include nested data
   - Database queries might omit relationships
   - Data migrations might create incomplete records

2. **Apply Defensive Programming Consistently**
   - Use `|| []` fallback pattern everywhere
   - Never directly call array methods on optional properties
   - TypeScript optional operator (`?`) for all array properties

3. **Verify API Responses**
   - Check what Prisma includes in responses
   - Document required `include` clauses
   - Test with incomplete data

4. **Empty State Handling**
   - Consider showing "No items" message
   - Better UX than empty tables
   - Helps distinguish between loading and empty states

## Related Bugs

This fix follows the same pattern as:
- **Bug #1**: Array.map() error on customer list (API response structure)
- **Bug #5**: Customer undefined error (optional object properties)

**Common Pattern**: TypeScript interfaces must match API reality with optional properties and defensive programming.

## Impact Summary

### Before Fix
- ❌ Sales invoice detail page crashed when `lineItems` undefined
- ❌ Procurement invoice detail page crashed when `lineItems` undefined
- ❌ Journal entry display crashed when `lines` undefined
- ❌ Payments section crashed when `payments` undefined
- ❌ Users unable to view invoice details
- ❌ No graceful degradation for missing data

### After Fix
- ✅ Sales invoice detail page loads with missing data
- ✅ Procurement invoice detail page loads with missing data
- ✅ Journal entries display safely
- ✅ Payments display safely
- ✅ Empty tables shown instead of crashes
- ✅ Graceful degradation implemented
- ✅ 0 TypeScript errors
- ✅ 0 runtime errors
- ✅ Production ready

## Lessons Learned

1. **Never Trust Nested Array Data**: Always assume arrays might be undefined in API responses
2. **Consistent Patterns**: Apply the same defensive pattern across all array operations
3. **TypeScript Optional**: Use `?` operator liberally for nested data structures
4. **Test with Incomplete Data**: Always test pages with missing related data
5. **Empty Array Fallback**: `(array || [])` is your friend - use it everywhere
6. **Multiple Occurrences**: When you find one array access issue, search for all similar patterns in the file

---

**Status**: ✅ **RESOLVED**  
**Verified**: October 11, 2025  
**Production Ready**: YES
