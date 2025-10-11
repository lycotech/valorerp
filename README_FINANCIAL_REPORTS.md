# Financial Reports API Documentation

## Overview
The Financial Reports module provides comprehensive reporting capabilities including Profit & Loss Statement, Balance Sheet, Cash Flow Statement, and Aged Receivables/Payables reports. All reports support date range filtering, period comparison, and detailed drill-down.

---

## Table of Contents
1. [Trial Balance](#trial-balance) (Previously documented)
2. [Profit & Loss Statement](#profit--loss-statement)
3. [Balance Sheet](#balance-sheet)
4. [Cash Flow Statement](#cash-flow-statement)
5. [Aged Receivables](#aged-receivables)
6. [Aged Payables](#aged-payables)

---

## Trial Balance

### Get Trial Balance
**GET** `/api/financial/general-ledger/trial-balance`

*(Documented in README_FINANCIAL_MODULE_API.md)*

---

## Profit & Loss Statement

### Get Profit & Loss Statement
**GET** `/api/financial/reports/profit-loss`

Generate Income Statement showing Revenue, COGS, Expenses, and Net Profit for a specified period.

**Query Parameters:**
- `startDate` (required): Period start date (YYYY-MM-DD)
- `endDate` (required): Period end date (YYYY-MM-DD)
- `fiscalPeriodId` (optional): Filter by fiscal period
- `compareWithPrevious` (optional): Include previous period comparison (true/false)

**Response Structure:**
```json
{
  "period": {
    "startDate": "2025-01-01",
    "endDate": "2025-01-31"
  },
  "revenue": {
    "items": [
      {
        "accountId": 40,
        "accountCode": "4000",
        "accountName": "Sales Revenue",
        "accountSubType": "operating_revenue",
        "amount": 150000.00
      },
      {
        "accountId": 41,
        "accountCode": "4100",
        "accountName": "Service Revenue",
        "accountSubType": "operating_revenue",
        "amount": 25000.00
      }
    ],
    "total": 175000.00
  },
  "costOfGoodsSold": {
    "items": [
      {
        "accountId": 50,
        "accountCode": "5000",
        "accountName": "Cost of Goods Sold",
        "accountSubType": "cogs",
        "amount": 85000.00
      }
    ],
    "total": 85000.00
  },
  "grossProfit": {
    "amount": 90000.00,
    "margin": 51.43
  },
  "expenses": {
    "operating": {
      "items": [
        {
          "accountId": 60,
          "accountCode": "6000",
          "accountName": "Salaries",
          "accountSubType": "operating_expense",
          "amount": 30000.00
        },
        {
          "accountId": 61,
          "accountCode": "6100",
          "accountName": "Rent",
          "accountSubType": "operating_expense",
          "amount": 5000.00
        }
      ],
      "total": 35000.00
    },
    "administrative": {
      "items": [
        {
          "accountId": 70,
          "accountCode": "7000",
          "accountName": "Office Supplies",
          "accountSubType": "administrative_expense",
          "amount": 2000.00
        }
      ],
      "total": 2000.00
    },
    "financial": {
      "items": [
        {
          "accountId": 80,
          "accountCode": "8000",
          "accountName": "Interest Expense",
          "accountSubType": "financial_expense",
          "amount": 1500.00
        }
      ],
      "total": 1500.00
    },
    "total": 38500.00
  },
  "operatingProfit": {
    "amount": 53000.00,
    "margin": 30.29
  },
  "netProfitBeforeTax": {
    "amount": 51500.00,
    "margin": 29.43
  },
  "netProfit": {
    "amount": 51500.00,
    "margin": 29.43
  },
  "comparison": {
    "previousPeriod": {
      "startDate": "2024-12-01",
      "endDate": "2024-12-31"
    },
    "revenue": {
      "current": 175000.00,
      "previous": 150000.00,
      "change": 25000.00,
      "changePercent": 16.67
    },
    "grossProfit": {
      "current": 90000.00,
      "previous": 75000.00,
      "change": 15000.00,
      "changePercent": 20.00
    },
    "netProfit": {
      "current": 51500.00,
      "previous": 42000.00,
      "change": 9500.00,
      "changePercent": 22.62
    }
  }
}
```

**Key Metrics Calculated:**
- **Gross Profit**: Revenue - COGS
- **Gross Profit Margin**: (Gross Profit / Revenue) × 100
- **Operating Profit**: Gross Profit - Operating Expenses - Administrative Expenses
- **Net Profit Before Tax**: Operating Profit - Financial Expenses
- **Net Profit**: Net Profit Before Tax (tax calculation to be added)
- **Net Profit Margin**: (Net Profit / Revenue) × 100

**Example Request:**
```
GET /api/financial/reports/profit-loss?startDate=2025-01-01&endDate=2025-01-31&compareWithPrevious=true
```

---

## Balance Sheet

### Get Balance Sheet
**GET** `/api/financial/reports/balance-sheet`

Generate Balance Sheet showing Assets, Liabilities, and Equity as of a specific date.

**Query Parameters:**
- `asOfDate` (required): Balance sheet date (YYYY-MM-DD)

**Response Structure:**
```json
{
  "asOfDate": "2025-01-31",
  "assets": {
    "current": {
      "items": [
        {
          "accountId": 1,
          "accountCode": "1000",
          "accountName": "Cash",
          "accountSubType": "current_asset",
          "balance": 50000.00
        },
        {
          "accountId": 2,
          "accountCode": "1200",
          "accountName": "Accounts Receivable",
          "accountSubType": "current_asset",
          "balance": 35000.00
        },
        {
          "accountId": 3,
          "accountCode": "1300",
          "accountName": "Inventory",
          "accountSubType": "current_asset",
          "balance": 75000.00
        }
      ],
      "total": 160000.00
    },
    "fixed": {
      "items": [
        {
          "accountId": 10,
          "accountCode": "1500",
          "accountName": "Equipment",
          "accountSubType": "fixed_asset",
          "balance": 100000.00
        },
        {
          "accountId": 11,
          "accountCode": "1600",
          "accountName": "Vehicles",
          "accountSubType": "fixed_asset",
          "balance": 50000.00
        }
      ],
      "total": 150000.00
    },
    "other": {
      "items": [],
      "total": 0.00
    },
    "total": 310000.00
  },
  "liabilities": {
    "current": {
      "items": [
        {
          "accountId": 20,
          "accountCode": "2000",
          "accountName": "Accounts Payable",
          "accountSubType": "current_liability",
          "balance": 25000.00
        },
        {
          "accountId": 21,
          "accountCode": "2100",
          "accountName": "Short-term Loan",
          "accountSubType": "current_liability",
          "balance": 15000.00
        }
      ],
      "total": 40000.00
    },
    "longTerm": {
      "items": [
        {
          "accountId": 25,
          "accountCode": "2500",
          "accountName": "Long-term Loan",
          "accountSubType": "long_term_liability",
          "balance": 80000.00
        }
      ],
      "total": 80000.00
    },
    "total": 120000.00
  },
  "equity": {
    "ownersEquity": {
      "items": [
        {
          "accountId": 30,
          "accountCode": "3000",
          "accountName": "Capital",
          "accountSubType": "owners_equity",
          "balance": 150000.00
        }
      ],
      "total": 150000.00
    },
    "retainedEarnings": {
      "items": [
        {
          "accountId": 35,
          "accountCode": "3500",
          "accountName": "Retained Earnings",
          "accountSubType": "retained_earnings",
          "balance": 8500.00
        }
      ],
      "total": 8500.00
    },
    "netIncome": {
      "amount": 31500.00,
      "description": "Current period net income"
    },
    "total": 190000.00
  },
  "totals": {
    "totalAssets": 310000.00,
    "totalLiabilitiesAndEquity": 310000.00,
    "difference": 0.00,
    "isBalanced": true
  },
  "ratios": {
    "workingCapital": 120000.00,
    "currentRatio": 4.00,
    "debtToEquityRatio": 0.63
  }
}
```

**Key Metrics Calculated:**
- **Working Capital**: Current Assets - Current Liabilities
- **Current Ratio**: Current Assets / Current Liabilities
- **Debt to Equity Ratio**: Total Liabilities / Total Equity
- **Balance Check**: Assets = Liabilities + Equity

**Accounting Equation Verified:**
```
Assets = Liabilities + Equity
```

**Example Request:**
```
GET /api/financial/reports/balance-sheet?asOfDate=2025-01-31
```

---

## Cash Flow Statement

### Get Cash Flow Statement
**GET** `/api/financial/reports/cash-flow`

Generate Cash Flow Statement using the Indirect Method, showing Operating, Investing, and Financing activities.

**Query Parameters:**
- `startDate` (required): Period start date (YYYY-MM-DD)
- `endDate` (required): Period end date (YYYY-MM-DD)

**Response Structure:**
```json
{
  "period": {
    "startDate": "2025-01-01",
    "endDate": "2025-01-31"
  },
  "operatingActivities": {
    "netIncome": 51500.00,
    "adjustments": {
      "currentAssets": {
        "items": [
          {
            "accountCode": "1200",
            "accountName": "Accounts Receivable",
            "change": -15000.00
          },
          {
            "accountCode": "1300",
            "accountName": "Inventory",
            "change": -10000.00
          }
        ],
        "total": -25000.00
      },
      "currentLiabilities": {
        "items": [
          {
            "accountCode": "2000",
            "accountName": "Accounts Payable",
            "change": 8000.00
          }
        ],
        "total": 8000.00
      }
    },
    "netCashFromOperations": 34500.00
  },
  "investingActivities": {
    "items": [
      {
        "accountCode": "1500",
        "accountName": "Equipment",
        "change": -20000.00
      }
    ],
    "netCashFromInvesting": -20000.00
  },
  "financingActivities": {
    "liabilities": {
      "items": [
        {
          "accountCode": "2500",
          "accountName": "Long-term Loan",
          "change": 30000.00
        }
      ],
      "total": 30000.00
    },
    "equity": {
      "items": [],
      "total": 0.00
    },
    "netCashFromFinancing": 30000.00
  },
  "summary": {
    "openingCash": 25000.00,
    "netCashChange": 44500.00,
    "closingCash": 69500.00,
    "cashAccounts": [
      {
        "accountCode": "1000",
        "accountName": "Cash"
      },
      {
        "accountCode": "1020",
        "accountName": "Bank"
      }
    ]
  }
}
```

**Cash Flow Categories:**

1. **Operating Activities** (Indirect Method):
   - Start with Net Income
   - Add: Increase in current liabilities
   - Subtract: Increase in current assets (excl. cash)
   - Result: Cash from operations

2. **Investing Activities**:
   - Purchase/Sale of fixed assets
   - Long-term investments
   - Negative = Cash outflow (purchase)
   - Positive = Cash inflow (sale)

3. **Financing Activities**:
   - Loans taken/repaid
   - Equity issued/bought back
   - Dividends paid
   - Positive = Cash inflow

**Formula:**
```
Opening Cash + Net Cash Change = Closing Cash
```

**Example Request:**
```
GET /api/financial/reports/cash-flow?startDate=2025-01-01&endDate=2025-01-31
```

---

## Aged Receivables

### Get Aged Receivables Report
**GET** `/api/financial/reports/aged-receivables`

Generate Aged Receivables (AR) report showing outstanding customer invoices grouped by aging buckets.

**Query Parameters:**
- `asOfDate` (optional): Report date (default: today, format: YYYY-MM-DD)
- `customerId` (optional): Filter by specific customer

**Response Structure:**
```json
{
  "asOfDate": "2025-01-31",
  "reportType": "Aged Receivables",
  "customers": [
    {
      "customerId": 5,
      "customerCode": "CUST-005",
      "customerName": "ABC Corporation",
      "contactPerson": "John Doe",
      "phone": "+1-555-0100",
      "email": "john@abccorp.com",
      "creditLimit": 100000.00,
      "balance": 45000.00,
      "aging": {
        "current": 20000.00,
        "days31to60": 15000.00,
        "days61to90": 8000.00,
        "days91to120": 2000.00,
        "over120": 0.00
      },
      "invoices": [
        {
          "entryNumber": "JE-20250125-000015",
          "entryDate": "2025-01-25T00:00:00.000Z",
          "description": "Sales Invoice INV-001",
          "reference": "INV-001",
          "amount": 20000.00,
          "daysPastDue": 6,
          "bucket": "current"
        },
        {
          "entryNumber": "JE-20241220-000045",
          "entryDate": "2024-12-20T00:00:00.000Z",
          "description": "Sales Invoice INV-002",
          "reference": "INV-002",
          "amount": 15000.00,
          "daysPastDue": 42,
          "bucket": "days31to60"
        },
        {
          "entryNumber": "JE-20241115-000032",
          "entryDate": "2024-11-15T00:00:00.000Z",
          "description": "Sales Invoice INV-003",
          "reference": "INV-003",
          "amount": 8000.00,
          "daysPastDue": 77,
          "bucket": "days61to90"
        }
      ]
    },
    {
      "customerId": 12,
      "customerCode": "CUST-012",
      "customerName": "XYZ Limited",
      "contactPerson": "Jane Smith",
      "phone": "+1-555-0200",
      "email": "jane@xyzltd.com",
      "creditLimit": 50000.00,
      "balance": 28000.00,
      "aging": {
        "current": 18000.00,
        "days31to60": 10000.00,
        "days61to90": 0.00,
        "days91to120": 0.00,
        "over120": 0.00
      },
      "invoices": [
        /* invoice details */
      ]
    }
  ],
  "totals": {
    "totalBalance": 73000.00,
    "current": 38000.00,
    "days31to60": 25000.00,
    "days61to90": 8000.00,
    "days91to120": 2000.00,
    "over120": 0.00
  },
  "summary": {
    "totalCustomers": 2,
    "percentages": {
      "current": 52.05,
      "days31to60": 34.25,
      "days61to90": 10.96,
      "days91to120": 2.74,
      "over120": 0.00
    }
  }
}
```

**Aging Buckets:**
- **Current**: 0-30 days
- **31-60 Days**: 31-60 days past due
- **61-90 Days**: 61-90 days past due
- **91-120 Days**: 91-120 days past due
- **Over 120 Days**: More than 120 days past due

**Use Cases:**
- Collections prioritization
- Credit limit review
- Cash flow forecasting
- Bad debt provisioning

**Example Requests:**
```
# All customers
GET /api/financial/reports/aged-receivables?asOfDate=2025-01-31

# Specific customer
GET /api/financial/reports/aged-receivables?customerId=5

# Today's report
GET /api/financial/reports/aged-receivables
```

---

## Aged Payables

### Get Aged Payables Report
**GET** `/api/financial/reports/aged-payables`

Generate Aged Payables (AP) report showing outstanding supplier bills grouped by aging buckets.

**Query Parameters:**
- `asOfDate` (optional): Report date (default: today, format: YYYY-MM-DD)
- `supplierId` (optional): Filter by specific supplier

**Response Structure:**
```json
{
  "asOfDate": "2025-01-31",
  "reportType": "Aged Payables",
  "suppliers": [
    {
      "supplierId": 8,
      "supplierCode": "SUPP-008",
      "supplierName": "Tech Supplies Inc",
      "contactPerson": "Bob Johnson",
      "phone": "+1-555-0300",
      "email": "bob@techsupplies.com",
      "paymentTerms": "Net 30",
      "balance": 35000.00,
      "aging": {
        "current": 25000.00,
        "days31to60": 10000.00,
        "days61to90": 0.00,
        "days91to120": 0.00,
        "over120": 0.00
      },
      "invoices": [
        {
          "entryNumber": "JE-20250128-000020",
          "entryDate": "2025-01-28T00:00:00.000Z",
          "description": "Purchase Invoice PINV-045",
          "reference": "PINV-045",
          "amount": 25000.00,
          "daysPastDue": 3,
          "bucket": "current"
        },
        {
          "entryNumber": "JE-20241215-000038",
          "entryDate": "2024-12-15T00:00:00.000Z",
          "description": "Purchase Invoice PINV-042",
          "reference": "PINV-042",
          "amount": 10000.00,
          "daysPastDue": 47,
          "bucket": "days31to60"
        }
      ]
    }
  ],
  "totals": {
    "totalBalance": 85000.00,
    "current": 55000.00,
    "days31to60": 20000.00,
    "days61to90": 8000.00,
    "days91to120": 2000.00,
    "over120": 0.00
  },
  "summary": {
    "totalSuppliers": 3,
    "percentages": {
      "current": 64.71,
      "days31to60": 23.53,
      "days61to90": 9.41,
      "days91to120": 2.35,
      "over120": 0.00
    }
  }
}
```

**Aging Buckets:**
- **Current**: 0-30 days (within payment terms)
- **31-60 Days**: 31-60 days past due
- **61-90 Days**: 61-90 days past due
- **91-120 Days**: 91-120 days past due
- **Over 120 Days**: More than 120 days past due

**Use Cases:**
- Payment prioritization
- Supplier relationship management
- Cash flow planning
- Early payment discount opportunities

**Example Requests:**
```
# All suppliers
GET /api/financial/reports/aged-payables?asOfDate=2025-01-31

# Specific supplier
GET /api/financial/reports/aged-payables?supplierId=8

# Today's report
GET /api/financial/reports/aged-payables
```

---

## Common Features Across All Reports

### Authentication
All report endpoints require authentication via session cookies or JWT tokens.

### Authorization
- **Basic Users**: Can view reports
- **Accountants**: Can view and export reports
- **Managers/Admins**: Full access to all reports

### Error Responses
```json
{
  "error": "Error message describing what went wrong"
}
```

**Common Error Codes:**
- `400`: Bad Request (missing parameters, invalid dates)
- `401`: Unauthorized (not logged in)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found (no data for specified criteria)
- `500`: Internal Server Error

### Date Format
All dates use ISO 8601 format: `YYYY-MM-DD`

### Currency
All amounts are in the account's configured currency (default: USD)

---

## Report Export (Future Enhancement)

**Planned Features:**
- Export to PDF
- Export to Excel
- Export to CSV
- Email scheduling
- Dashboard widgets

**Proposed Endpoint:**
```
GET /api/financial/reports/{report-type}/export?format=pdf&...
```

---

## Performance Considerations

### Caching
Reports are generated on-demand. For frequently requested reports:
- Consider implementing Redis caching
- Cache TTL: 5-15 minutes
- Cache key: report type + parameters hash

### Large Datasets
- Pagination available for detailed reports
- Summary views load faster than detailed views
- Use fiscal period filters to limit data range

### Optimization Tips
1. Create database indexes on:
   - `general_ledger.entry_date`
   - `general_ledger.account_id`
   - `journal_entry_lines.customer_id`
   - `journal_entry_lines.supplier_id`

2. Use fiscal period filters when possible
3. Request summary views before detailed views

---

## Integration Examples

### JavaScript/TypeScript
```typescript
// Fetch P&L Statement
const response = await fetch(
  '/api/financial/reports/profit-loss?startDate=2025-01-01&endDate=2025-01-31&compareWithPrevious=true',
  {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  }
);
const profitLoss = await response.json();

// Fetch Balance Sheet
const balanceSheet = await fetch(
  '/api/financial/reports/balance-sheet?asOfDate=2025-01-31'
).then(res => res.json());

// Fetch Aged Receivables
const agedAR = await fetch(
  '/api/financial/reports/aged-receivables?asOfDate=2025-01-31'
).then(res => res.json());
```

---

## Testing Checklist

### Profit & Loss
- [ ] Generate report for current month
- [ ] Generate report for quarter
- [ ] Generate year-to-date report
- [ ] Test period comparison
- [ ] Verify all expense categories included
- [ ] Verify profit margins calculated correctly

### Balance Sheet
- [ ] Verify Assets = Liabilities + Equity
- [ ] Check all asset categories (current, fixed, other)
- [ ] Check all liability categories (current, long-term)
- [ ] Verify net income included in equity
- [ ] Test financial ratios accuracy

### Cash Flow
- [ ] Verify opening + changes = closing cash
- [ ] Check operating activities calculation
- [ ] Verify investing activities tracked
- [ ] Verify financing activities tracked
- [ ] Test with multiple cash/bank accounts

### Aged Receivables/Payables
- [ ] Verify aging buckets calculated correctly
- [ ] Test with zero balance customers/suppliers
- [ ] Verify totals match individual records
- [ ] Test customer/supplier filtering
- [ ] Verify percentage calculations

---

## Troubleshooting

### Report Shows Zero Values
- **Cause**: No journal entries posted for the period
- **Solution**: Ensure journal entries are posted (not draft)

### Balance Sheet Doesn't Balance
- **Cause**: Unbalanced journal entries in the system
- **Solution**: Run trial balance first to identify issues

### Aged Reports Empty
- **Cause**: No AR/AP accounts configured or no customer/supplier links
- **Solution**: 
  - Create account with code 1200 for AR
  - Create account with code 2000 for AP
  - Ensure journal entry lines have customerId/supplierId

### Slow Report Generation
- **Cause**: Large dataset or missing indexes
- **Solution**: 
  - Add date range filters
  - Use fiscal period filtering
  - Ensure database indexes exist

---

*Last Updated: January 2025*
*API Version: 1.0*
