/**
 * Supplier Detail API
 * GET /api/procurement/suppliers/[id] - Get supplier details
 * PUT /api/procurement/suppliers/[id] - Update supplier
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;

    const supplierId = parseInt(resolvedParams.id);

    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
      include: {
        purchaseOrders: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            totalAmount: true,
            status: true,
          },
        },
        invoices: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            totalAmount: true,
            status: true,
          },
        },
        payments: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            paymentNumber: true,
            paymentDate: true,
            amount: true,
          },
        },
      },
    });

    if (!supplier) {
      return NextResponse.json(
        { error: 'Supplier not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(supplier);
  } catch (error: any) {
    console.error('Error fetching supplier:', error);
    return NextResponse.json(
      { error: 'Failed to fetch supplier', details: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const supplierId = parseInt(resolvedParams.id);
    const body = await request.json();

    const {
      supplierName,
      contactPerson,
      email,
      phone,
      address,
      city,
      state,
      country,
      postalCode,
      taxId,
      paymentTerms,
      bankName,
      bankAccount,
      notes,
      isActive,
    } = body;

    // Check if supplier exists
    const existingSupplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!existingSupplier) {
      return NextResponse.json(
        { error: 'Supplier not found' },
        { status: 404 }
      );
    }

    // Update supplier
    const supplier = await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        supplierName,
        contactPerson,
        email,
        phone,
        address,
        city,
        state,
        country,
        postalCode,
        taxId,
        paymentTerms,
        bankName,
        bankAccount,
        notes,
        isActive,
      },
    });

    return NextResponse.json(supplier);
  } catch (error: any) {
    console.error('Error updating supplier:', error);
    return NextResponse.json(
      { error: 'Failed to update supplier', details: error.message },
      { status: 500 }
    );
  }
}
