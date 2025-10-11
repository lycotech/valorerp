/**
 * Suppliers API
 * GET /api/procurement/suppliers - List all suppliers
 * POST /api/procurement/suppliers - Create new supplier
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const isActive = searchParams.get('isActive');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: any = {};

    if (search) {
      where.OR = [
        { supplierName: { contains: search } },
        { supplierCode: { contains: search } },
        { email: { contains: search } },
      ];
    }

    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        orderBy: {
          supplierName: 'asc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.supplier.count({ where }),
    ]);

    return NextResponse.json({
      suppliers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('Error fetching suppliers:', error);
    return NextResponse.json(
      { error: 'Failed to fetch suppliers', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
    } = body;

    // Validation
    if (!supplierName) {
      return NextResponse.json(
        { error: 'Supplier name is required' },
        { status: 400 }
      );
    }

    // Generate supplier code
    const lastSupplier = await prisma.supplier.findFirst({
      orderBy: { id: 'desc' },
      select: { supplierCode: true },
    });

    let nextNumber = 1;
    if (lastSupplier) {
      const match = lastSupplier.supplierCode.match(/SUP-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }

    const supplierCode = `SUP-${String(nextNumber).padStart(4, '0')}`;

    // Create supplier
    const supplier = await prisma.supplier.create({
      data: {
        supplierCode,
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
      },
    });

    return NextResponse.json(supplier, { status: 201 });
  } catch (error: any) {
    console.error('Error creating supplier:', error);
    return NextResponse.json(
      { error: 'Failed to create supplier', details: error.message },
      { status: 500 }
    );
  }
}
