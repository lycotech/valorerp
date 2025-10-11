import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { DocumentStatus, Prisma } from '@prisma/client';

// GET /api/procurement/orders - List purchase orders with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const supplierId = searchParams.get('supplierId') || '';
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    // Build filter conditions
    const where: Prisma.PurchaseOrderWhereInput = {};

    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { supplier: { supplierName: { contains: search } } },
        { notes: { contains: search } }
      ];
    }

    if (status) {
      where.status = status as DocumentStatus;
    }

    if (supplierId) {
      where.supplierId = parseInt(supplierId);
    }

    if (startDate || endDate) {
      where.orderDate = {};
      if (startDate) {
        where.orderDate.gte = new Date(startDate);
      }
      if (endDate) {
        where.orderDate.lte = new Date(endDate);
      }
    }

    // Get orders with pagination
    const [orders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        include: {
          supplier: {
            select: {
              id: true,
              supplierCode: true,
              supplierName: true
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
            select: {
              id: true
            }
          },
          _count: {
            select: {
              goodsReceipts: true,
              invoices: true
            }
          }
        },
        orderBy: { orderDate: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.purchaseOrder.count({ where })
    ]);

    return NextResponse.json({
      orders,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching purchase orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch purchase orders' },
      { status: 500 }
    );
  }
}

// POST /api/procurement/orders - Create purchase order
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await request.json();
    const {
      supplierId,
      requisitionId,
      orderDate,
      requiredDate,
      status,
      lineItems,
      notes,
      terms
    } = data;

    // Validate required fields
    if (!supplierId || !lineItems || lineItems.length === 0) {
      return NextResponse.json(
        { error: 'Supplier and at least one line item are required' },
        { status: 400 }
      );
    }

    // Calculate totals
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

    // For now, no tax on purchase orders (will be on invoice)
    const taxAmount = 0;
    const discountAmount = 0;
    const totalAmount = subtotal;

    // Generate order number
    const count = await prisma.purchaseOrder.count();
    const orderNumber = `PO-${String(count + 1).padStart(6, '0')}`;

    // Create purchase order with line items
    const order = await prisma.purchaseOrder.create({
      data: {
        orderNumber,
        supplierId: parseInt(supplierId),
        requisitionId: requisitionId ? parseInt(requisitionId) : null,
        orderDate: orderDate ? new Date(orderDate) : new Date(),
        requiredDate: requiredDate ? new Date(requiredDate) : null,
        status: (status as DocumentStatus) || 'draft',
        subtotal,
        taxAmount,
        discountAmount,
        totalAmount,
        notes: notes || null,
        terms: terms || null,
        createdBy: session.user.id,
        lineItems: {
          create: processedLineItems
        }
      },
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

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error('Error creating purchase order:', error);
    return NextResponse.json(
      { error: 'Failed to create purchase order' },
      { status: 500 }
    );
  }
}
