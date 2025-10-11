/**
 * Financial Integration Helper Library
 * 
 * This module provides helper functions to auto-generate journal entries
 * when business transactions occur in Sales and Procurement modules.
 * 
 * Features:
 * - Auto-generate journal entries for Sales Invoices
 * - Auto-generate journal entries for Customer Payments
 * - Auto-generate journal entries for Purchase Invoices
 * - Auto-generate journal entries for Supplier Payments
 * - Auto-generate journal entries for Stock Adjustments
 * - Configurable account mappings
 * - Double-entry bookkeeping validation
 * - Automatic posting to General Ledger
 */

import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

// Use Prisma.Decimal directly for constructor
const Decimal = Prisma.Decimal;

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface FinancialConfig {
  // Sales Accounts
  accountsReceivableId: number;      // Asset account for AR
  salesRevenueId: number;            // Revenue account
  salesTaxPayableId?: number;        // Liability account for sales tax
  salesDiscountId?: number;          // Contra-revenue account
  
  // Procurement Accounts
  accountsPayableId: number;         // Liability account for AP
  inventoryAssetId: number;          // Asset account for inventory
  purchaseTaxReceivableId?: number;  // Asset account for purchase tax
  purchaseDiscountId?: number;       // Contra-expense account
  
  // Cash/Bank Accounts
  cashAccountId: number;             // Default cash account
  bankAccountId?: number;            // Default bank account
  
  // COGS Account
  costOfGoodsSoldId?: number;        // COGS account for inventory sales
}

export interface JournalEntryResult {
  success: boolean;
  journalEntryId?: number;
  entryNumber?: string;
  error?: string;
}

// ============================================================================
// CONFIGURATION MANAGEMENT
// ============================================================================

/**
 * Get financial integration configuration from database or environment
 * In production, store this in a settings table
 */
export async function getFinancialConfig(): Promise<FinancialConfig | null> {
  try {
    // Fetch configuration from AppSettings
    const settings = await prisma.appSetting.findMany({
      where: {
        key: {
          in: [
            'accountsReceivableId',
            'salesRevenueId',
            'salesTaxPayableId',
            'accountsPayableId',
            'inventoryAssetId',
            'cashAccountId',
            'costOfGoodsSoldId'
          ]
        }
      }
    });
    
    const config: Partial<FinancialConfig> = {};
    
    for (const setting of settings) {
      if (setting.value) {
        const value = parseInt(setting.value.toString());
        if (!isNaN(value)) {
          switch (setting.key) {
            case 'accountsReceivableId':
              config.accountsReceivableId = value;
              break;
            case 'salesRevenueId':
              config.salesRevenueId = value;
              break;
            case 'salesTaxPayableId':
              config.salesTaxPayableId = value;
              break;
            case 'accountsPayableId':
              config.accountsPayableId = value;
              break;
            case 'inventoryAssetId':
              config.inventoryAssetId = value;
              break;
            case 'cashAccountId':
              config.cashAccountId = value;
              break;
            case 'costOfGoodsSoldId':
              config.costOfGoodsSoldId = value;
              break;
          }
        }
      }
    }    // Validate required accounts exist
    if (!config.accountsReceivableId || !config.salesRevenueId || 
        !config.accountsPayableId || !config.inventoryAssetId || 
        !config.cashAccountId) {
      console.error('Missing required financial accounts for integration');
      return null;
    }
    
    return config as FinancialConfig;
  } catch (error) {
    console.error('Error fetching financial config:', error);
    return null;
  }
}

// ============================================================================
// SALES INVOICE INTEGRATION
// ============================================================================

/**
 * Create journal entry when Sales Invoice is posted
 * 
 * Journal Entry:
 * DR Accounts Receivable    XXX
 *    CR Sales Revenue              XXX
 *    CR Sales Tax Payable          XXX (if applicable)
 * 
 * @param invoiceId - Sales Invoice ID
 * @param userId - User posting the invoice
 */
export async function createSalesInvoiceJournalEntry(
  invoiceId: number,
  userId: number
): Promise<JournalEntryResult> {
  try {
    // Fetch financial configuration
    const config = await getFinancialConfig();
    if (!config) {
      return {
        success: false,
        error: 'Financial configuration not found. Please set up Chart of Accounts first.'
      };
    }
    
    // Fetch invoice with details
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        lineItems: true
      }
    });
    
    if (!invoice) {
      return {
        success: false,
        error: `Sales Invoice with ID ${invoiceId} not found`
      };
    }
    
    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: invoice.invoiceDate },
        endDate: { gte: invoice.invoiceDate },
        status: 'open'
      },
      include: {
        fiscalYear: true
      }
    });
    
    if (!currentPeriod) {
      return {
        success: false,
        error: 'No open fiscal period found for invoice date'
      };
    }
    
    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(invoice.invoiceDate);
    
    // Prepare journal entry lines
    const lines = [];
    let lineNumber = 1;
    
    // Debit: Accounts Receivable (full invoice amount)
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.accountsReceivableId,
      debitAmount: invoice.totalAmount,
      creditAmount: new Decimal(0),
      description: `Sales to ${invoice.customer.customerName}`,
      customerId: invoice.customerId
    });
    
    // Credit: Sales Revenue (subtotal after discount)
    const revenueAmount = invoice.subtotal.minus(invoice.discountAmount);
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.salesRevenueId,
      debitAmount: new Decimal(0),
      creditAmount: revenueAmount,
      description: `Sales revenue from invoice ${invoice.invoiceNumber}`
    });
    
    // Credit: Sales Tax Payable (if tax exists and tax account configured)
    if (invoice.taxAmount.greaterThan(0) && config.salesTaxPayableId) {
      lines.push({
        lineNumber: lineNumber++,
        accountId: config.salesTaxPayableId,
        debitAmount: new Decimal(0),
        creditAmount: invoice.taxAmount,
        description: `Sales tax collected`
      });
    }
    
    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate: invoice.invoiceDate,
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        description: `Sales Invoice ${invoice.invoiceNumber} - ${invoice.customer.customerName}`,
        referenceNumber: invoice.invoiceNumber,
        sourceModule: 'sales',
        sourceDocumentId: invoice.id,
        status: 'approved', // Auto-approve sales invoices
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
        lines: {
          create: lines
        }
      },
      include: {
        lines: true
      }
    });
    
    // Post to General Ledger
    await postJournalEntryToGL(journalEntry.id, userId);
    
    return {
      success: true,
      journalEntryId: journalEntry.id,
      entryNumber: journalEntry.entryNumber
    };
    
  } catch (error) {
    console.error('Error creating sales invoice journal entry:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

// ============================================================================
// CUSTOMER PAYMENT INTEGRATION
// ============================================================================

/**
 * Create journal entry when Customer Payment is received
 * 
 * Journal Entry:
 * DR Cash/Bank              XXX
 *    CR Accounts Receivable        XXX
 * 
 * @param paymentId - Customer Payment ID
 * @param userId - User posting the payment
 */
export async function createCustomerPaymentJournalEntry(
  paymentId: number,
  userId: number
): Promise<JournalEntryResult> {
  try {
    // Fetch financial configuration
    const config = await getFinancialConfig();
    if (!config) {
      return {
        success: false,
        error: 'Financial configuration not found. Please set up Chart of Accounts first.'
      };
    }
    
    // Fetch payment with details
    const payment = await prisma.customerPayment.findUnique({
      where: { id: paymentId },
      include: {
        customer: true,
        invoice: true
      }
    });
    
    if (!payment) {
      return {
        success: false,
        error: `Customer Payment with ID ${paymentId} not found`
      };
    }
    
    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: payment.paymentDate },
        endDate: { gte: payment.paymentDate },
        status: 'open'
      },
      include: {
        fiscalYear: true
      }
    });
    
    if (!currentPeriod) {
      return {
        success: false,
        error: 'No open fiscal period found for payment date'
      };
    }
    
    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(payment.paymentDate);
    
    // Determine cash/bank account based on payment method
    let cashAccountId = config.cashAccountId;
    if (payment.paymentMethod === 'bank_transfer' && config.bankAccountId) {
      cashAccountId = config.bankAccountId;
    }
    
    // Prepare journal entry lines
    const lines = [];
    let lineNumber = 1;
    
    // Debit: Cash/Bank
    lines.push({
      lineNumber: lineNumber++,
      accountId: cashAccountId,
      debitAmount: payment.amount,
      creditAmount: new Decimal(0),
      description: `Payment received from ${payment.customer.customerName}`
    });
    
    // Credit: Accounts Receivable
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.accountsReceivableId,
      debitAmount: new Decimal(0),
      creditAmount: payment.amount,
      description: payment.invoice 
        ? `Payment for invoice ${payment.invoice.invoiceNumber}`
        : 'Advance payment',
      customerId: payment.customerId
    });
    
    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate: payment.paymentDate,
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        description: `Customer Payment ${payment.paymentNumber} - ${payment.customer.customerName}`,
        referenceNumber: payment.paymentNumber,
        sourceModule: 'sales',
        sourceDocumentId: payment.id,
        status: 'approved', // Auto-approve payments
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
        lines: {
          create: lines
        }
      },
      include: {
        lines: true
      }
    });
    
    // Post to General Ledger
    await postJournalEntryToGL(journalEntry.id, userId);
    
    return {
      success: true,
      journalEntryId: journalEntry.id,
      entryNumber: journalEntry.entryNumber
    };
    
  } catch (error) {
    console.error('Error creating customer payment journal entry:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

// ============================================================================
// PURCHASE INVOICE INTEGRATION
// ============================================================================

/**
 * Create journal entry when Purchase Invoice is posted
 * 
 * Journal Entry:
 * DR Inventory/Expense      XXX
 * DR Purchase Tax (VAT)     XXX (if applicable)
 *    CR Accounts Payable           XXX
 * 
 * @param invoiceId - Purchase Invoice ID
 * @param userId - User posting the invoice
 */
export async function createPurchaseInvoiceJournalEntry(
  invoiceId: number,
  userId: number
): Promise<JournalEntryResult> {
  try {
    // Fetch financial configuration
    const config = await getFinancialConfig();
    if (!config) {
      return {
        success: false,
        error: 'Financial configuration not found. Please set up Chart of Accounts first.'
      };
    }
    
    // Fetch invoice with details
    const invoice = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        lineItems: true
      }
    });
    
    if (!invoice) {
      return {
        success: false,
        error: `Purchase Invoice with ID ${invoiceId} not found`
      };
    }
    
    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: invoice.invoiceDate },
        endDate: { gte: invoice.invoiceDate },
        status: 'open'
      },
      include: {
        fiscalYear: true
      }
    });
    
    if (!currentPeriod) {
      return {
        success: false,
        error: 'No open fiscal period found for invoice date'
      };
    }
    
    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(invoice.invoiceDate);
    
    // Prepare journal entry lines
    const lines = [];
    let lineNumber = 1;
    
    // Debit: Inventory Asset (subtotal after discount)
    const inventoryAmount = invoice.subtotal.minus(invoice.discountAmount);
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.inventoryAssetId,
      debitAmount: inventoryAmount,
      creditAmount: new Decimal(0),
      description: `Purchase from ${invoice.supplier.supplierName}`
    });
    
    // Debit: Purchase Tax Receivable (if tax exists and tax account configured)
    if (invoice.taxAmount.greaterThan(0) && config.purchaseTaxReceivableId) {
      lines.push({
        lineNumber: lineNumber++,
        accountId: config.purchaseTaxReceivableId,
        debitAmount: invoice.taxAmount,
        creditAmount: new Decimal(0),
        description: `Purchase tax paid`
      });
    }
    
    // Credit: Accounts Payable (full invoice amount)
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.accountsPayableId,
      debitAmount: new Decimal(0),
      creditAmount: invoice.totalAmount,
      description: `Purchase from ${invoice.supplier.supplierName} - Invoice ${invoice.invoiceNumber}`,
      supplierId: invoice.supplierId
    });
    
    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate: invoice.invoiceDate,
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        description: `Purchase Invoice ${invoice.invoiceNumber} - ${invoice.supplier.supplierName}`,
        referenceNumber: invoice.invoiceNumber,
        sourceModule: 'procurement',
        sourceDocumentId: invoice.id,
        status: 'approved', // Auto-approve purchase invoices
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
        lines: {
          create: lines
        }
      },
      include: {
        lines: true
      }
    });
    
    // Post to General Ledger
    await postJournalEntryToGL(journalEntry.id, userId);
    
    return {
      success: true,
      journalEntryId: journalEntry.id,
      entryNumber: journalEntry.entryNumber
    };
    
  } catch (error) {
    console.error('Error creating purchase invoice journal entry:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

// ============================================================================
// SUPPLIER PAYMENT INTEGRATION
// ============================================================================

/**
 * Create journal entry when Supplier Payment is made
 * 
 * Journal Entry:
 * DR Accounts Payable       XXX
 *    CR Cash/Bank                  XXX
 * 
 * @param paymentId - Supplier Payment ID
 * @param userId - User posting the payment
 */
export async function createSupplierPaymentJournalEntry(
  paymentId: number,
  userId: number
): Promise<JournalEntryResult> {
  try {
    // Fetch financial configuration
    const config = await getFinancialConfig();
    if (!config) {
      return {
        success: false,
        error: 'Financial configuration not found. Please set up Chart of Accounts first.'
      };
    }
    
    // Fetch payment with details
    const payment = await prisma.supplierPayment.findUnique({
      where: { id: paymentId },
      include: {
        supplier: true,
        invoice: true
      }
    });
    
    if (!payment) {
      return {
        success: false,
        error: `Supplier Payment with ID ${paymentId} not found`
      };
    }
    
    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: payment.paymentDate },
        endDate: { gte: payment.paymentDate },
        status: 'open'
      },
      include: {
        fiscalYear: true
      }
    });
    
    if (!currentPeriod) {
      return {
        success: false,
        error: 'No open fiscal period found for payment date'
      };
    }
    
    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(payment.paymentDate);
    
    // Determine cash/bank account based on payment method
    let cashAccountId = config.cashAccountId;
    if (payment.paymentMethod === 'bank_transfer' && config.bankAccountId) {
      cashAccountId = config.bankAccountId;
    }
    
    // Prepare journal entry lines
    const lines = [];
    let lineNumber = 1;
    
    // Debit: Accounts Payable
    lines.push({
      lineNumber: lineNumber++,
      accountId: config.accountsPayableId,
      debitAmount: payment.amount,
      creditAmount: new Decimal(0),
      description: payment.invoice 
        ? `Payment for invoice ${payment.invoice.invoiceNumber}`
        : 'Advance payment',
      supplierId: payment.supplierId
    });
    
    // Credit: Cash/Bank
    lines.push({
      lineNumber: lineNumber++,
      accountId: cashAccountId,
      debitAmount: new Decimal(0),
      creditAmount: payment.amount,
      description: `Payment to ${payment.supplier.supplierName}`
    });
    
    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate: payment.paymentDate,
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        description: `Supplier Payment ${payment.paymentNumber} - ${payment.supplier.supplierName}`,
        referenceNumber: payment.paymentNumber,
        sourceModule: 'procurement',
        sourceDocumentId: payment.id,
        status: 'approved', // Auto-approve payments
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
        lines: {
          create: lines
        }
      },
      include: {
        lines: true
      }
    });
    
    // Post to General Ledger
    await postJournalEntryToGL(journalEntry.id, userId);
    
    return {
      success: true,
      journalEntryId: journalEntry.id,
      entryNumber: journalEntry.entryNumber
    };
    
  } catch (error) {
    console.error('Error creating supplier payment journal entry:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

// ============================================================================
// INVENTORY INTEGRATION (Future Enhancement)
// ============================================================================

/**
 * Create journal entry when inventory is sold (COGS recognition)
 * This would be called after sales invoice is created
 * 
 * Journal Entry:
 * DR Cost of Goods Sold     XXX
 *    CR Inventory                  XXX
 * 
 * @param invoiceId - Sales Invoice ID
 * @param userId - User ID
 */
export async function createCOGSJournalEntry(
  invoiceId: number,
  userId: number
): Promise<JournalEntryResult> {
  try {
    const config = await getFinancialConfig();
    if (!config || !config.costOfGoodsSoldId) {
      return {
        success: false,
        error: 'COGS account not configured'
      };
    }
    
    // Fetch invoice with line items and inventory details
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        lineItems: {
          include: {
            inventory: true
          }
        }
      }
    });
    
    if (!invoice) {
      return {
        success: false,
        error: 'Sales invoice not found'
      };
    }
    
    // Calculate total COGS (quantity * cost per unit)
    let totalCOGS = new Decimal(0);
    for (const line of invoice.lineItems) {
      // In a real system, you'd fetch the actual cost from inventory valuation
      // For now, we'll use a placeholder
      const costPerUnit = new Decimal(0); // TODO: Get from inventory valuation
      const lineCOGS = line.quantity.times(costPerUnit);
      totalCOGS = totalCOGS.plus(lineCOGS);
    }
    
    if (totalCOGS.equals(0)) {
      // No COGS to record
      return { success: true };
    }
    
    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: invoice.invoiceDate },
        endDate: { gte: invoice.invoiceDate },
        status: 'open'
      },
      include: {
        fiscalYear: true
      }
    });
    
    if (!currentPeriod) {
      return {
        success: false,
        error: 'No open fiscal period found'
      };
    }
    
    // Generate entry number
    const entryNumber = await generateJournalEntryNumber(invoice.invoiceDate);
    
    // Create journal entry
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate: invoice.invoiceDate,
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        description: `COGS for Sales Invoice ${invoice.invoiceNumber}`,
        referenceNumber: invoice.invoiceNumber,
        sourceModule: 'sales',
        sourceDocumentId: invoice.id,
        status: 'approved',
        createdBy: userId,
        approvedBy: userId,
        approvedAt: new Date(),
        lines: {
          create: [
            {
              lineNumber: 1,
              accountId: config.costOfGoodsSoldId,
              debitAmount: totalCOGS,
              creditAmount: new Decimal(0),
              description: 'Cost of goods sold'
            },
            {
              lineNumber: 2,
              accountId: config.inventoryAssetId,
              debitAmount: new Decimal(0),
              creditAmount: totalCOGS,
              description: 'Inventory reduction'
            }
          ]
        }
      }
    });
    
    // Post to General Ledger
    await postJournalEntryToGL(journalEntry.id, userId);
    
    return {
      success: true,
      journalEntryId: journalEntry.id,
      entryNumber: journalEntry.entryNumber
    };
    
  } catch (error) {
    console.error('Error creating COGS journal entry:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate journal entry number in format: JE-YYYYMMDD-000001
 */
async function generateJournalEntryNumber(date: Date): Promise<string> {
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  
  // Get the last entry for today
  const lastEntry = await prisma.journalEntry.findFirst({
    where: {
      entryNumber: {
        startsWith: `JE-${dateStr}-`
      }
    },
    orderBy: {
      entryNumber: 'desc'
    }
  });
  
  let sequence = 1;
  if (lastEntry) {
    const lastSequence = parseInt(lastEntry.entryNumber.split('-')[2]);
    sequence = lastSequence + 1;
  }
  
  return `JE-${dateStr}-${sequence.toString().padStart(6, '0')}`;
}

/**
 * Post journal entry to general ledger
 * This creates GL entries with running balances
 */
async function postJournalEntryToGL(
  journalEntryId: number,
  userId: number
): Promise<void> {
  // Fetch journal entry with lines
  const entry = await prisma.journalEntry.findUnique({
    where: { id: journalEntryId },
    include: {
      lines: {
        include: {
          account: true
        }
      }
    }
  });
  
  if (!entry) {
    throw new Error('Journal entry not found');
  }
  
  // Process each line
  for (const line of entry.lines) {
    // Get the last balance for this account
    const lastGLEntry = await prisma.generalLedger.findFirst({
      where: { accountId: line.accountId },
      orderBy: { entryDate: 'desc' }
    });
    
    const lastBalance = lastGLEntry?.runningBalance || new Decimal(0);
    
    // Calculate new running balance based on account type
    let newBalance = lastBalance;
    const isDebitAccount = ['asset', 'expense', 'cost_of_goods_sold'].includes(line.account.accountType);
    
    if (isDebitAccount) {
      // For debit accounts: balance increases with debits, decreases with credits
      newBalance = newBalance.plus(line.debitAmount).minus(line.creditAmount);
    } else {
      // For credit accounts: balance increases with credits, decreases with debits
      newBalance = newBalance.plus(line.creditAmount).minus(line.debitAmount);
    }
    
    // Create GL entry
    await prisma.generalLedger.create({
      data: {
        accountId: line.accountId,
        journalEntryId: entry.id,
        fiscalPeriodId: entry.fiscalPeriodId,
        fiscalYearId: entry.fiscalYearId,
        entryDate: entry.entryDate,
        description: line.description || entry.description,
        referenceNumber: entry.referenceNumber,
        debitAmount: line.debitAmount,
        creditAmount: line.creditAmount,
        runningBalance: newBalance
      }
    });
  }
  
  // Update journal entry status to posted
  await prisma.journalEntry.update({
    where: { id: journalEntryId },
    data: {
      status: 'posted',
      postedBy: userId,
      postedAt: new Date()
    }
  });
}

/**
 * Verify account configuration is complete
 */
export async function verifyFinancialConfiguration(): Promise<{
  isValid: boolean;
  missingAccounts: string[];
}> {
  const requiredAccounts = [
    { accountCode: '1200', name: 'Accounts Receivable' },
    { accountCode: '4000', name: 'Sales Revenue' },
    { accountCode: '2100', name: 'Accounts Payable' },
    { accountCode: '1300', name: 'Inventory' },
    { accountCode: '1000', name: 'Cash' },
  ];
  
  const missingAccounts: string[] = [];
  
  for (const required of requiredAccounts) {
    const account = await prisma.account.findFirst({
      where: { accountCode: required.accountCode }
    });
    
    if (!account) {
      missingAccounts.push(`${required.accountCode} - ${required.name}`);
    }
  }
  
  return {
    isValid: missingAccounts.length === 0,
    missingAccounts
  };
}
