# 🎯 Quick Reference: Pages Using Base Currency

**Last Updated:** October 12, 2025

---

## ✅ **PAGES WITH BASE CURRENCY (5 PAGES)**

### **Sales Module**
1. ✅ **Sales Dashboard** (`/dashboard/sales`)
   - Total Revenue
   - Recent invoices

2. ✅ **Customer Management** (`/dashboard/sales/customers`)
   - Credit Limit
   - Outstanding Balance

3. ✅ **Sales Invoices List** (`/dashboard/sales/invoices`)
   - Invoice amounts
   - Totals summary

4. ✅ **Sales Invoice Form** (`/dashboard/sales/invoices/new`)
   - Line item totals
   - Tax amounts
   - Invoice totals

### **Procurement Module**
5. ✅ **Procurement Analytics** (`/dashboard/procurement/analytics`)
   - All KPI cards
   - All charts
   - All supplier metrics

---

## ⚠️ **PAGES STILL USING HARDCODED $ (Remaining)**

### **Sales Module**
- [ ] Sales Quotations (`/dashboard/sales/quotations`)
- [ ] Sales Orders (`/dashboard/sales/orders`)
- [ ] Customer Payments (`/dashboard/sales/payments`)
- [ ] Payment Allocation
- [ ] Sales Reports

### **Procurement Module**
- [ ] Purchase Orders (`/dashboard/procurement/orders`)
- [ ] Purchase Invoices (`/dashboard/procurement/invoices`)
- [ ] Purchase Requisitions
- [ ] Goods Receipt Notes (GRN)
- [ ] Supplier Management (`/dashboard/suppliers`)
- [ ] Supplier Payments
- [ ] Procurement Reports

### **Financial/Accounting**
- [ ] Chart of Accounts
- [ ] Journal Entries
- [ ] General Ledger
- [ ] Trial Balance Report
- [ ] Balance Sheet
- [ ] Income Statement
- [ ] Cash Flow Statement
- [ ] Account Ledger

### **Main Dashboard**
- [ ] Main Dashboard KPIs (`/dashboard`)
- [ ] Inventory Dashboard

### **Reports**
- [ ] All report pages
- [ ] Invoice Aging Report
- [ ] Customer Statements
- [ ] Supplier Statements

---

## 🚀 **HOW TO ADD BASE CURRENCY TO ANY PAGE**

### **Step 1: Copy-Paste This Code Block**
```typescript
// Add interface
interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

// Add state
const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
  code: 'USD',
  symbol: '$',
  name: 'US Dollar'
});

// Add useEffect
useEffect(() => {
  fetchBaseCurrency();
  // ... your other fetches
}, []);

// Add fetch function
const fetchBaseCurrency = async () => {
  try {
    const response = await fetch('/api/currencies?isBaseCurrency=true');
    if (response.ok) {
      const data = await response.json();
      if (data.currencies && data.currencies.length > 0) {
        const base = data.currencies[0];
        setBaseCurrency({
          code: base.code,
          symbol: base.symbol,
          name: base.name
        });
      }
    }
  } catch (error) {
    console.error('Error fetching base currency:', error);
  }
};
```

### **Step 2: Find and Replace**
Search for: `$`  
Replace with: `{baseCurrency.symbol}`

### **Step 3: Test**
1. Save file
2. Check for TypeScript errors
3. Refresh page
4. Verify currency displays correctly

**Time Required:** 5-10 minutes per page

---

## 📋 **PRIORITY ORDER FOR REMAINING PAGES**

### **HIGH PRIORITY (User-facing, frequently used)**
1. Main Dashboard KPIs
2. Purchase Orders
3. Purchase Invoices
4. Supplier Management
5. Sales Quotations
6. Sales Orders

### **MEDIUM PRIORITY (Reports)**
7. Invoice Aging Report
8. Customer/Supplier Statements
9. Financial Reports (Trial Balance, P&L, Balance Sheet)
10. Inventory Reports

### **LOW PRIORITY (Admin/Advanced)**
11. Chart of Accounts
12. Journal Entries
13. General Ledger
14. Payment Allocation

---

## ✅ **VERIFICATION CHECKLIST**

After updating any page, verify:
- [ ] No TypeScript errors (`npx tsc --noEmit`)
- [ ] Page loads without errors
- [ ] Currency symbol displays correctly
- [ ] Amounts format properly
- [ ] Currency changes when base currency changes

---

## 🎯 **ESTIMATED COMPLETION**

| Priority | Pages | Time | Status |
|----------|-------|------|--------|
| **Completed** | 5 pages | ~2 hours | ✅ **DONE** |
| **High** | 6 pages | ~1 hour | ⏳ Pending |
| **Medium** | 5 pages | ~45 mins | ⏳ Pending |
| **Low** | 4 pages | ~30 mins | ⏳ Pending |
| **TOTAL** | **20 pages** | **~4.5 hours** | **25% Complete** |

---

## 💡 **TIPS**

1. **Start with high-traffic pages** (Dashboard, Purchase Orders, Invoices)
2. **Use Find & Replace carefully** - Make sure you're only replacing currency symbols, not template literals
3. **Test immediately after each change** - Don't update 5 pages at once
4. **Pattern is identical** - Just copy-paste from any completed page
5. **Check for formatCurrency functions** - Some pages may have utility functions that need updating

---

## 📞 **SUPPORT**

If a page is not working after update:
1. Check browser console for errors
2. Verify API endpoint returns data: `/api/currencies?isBaseCurrency=true`
3. Ensure useState and useEffect are properly imported
4. Verify fetchBaseCurrency is called in useEffect
5. Check that baseCurrency.symbol is used (not hardcoded $)

---

**Quick Stats:**
- ✅ **5 pages complete**
- ⏳ **~15 pages remaining**
- 🎯 **25% coverage**
- ⏱️ **~2.5 hours to 100%**

Let's get to 100%! 🚀
