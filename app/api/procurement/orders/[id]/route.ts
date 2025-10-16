import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { DocumentStatus } from '@prisma/client';

// GET /api/procurement/orders/[id] - Get purchase order details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const orderId = parseInt(resolvedParams.id);

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: {
        supplier: true,
        requisition: {
          select: {
            id: true,
            requisitionNumber: true,
            requisitionDate: true
          }
        },
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        },
        lineItems: {
          include: {
            inventory: {
              select: {
                id: true,
                barcode: true,
                itemName: true,
                category: true,
                baseUnit: true
              }
            },
            grnLines: {
              select: {
                id: true,
                quantityReceived: true,
                grnId: true,
                grn: {
                  select: {
                    grnNumber: true,
                    receiptDate: true
                  }
                }
              }
            }
          }
        },
        goodsReceipts: {
          select: {
            id: true,
            grnNumber: true,
            receiptDate: true,
            status: true
          },
          orderBy: { receiptDate: 'desc' }
        },
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            totalAmount: true,
            paymentStatus: true
          },
          orderBy: { invoiceDate: 'desc' }
        }
      }
    });

    if (!order) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    // Calculate fulfillment status
    const lineItemsWithStatus = order.lineItems.map((line: any) => {
      const totalReceived = line.grnLines.reduce(
        (sum: number, grn: any) => sum + parseFloat(grn.quantityReceived.toString()),
        0
      );
      const quantityOrdered = parseFloat(line.quantity.toString());
      const percentReceived = quantityOrdered > 0 
        ? (totalReceived / quantityOrdered) * 100 
        : 0;

      return {
        ...line,
        totalReceived,
        percentReceived,
        status: totalReceived === 0 
          ? 'not_received' 
          : totalReceived >= quantityOrdered 
            ? 'fully_received' 
            : 'partially_received'
      };
    });

    return NextResponse.json({
      ...order,
      lineItems: lineItemsWithStatus
    });
  } catch (error) {
    console.error('Error fetching purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to fetch purchase order' },
      { status: 500 }
    );
  }
}

// PATCH /api/procurement/orders/[id] - Update purchase order
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const orderId = parseInt(resolvedParams.id);
    const data = await request.json();

    // Check if order exists and is editable
    const existingOrder = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: {
        goodsReceipts: true,
        invoices: true
      }
    });

    if (!existingOrder) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    // Prevent editing if already received or invoiced
    if (existingOrder.goodsReceipts.length > 0) {
      return NextResponse.json(
        { error: 'Cannot edit order that has been partially or fully received' },
        { status: 400 }
      );
    }

    if (existingOrder.invoices.length > 0) {
      return NextResponse.json(
        { error: 'Cannot edit order that has been invoiced' },
        { status: 400 }
      );
    }

    const {
      supplierId,
      orderDate,
      requiredDate,
      status,
      lineItems,
      notes,
      terms
    } = data;

    // If updating line items, recalculate totals
    let updateData: any = {
      orderDate: orderDate ? new Date(orderDate) : undefined,
      requiredDate: requiredDate ? new Date(requiredDate) : undefined,
      status: status as DocumentStatus,
      notes,
      terms
    };

    if (supplierId) {
      updateData.supplierId = parseInt(supplierId);
    }

    if (lineItems && lineItems.length > 0) {
      let subtotal = 0;
      const processedLineItems = lineItems.map((item: any) => {
        const quantity = parseFloat(item.quantity);
        const unitPrice = parseFloat(item.unitPrice);
        const discountPercent = parseFloat(item.discountPercent || 0);
        const lineTotal = quantity * unitPrice * (1 - discountPercent / 100);
        subtotal += lineTotal;

        return {
          inventoryId: item.inventoryId,
          quantity,
          unitPrice,
          discountPercent,
          lineTotal,
          notes: item.notes || null
        };
      });

      updateData.subtotal = subtotal;
      updateData.totalAmount = subtotal;

      // Delete existing line items and create new ones
      await prisma.purchaseOrderLine.deleteMany({
        where: { orderId }
      });

      updateData.lineItems = {
        create: processedLineItems
      };
    }

    const updatedOrder = await prisma.purchaseOrder.update({
      where: { id: orderId },
      data: updateData,
      include: {
        supplier: true,
        lineItems: {
          include: {
            inventory: true
          }
        },
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    return NextResponse.json(updatedOrder);
  } catch (error) {
    console.error('Error updating purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to update purchase order' },
      { status: 500 }
    );
  }
}

// DELETE /api/procurement/orders/[id] - Delete purchase order
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const orderId = parseInt(resolvedParams.id);

    // Check if order exists and can be deleted
    const existingOrder = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: {
        goodsReceipts: true,
        invoices: true
      }
    });

    if (!existingOrder) {
      return NextResponse.json(
        { error: 'Purchase order not found' },
        { status: 404 }
      );
    }

    // Prevent deletion if already received or invoiced
    if (existingOrder.goodsReceipts.length > 0 || existingOrder.invoices.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete order that has been received or invoiced' },
        { status: 400 }
      );
    }

    await prisma.purchaseOrder.delete({
      where: { id: orderId }
    });

    return NextResponse.json({ message: 'Purchase order deleted successfully' });
  } catch (error) {
    console.error('Error deleting purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to delete purchase order' },
      { status: 500 }
    );
  }
}
