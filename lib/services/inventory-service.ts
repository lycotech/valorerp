/**
 * Inventory Service
 * Handles inventory operations related to sales returns and restocking
 */

import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { decimalToNumber } from '@/lib/decimal-utils';

/**
 * Process inventory replenishment for an approved sales return
 * Updates inventory quantities and creates transaction logs
 */
export async function processReturnInventory(returnId: number) {
  try {
    // Fetch the return with all line items
    const salesReturn = await prisma.salesReturn.findUnique({
      where: { id: returnId },
      include: {
        lineItems: {
          include: {
            inventory: true,
          },
        },
      },
    });

    if (!salesReturn) {
      throw new Error('Sales return not found');
    }

    // Only process approved returns
    if (salesReturn.status !== 'approved') {
      throw new Error('Only approved returns can be processed for inventory');
    }

    let linesProcessed = 0;

    // Process each return line
    for (const line of salesReturn.lineItems) {
      const quantityToRestock = decimalToNumber(line.quantityAccepted) || 0;

      // Skip if no quantity to restock
      if (quantityToRestock <= 0) {
        continue;
      }

      // Verify inventory item exists
      if (!line.inventory) {
        console.warn(`Inventory item not found for return line ${line.id}`);
        continue;
      }

      // Update inventory stock quantity
      await prisma.inventory.update({
        where: { id: line.inventoryId },
        data: {
          stockQty: {
            increment: quantityToRestock,
          },
          updatedAt: new Date(),
        },
      });

      // Create stock transaction log
      await prisma.stockTransaction.create({
        data: {
          inventoryId: line.inventoryId,
          transactionType: 'adjustment',
          quantity: new Prisma.Decimal(quantityToRestock),
          referenceDoc: salesReturn.returnNumber,
          reason: `Stock returned from sales return ${salesReturn.returnNumber}. Item condition: ${line.condition || 'N/A'}`,
          transactionDate: new Date(),
          processedBy: salesReturn.approvedBy || salesReturn.createdBy,
          toWarehouseId: line.restockedToWarehouse,
        },
      });

      linesProcessed++;
    }

    // Mark return as restocked
    await prisma.salesReturn.update({
      where: { id: returnId },
      data: {
        inventoryRestocked: true,
      },
    });

    return {
      success: true,
      message: `Successfully processed inventory for return ${salesReturn.returnNumber}`,
      linesProcessed,
    };
  } catch (error) {
    console.error('Error processing return inventory:', error);
    throw error;
  }
}

