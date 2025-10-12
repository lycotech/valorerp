# Multi-Currency Support - Quick Start Guide

**Version:** 1.0  
**Status:** 🚧 Under Development  
**Target Release:** October 2025

---

## 🎯 Overview

ValorERP now supports multi-currency transactions, allowing you to:
- Maintain accounts in multiple currencies
- Record transactions in foreign currencies
- Track exchange rates historically
- Generate reports in base currency
- Handle foreign exchange gains/losses

---

## 🚀 Quick Setup (5 Minutes)

### Step 1: Set Your Base Currency
1. Go to **Settings → Currencies**
2. Create your primary currency (e.g., USD)
3. Mark it as "Base Currency"
4. All other currencies will convert to this

### Step 2: Add Foreign Currencies
1. Click **"Add Currency"**
2. Enter:
   - Code: ISO 4217 code (EUR, GBP, JPY, etc.)
   - Name: Full name (Euro, British Pound, etc.)
   - Symbol: €, £, ¥, etc.
   - Decimal Places: Usually 2
3. Save

### Step 3: Set Exchange Rates
1. Go to **Settings → Exchange Rates**
2. Click **"Add Rate"**
3. Select currencies (From → To)
4. Enter rate (e.g., 1 USD = 0.92 EUR)
5. Set effective date
6. Save

---

## 💼 Common Use Cases

### Use Case 1: Invoice International Customer

**Scenario:** You're in USA (USD), customer is in Europe (EUR)

1. Create Sales Invoice
2. Select Currency: **EUR**
3. Enter amounts in EUR
4. System automatically:
   - Looks up exchange rate for invoice date
   - Converts to USD for accounting
   - Stores both amounts

**Invoice shows:**
- Total: €1,000.00 EUR
- Base Currency: $1,086.96 USD (at rate 1.08696)

### Use Case 2: Pay Foreign Supplier

**Scenario:** Purchasing from UK supplier in GBP

1. Create Purchase Invoice in **GBP**
2. When making payment:
   - Select Currency: GBP
   - Enter payment amount
   - System converts to base currency
3. If exchange rate changed:
   - System calculates FX gain/loss
   - Posts to FX account automatically

### Use Case 3: Multi-Currency Reports

**Balance Sheet:**
- All foreign currency amounts
- Converted to base currency
- Shows rate used for conversion
- Grouped by currency

**Profit & Loss:**
- Revenue/Expenses in original currency
- Base currency totals
- FX gains/losses in separate line

---

## 📋 Exchange Rate Management

### Manual Entry
```
From: USD
To: EUR
Rate: 0.92
Date: 2025-10-11
Source: Manual
```

### Rate Lookup Logic
System finds rate by:
1. Exact date match
2. Most recent rate before date
3. If no rate found: Shows warning

### Historical Rates
- All rates stored with date
- Can backdate corrections
- Old transactions use original rate
- Reports can revalue at current rate

---

## 🎨 User Interface Features

### Currency Selector
```
┌──────────────────────────┐
│ Currency: [USD ▼]        │
│   USD - US Dollar ($)    │
│   EUR - Euro (€)         │
│   GBP - British Pound (£)│
│   JPY - Japanese Yen (¥) │
└──────────────────────────┘
```

### Amount Display
```
Original:     €1,000.00 EUR
Base:        $1,086.96 USD
Rate:            1.08696
Date:        2025-10-11
```

### Report Options
```
☐ Show in original currency
☑ Show in base currency
☐ Show both
```

---

## 💡 Best Practices

### 1. Exchange Rate Updates
- Update rates daily for active currencies
- Use reliable source (bank, central bank, API)
- Document rate source
- Set effective date carefully

### 2. Transaction Date vs Payment Date
- Invoice uses rate on invoice date
- Payment uses rate on payment date
- Difference = FX gain/loss

### 3. Month-End Closing
- Revalue foreign currency accounts
- Calculate unrealized FX gains/losses
- Post adjusting entries

### 4. Reporting
- Use base currency for financial statements
- Show currency breakdown in details
- Include FX movement schedule

---

## 🔧 Configuration Options

### System Settings
```
Base Currency: USD
Default Exchange Rate Source: Manual
Auto-update rates: No (Future feature)
FX Gain/Loss Account: Auto-created
Revaluation Account: Auto-created
```

### User Preferences
```
Display Currency: Base / Transaction / Both
Decimal Places: 2 / 4 / 6
Currency Symbol Position: Before / After
Thousand Separator: Comma / Space / None
```

---

## 📊 Reports with Multi-Currency

### Balance Sheet
- Assets by currency
- Converted to base currency
- FX revaluation reserve shown
- Rate used in footer

### Profit & Loss
- Revenue by currency
- Expenses by currency
- Realized FX gains/losses
- Net income in base currency

### Cash Flow
- Cash flows by currency
- Converted at average rate
- FX effect on cash shown separately

### Currency Analysis Report
- Exposures by currency
- Open balances
- Risk analysis
- Hedging positions

---

## ⚠️ Important Notes

### Transaction Currency Rules
1. Once set, cannot change currency
2. Rate locked at transaction date
3. Original currency preserved forever
4. Base currency amount recalculated if rate corrected

### Exchange Rate Rules
1. One base currency per system
2. All rates convert to/from base
3. Cross-rates calculated automatically
4. Historical rates never deleted

### Data Integrity
- All transactions store:
  - Transaction currency
  - Exchange rate used
  - Base currency amount
  - Transaction date
- Audit trail complete
- Can reconstruct any calculation

---

## 🚨 Common Issues & Solutions

### Issue 1: No Exchange Rate Found
**Error:** "Exchange rate not available for USD → EUR on 2025-10-11"

**Solution:**
1. Go to Exchange Rates
2. Add rate for that currency pair
3. Backdate to transaction date or earlier
4. Retry transaction

### Issue 2: Wrong Rate Applied
**Problem:** Transaction used old rate

**Solution:**
1. Check exchange rate effective dates
2. Add new rate with correct date
3. Void and recreate transaction
4. Or post FX adjustment

### Issue 3: Reports Don't Match
**Problem:** Report total doesn't match GL

**Solution:**
- Check if viewing in base currency
- Verify exchange rates used
- Run currency revaluation
- Check for unposted transactions

---

## 📚 Technical Details

### Currency Code Standards
Using ISO 4217:
- 3-letter codes (USD, EUR, GBP)
- Numeric codes (840, 978, 826)
- 2-digit decimal places (usually)

### Exchange Rate Precision
- Stored as DECIMAL(18, 6)
- 6 decimal places
- Prevents rounding errors
- Accurate for all major currencies

### Conversion Formula
```
Base Amount = Transaction Amount × Exchange Rate
```

Example:
```
€1,000.00 × 1.08696 = $1,086.96
```

### Database Fields
```sql
-- Sales Invoice
currencyId          INT
exchangeRate        DECIMAL(18,6)
totalAmount         DECIMAL(15,2)  -- In transaction currency
baseCurrencyTotal   DECIMAL(15,2)  -- In base currency
```

---

## 🎓 Training Resources

### Video Tutorials (Coming Soon)
1. Setting up currencies (5 min)
2. Managing exchange rates (7 min)
3. Creating foreign currency invoices (10 min)
4. Multi-currency reporting (12 min)

### Documentation
- API Documentation
- Integration Guide
- Accounting Treatment Guide
- Tax Implications Guide

---

## 🔮 Future Enhancements

### Planned Features
- [ ] Automatic rate updates via API
- [ ] Cryptocurrency support
- [ ] Blockchain-based rates
- [ ] AI-powered rate predictions
- [ ] Multi-currency budgets
- [ ] Hedging module
- [ ] FX risk reports

### API Integrations (Planned)
- Currency Layer API
- Open Exchange Rates
- European Central Bank
- Federal Reserve
- Bank of England

---

## 📞 Support

**Need Help?**
- Email: support@valorerp.com
- Docs: docs.valorerp.com/multi-currency
- Community: forum.valorerp.com

**Found a Bug?**
- GitHub: github.com/valorerp/erp/issues
- Direct: bugs@valorerp.com

---

## ✅ Checklist: Going Live with Multi-Currency

- [ ] Base currency set
- [ ] All required currencies added
- [ ] Current exchange rates entered
- [ ] Test transaction created
- [ ] Reports verified
- [ ] Staff trained
- [ ] Documentation reviewed
- [ ] Backup completed
- [ ] Go live! 🚀

---

**Last Updated:** October 11, 2025  
**Version:** 1.0 Draft  
**Status:** Under Development
