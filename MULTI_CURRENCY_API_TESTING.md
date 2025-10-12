# Multi-Currency API Testing Guide

Quick reference for testing the multi-currency APIs manually or with tools like Postman, Thunder Client, or curl.

---

## 🔧 Prerequisites

1. **Server Running:** `npm run dev`
2. **Authentication:** You need to be logged in (session cookie)
3. **Base URL:** `http://localhost:3000`

---

## 1️⃣ Currency Management API

### List All Currencies
```http
GET /api/currencies
```

**Query Parameters:**
- `isActive` - Filter by active status (`true`/`false`)
- `isBaseCurrency` - Filter base currency (`true`/`false`)
- `search` - Search in code/name/symbol

**Examples:**
```bash
# Get all currencies
GET /api/currencies

# Get only active currencies
GET /api/currencies?isActive=true

# Get base currency
GET /api/currencies?isBaseCurrency=true

# Search for "dollar"
GET /api/currencies?search=dollar
```

**Response:**
```json
{
  "currencies": [
    {
      "id": 1,
      "code": "USD",
      "name": "US Dollar",
      "symbol": "$",
      "decimalPlaces": 2,
      "isActive": true,
      "isBaseCurrency": true,
      "createdBy": 1,
      "createdAt": "2025-10-12T12:22:50.000Z",
      "updatedAt": "2025-10-12T12:22:50.000Z",
      "creator": {
        "id": 1,
        "name": "Admin User",
        "email": "admin@valor.com"
      },
      "_count": {
        "salesInvoices": 0,
        "purchaseInvoices": 0,
        "exchangeRatesFrom": 5,
        "exchangeRatesTo": 5
      }
    }
  ],
  "total": 10
}
```

---

### Create New Currency
```http
POST /api/currencies
Content-Type: application/json
```

**Body:**
```json
{
  "code": "AED",
  "name": "UAE Dirham",
  "symbol": "د.إ",
  "decimalPlaces": 2,
  "isActive": true,
  "isBaseCurrency": false
}
```

**Validation:**
- `code`: Exactly 3 uppercase letters (ISO 4217)
- `name`: 1-100 characters
- `symbol`: 1-10 characters
- `decimalPlaces`: 0-8 (default: 2)
- `isBaseCurrency`: Only one can be true

**Response:** (201 Created)
```json
{
  "id": 11,
  "code": "AED",
  "name": "UAE Dirham",
  "symbol": "د.إ",
  "decimalPlaces": 2,
  "isActive": true,
  "isBaseCurrency": false,
  "createdBy": 1,
  "createdAt": "2025-10-12T14:30:00.000Z",
  "updatedAt": "2025-10-12T14:30:00.000Z",
  "creator": {
    "id": 1,
    "name": "Admin User",
    "email": "admin@valor.com"
  }
}
```

---

### Update Currency
```http
PUT /api/currencies
Content-Type: application/json
```

**Body:**
```json
{
  "id": 11,
  "name": "United Arab Emirates Dirham",
  "isActive": false
}
```

**Notes:**
- Only include fields you want to update
- Cannot unset base currency without setting another
- Auto-unsets other base currencies if setting new one

**Response:** (200 OK)
```json
{
  "id": 11,
  "code": "AED",
  "name": "United Arab Emirates Dirham",
  "symbol": "د.إ",
  "decimalPlaces": 2,
  "isActive": false,
  "isBaseCurrency": false,
  ...
}
```

---

### Delete/Deactivate Currency
```http
DELETE /api/currencies?id=11
```

**Behavior:**
- **In Use:** Soft delete (sets `isActive=false`)
- **Not Used:** Hard delete (removes from DB)
- **Base Currency:** Cannot delete (error)

**Response (Soft Delete):**
```json
{
  "message": "Currency deactivated (in use by transactions)",
  "currency": { ... },
  "usageCount": 15
}
```

**Response (Hard Delete):**
```json
{
  "message": "Currency deleted successfully"
}
```

---

## 2️⃣ Exchange Rate API

### List Exchange Rates
```http
GET /api/exchange-rates
```

**Query Parameters:**
- `fromCurrencyId` - Filter by source currency
- `toCurrencyId` - Filter by target currency
- `fromDate` - Start date (YYYY-MM-DD)
- `toDate` - End date (YYYY-MM-DD)
- `latest=true` - Get only latest rate (requires fromCurrencyId & toCurrencyId)

**Examples:**
```bash
# Get all rates
GET /api/exchange-rates

# Get USD to EUR rates
GET /api/exchange-rates?fromCurrencyId=1&toCurrencyId=2

# Get latest USD to EUR rate
GET /api/exchange-rates?fromCurrencyId=1&toCurrencyId=2&latest=true

# Get rates for date range
GET /api/exchange-rates?fromDate=2025-10-01&toDate=2025-10-12
```

**Response (List):**
```json
{
  "exchangeRates": [
    {
      "id": 1,
      "fromCurrencyId": 1,
      "toCurrencyId": 2,
      "rate": "0.920000",
      "effectiveDate": "2025-10-12T00:00:00.000Z",
      "source": "Manual",
      "notes": "Initial seed data",
      "createdBy": 1,
      "createdAt": "2025-10-12T12:22:50.000Z",
      "updatedAt": "2025-10-12T12:22:50.000Z",
      "fromCurrency": {
        "id": 1,
        "code": "USD",
        "name": "US Dollar",
        "symbol": "$"
      },
      "toCurrency": {
        "id": 2,
        "code": "EUR",
        "name": "Euro",
        "symbol": "€"
      },
      "creator": {
        "id": 1,
        "name": "Admin User",
        "email": "admin@valor.com"
      }
    }
  ],
  "total": 13
}
```

**Response (Latest - Single):**
```json
{
  "id": 1,
  "fromCurrencyId": 1,
  "toCurrencyId": 2,
  "rate": "0.920000",
  "effectiveDate": "2025-10-12T00:00:00.000Z",
  ...
}
```

---

### Create Exchange Rate
```http
POST /api/exchange-rates
Content-Type: application/json
```

**Body:**
```json
{
  "fromCurrencyId": 1,
  "toCurrencyId": 2,
  "rate": 0.925,
  "effectiveDate": "2025-10-13",
  "source": "ECB API",
  "notes": "Updated daily rate from European Central Bank"
}
```

**Validation:**
- `fromCurrencyId` ≠ `toCurrencyId`
- `rate` > 0
- Both currencies must exist
- Unique per [fromCurrency, toCurrency, effectiveDate]
- Date normalized to 00:00:00

**Response:** (201 Created)
```json
{
  "id": 14,
  "fromCurrencyId": 1,
  "toCurrencyId": 2,
  "rate": "0.925000",
  "effectiveDate": "2025-10-13T00:00:00.000Z",
  "source": "ECB API",
  "notes": "Updated daily rate from European Central Bank",
  ...
}
```

---

### Update Exchange Rate
```http
PUT /api/exchange-rates
Content-Type: application/json
```

**Body:**
```json
{
  "id": 14,
  "rate": 0.928,
  "notes": "Rate adjusted based on market conditions"
}
```

**Response:** (200 OK)
```json
{
  "id": 14,
  "rate": "0.928000",
  "notes": "Rate adjusted based on market conditions",
  ...
}
```

---

### Delete Exchange Rate
```http
DELETE /api/exchange-rates?id=14
```

**Response:**
```json
{
  "message": "Exchange rate deleted successfully"
}
```

---

## 3️⃣ Currency Conversion API

### Single Conversion
```http
GET /api/currencies/convert?amount=100&from=1&to=2
```

**Query Parameters:**
- `amount` - Amount to convert (required)
- `from` - Source currency ID (required)
- `to` - Target currency ID (required)
- `date` - Historical date (optional, defaults to today)

**Examples:**
```bash
# Convert 100 USD to EUR
GET /api/currencies/convert?amount=100&from=1&to=2

# Convert 500 EUR to GBP
GET /api/currencies/convert?amount=500&from=2&to=3

# Historical conversion
GET /api/currencies/convert?amount=100&from=1&to=2&date=2025-10-01
```

**Response:**
```json
{
  "originalAmount": 100,
  "convertedAmount": 92.00,
  "fromCurrency": "USD",
  "toCurrency": "EUR",
  "exchangeRate": 0.92,
  "effectiveDate": "2025-10-12T00:00:00.000Z"
}
```

---

### Batch Conversion
```http
POST /api/currencies/convert
Content-Type: application/json
```

**Body:**
```json
{
  "conversions": [
    {
      "amount": 100,
      "fromCurrencyId": 1,
      "toCurrencyId": 2
    },
    {
      "amount": 50,
      "fromCurrencyId": 2,
      "toCurrencyId": 3
    },
    {
      "amount": 1000,
      "fromCurrencyId": 1,
      "toCurrencyId": 4,
      "date": "2025-10-01"
    }
  ]
}
```

**Limits:**
- Maximum 100 conversions per request
- Each conversion validated independently
- Partial failures allowed

**Response:**
```json
{
  "results": [
    {
      "success": true,
      "input": {
        "amount": 100,
        "fromCurrencyId": 1,
        "toCurrencyId": 2
      },
      "result": {
        "originalAmount": 100,
        "convertedAmount": 92.00,
        "fromCurrency": "USD",
        "toCurrency": "EUR",
        "exchangeRate": 0.92,
        "effectiveDate": "2025-10-12T00:00:00.000Z"
      }
    },
    {
      "success": true,
      "input": {
        "amount": 50,
        "fromCurrencyId": 2,
        "toCurrencyId": 3
      },
      "result": {
        "originalAmount": 50,
        "convertedAmount": 43.00,
        "fromCurrency": "EUR",
        "toCurrency": "GBP",
        "exchangeRate": 0.86,
        "effectiveDate": "2025-10-12T00:00:00.000Z"
      }
    }
  ],
  "summary": {
    "total": 2,
    "successful": 2,
    "failed": 0
  }
}
```

---

## 🧪 Testing Scenarios

### Scenario 1: Setup New Business Currency
```bash
# 1. Add MXN (Mexican Peso)
POST /api/currencies
{
  "code": "MXN",
  "name": "Mexican Peso",
  "symbol": "$",
  "decimalPlaces": 2
}

# 2. Add USD to MXN rate
POST /api/exchange-rates
{
  "fromCurrencyId": 1,
  "toCurrencyId": 11,
  "rate": 17.25,
  "effectiveDate": "2025-10-12",
  "source": "Manual"
}

# 3. Test conversion
GET /api/currencies/convert?amount=100&from=1&to=11
```

---

### Scenario 2: Update Daily Rates
```bash
# Update USD to EUR rate
POST /api/exchange-rates
{
  "fromCurrencyId": 1,
  "toCurrencyId": 2,
  "rate": 0.93,
  "effectiveDate": "2025-10-13",
  "source": "ECB API"
}

# Verify latest rate
GET /api/exchange-rates?fromCurrencyId=1&toCurrencyId=2&latest=true
```

---

### Scenario 3: Multi-Currency Invoice
```bash
# 1. Get latest EUR rate
GET /api/exchange-rates?fromCurrencyId=1&toCurrencyId=2&latest=true

# 2. Convert invoice total
GET /api/currencies/convert?amount=1500&from=2&to=1

# 3. Record:
#    - Invoice in EUR: €1,500
#    - Exchange Rate: 0.92 (from step 1)
#    - Base Currency (USD): $1,620 (from step 2)
```

---

## 🔍 Common Errors

### 1. Currency Not Found
```json
{
  "error": "Currency USD not found"
}
```
**Fix:** Check currency exists and is active

### 2. Duplicate Currency Code
```json
{
  "error": "Currency code USD already exists"
}
```
**Fix:** Use unique 3-letter code

### 3. Same Currency Conversion
```json
{
  "error": "From and To currencies must be different"
}
```
**Fix:** Ensure fromCurrencyId ≠ toCurrencyId

### 4. No Exchange Rate Found
```json
{
  "error": "No exchange rate found between currencies 1 and 5 for date 2025-10-12"
}
```
**Fix:** Add exchange rate for the currency pair

### 5. Cannot Delete Base Currency
```json
{
  "error": "Cannot deactivate base currency. Set another currency as base first."
}
```
**Fix:** Set another currency as base before deleting

---

## 📝 SQL Queries for Verification

```sql
-- Check all currencies
SELECT id, code, name, symbol, isActive, isBaseCurrency 
FROM currencies 
ORDER BY isBaseCurrency DESC, code;

-- Check exchange rates with currency codes
SELECT 
  er.id,
  fc.code as from_code,
  tc.code as to_code,
  er.rate,
  er.effectiveDate,
  er.source
FROM exchange_rates er
JOIN currencies fc ON er.fromCurrencyId = fc.id
JOIN currencies tc ON er.toCurrencyId = tc.id
ORDER BY er.effectiveDate DESC, fc.code, tc.code;

-- Check base currency
SELECT * FROM currencies WHERE isBaseCurrency = 1;

-- Count active currencies
SELECT COUNT(*) as active_count FROM currencies WHERE isActive = 1;

-- Check latest rates for each pair
SELECT 
  fc.code as from_code,
  tc.code as to_code,
  er.rate,
  er.effectiveDate
FROM exchange_rates er
JOIN currencies fc ON er.fromCurrencyId = fc.id
JOIN currencies tc ON er.toCurrencyId = tc.id
WHERE er.effectiveDate = (
  SELECT MAX(effectiveDate) 
  FROM exchange_rates 
  WHERE fromCurrencyId = er.fromCurrencyId 
    AND toCurrencyId = er.toCurrencyId
);
```

---

## ✅ Testing Checklist

- [ ] List all currencies
- [ ] Filter currencies by active status
- [ ] Create new currency
- [ ] Update currency
- [ ] Deactivate currency
- [ ] Try to delete base currency (should fail)
- [ ] List all exchange rates
- [ ] Get latest rate for currency pair
- [ ] Create new exchange rate
- [ ] Try to create duplicate rate for same date (should fail)
- [ ] Update exchange rate
- [ ] Delete exchange rate
- [ ] Convert currency (single)
- [ ] Convert currency (batch)
- [ ] Test smart rate lookup (reverse & cross rates)
- [ ] Test historical conversion with date parameter

---

**Happy Testing! 🧪**

For automated testing, consider creating a Postman/Thunder Client collection with all these requests.
