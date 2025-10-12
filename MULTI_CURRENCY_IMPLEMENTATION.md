# Multi-Currency Support Implementation Plan

**Start Date:** October 11, 2025  
**Estimated Duration:** 1 week  
**Priority:** HIGH  
**Status:** 🚀 IN PROGRESS

---

## 📋 Implementation Overview

### Phase 1: Database Schema (Day 1)
- [ ] Currency master table
- [ ] Exchange rate table with historical tracking
- [ ] Update existing tables to support multi-currency
- [ ] Create migrations

### Phase 2: Backend APIs (Day 2-3)
- [ ] Currency CRUD APIs
- [ ] Exchange rate APIs
- [ ] Currency conversion utilities
- [ ] Update transaction APIs to handle currency

### Phase 3: Frontend Pages (Day 4-5)
- [ ] Currency management page
- [ ] Exchange rate management page
- [ ] Currency selector components
- [ ] Update transaction forms

### Phase 4: Reports & Integration (Day 6-7)
- [ ] Multi-currency reports
- [ ] Currency conversion in financial reports
- [ ] Base currency vs transaction currency
- [ ] Testing & validation

---

## 🗄️ Database Schema Design

### 1. Currency Table
```prisma
model Currency {
  id              Int       @id @default(autoincrement())
  code            String    @unique @db.VarChar(3)  // USD, EUR, GBP
  name            String    @db.VarChar(100)        // US Dollar
  symbol          String    @db.VarChar(10)         // $
  decimalPlaces   Int       @default(2)
  isActive        Boolean   @default(true)
  isBaseCurrency  Boolean   @default(false)         // Only one can be true
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### 2. Exchange Rate Table
```prisma
model ExchangeRate {
  id              Int       @id @default(autoincrement())
  fromCurrencyId  Int
  toCurrencyId    Int
  rate            Decimal   @db.Decimal(18, 6)
  effectiveDate   DateTime
  source          String?   @db.VarChar(50)  // Manual, API, Bank
  createdBy       Int
  createdAt       DateTime  @default(now())
  
  fromCurrency    Currency  @relation("FromCurrency", fields: [fromCurrencyId], references: [id])
  toCurrency      Currency  @relation("ToCurrency", fields: [toCurrencyId], references: [id])
  creator         User      @relation(fields: [createdBy], references: [id])
  
  @@index([fromCurrencyId, toCurrencyId, effectiveDate])
  @@index([effectiveDate])
}
```

### 3. Updated Transaction Tables
Add currency fields to:
- SalesInvoice
- PurchaseInvoice
- JournalEntry
- Payment tables
- CustomerPayment
- SupplierPayment

Fields to add:
- `currencyId` (foreign key)
- `exchangeRate` (rate at transaction time)
- `amountInBaseCurrency` (converted amount)

---

## 🔧 Backend Implementation

### Utility Functions Needed:

1. **Currency Converter**
```typescript
// lib/currency-utils.ts
export async function convertCurrency(
  amount: number,
  fromCurrencyId: number,
  toCurrencyId: number,
  date?: Date
): Promise<number>

export async function getExchangeRate(
  fromCurrencyId: number,
  toCurrencyId: number,
  date?: Date
): Promise<number>

export async function getBaseCurrency(): Promise<Currency>
```

2. **API Endpoints**
```
/api/currencies
  GET    - List all currencies
  POST   - Create currency
  PUT    - Update currency
  DELETE - Deactivate currency

/api/exchange-rates
  GET    - List rates with filters
  POST   - Add new rate
  PUT    - Update rate
  DELETE - Delete rate

/api/currencies/convert
  POST   - Convert amount between currencies
```

---

## 🎨 Frontend Implementation

### Pages to Create:

1. **Currency Management**
   - `/dashboard/settings/currencies/page.tsx`
   - List all currencies
   - Add/Edit currency
   - Set base currency
   - Activate/Deactivate

2. **Exchange Rate Management**
   - `/dashboard/settings/exchange-rates/page.tsx`
   - View rates table
   - Add rates manually
   - Import from API (future)
   - Historical rate chart

### Components to Create:

1. **Currency Selector**
   - Dropdown with currency search
   - Shows symbol + code
   - Used in all transaction forms

2. **Currency Display**
   - Format amount with correct symbol
   - Show both transaction and base currency

3. **Exchange Rate Widget**
   - Quick rate lookup
   - Mini converter

---

## 📊 Integration Points

### Modules to Update:

1. **Sales Module**
   - Sales invoices in foreign currency
   - Customer payments with exchange rates
   - Show base currency equivalent
   - AR aging in multiple currencies

2. **Procurement Module**
   - Purchase orders in supplier currency
   - Supplier payments with exchange rates
   - Show base currency equivalent
   - AP aging in multiple currencies

3. **Financial Module**
   - Journal entries with currency
   - Multi-currency accounts
   - Financial reports with currency conversion
   - Realized/unrealized FX gains/losses

4. **Reports**
   - All reports show base currency
   - Option to view in original currency
   - Currency conversion notes
   - Exchange rate used display

---

## ✅ Testing Checklist

- [ ] Create multiple currencies
- [ ] Set base currency (USD)
- [ ] Add exchange rates
- [ ] Create sales invoice in EUR
- [ ] Verify conversion to base currency
- [ ] Create purchase invoice in GBP
- [ ] Process payment in foreign currency
- [ ] Check financial reports show correct conversions
- [ ] Test with date-specific exchange rates
- [ ] Test account balance in multiple currencies

---

## 🎯 Success Criteria

1. ✅ Multiple currencies can be managed
2. ✅ Exchange rates can be set and tracked historically
3. ✅ All transactions support currency selection
4. ✅ Amounts automatically convert to base currency
5. ✅ Reports show multi-currency data correctly
6. ✅ No breaking changes to existing data
7. ✅ Clean UI/UX for currency selection

---

## 📝 Implementation Notes

### Default Behavior:
- If no currency selected, use base currency
- If no exchange rate found, use 1.0 (with warning)
- All financial reports default to base currency
- Original transaction currency always preserved

### Future Enhancements:
- API integration for auto exchange rates
- Cryptocurrency support
- Automatic rate updates
- FX gain/loss calculation
- Multi-currency bank reconciliation

---

## 🚀 Let's Start!

**First Step:** Create database schema and migrations
**Current Status:** Ready to begin implementation
