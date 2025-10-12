import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for currency
const currencySchema = z.object({
  code: z.string().length(3).toUpperCase(),
  name: z.string().min(1).max(100),
  symbol: z.string().min(1).max(10),
  decimalPlaces: z.number().int().min(0).max(8).default(2),
  isActive: z.boolean().default(true),
  isBaseCurrency: z.boolean().default(false)
});

// GET /api/currencies - List all currencies
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const isActive = searchParams.get('isActive');
    const search = searchParams.get('search');
    const isBaseCurrency = searchParams.get('isBaseCurrency');

    // Build filter
    const where: any = {};
    
    if (isActive !== null) {
      where.isActive = isActive === 'true';
    }
    
    if (isBaseCurrency !== null) {
      where.isBaseCurrency = isBaseCurrency === 'true';
    }
    
    if (search) {
      where.OR = [
        { code: { contains: search } },
        { name: { contains: search } },
        { symbol: { contains: search } }
      ];
    }

    const currencies = await prisma.currency.findMany({
      where,
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        },
        _count: {
          select: {
            salesInvoices: true,
            purchaseInvoices: true,
            exchangeRatesFrom: true,
            exchangeRatesTo: true
          }
        }
      },
      orderBy: [
        { isBaseCurrency: 'desc' },
        { isActive: 'desc' },
        { code: 'asc' }
      ]
    });

    return NextResponse.json({
      currencies,
      total: currencies.length
    });
  } catch (error) {
    console.error('Error fetching currencies:', error);
    return NextResponse.json(
      { error: 'Failed to fetch currencies' },
      { status: 500 }
    );
  }
}

// POST /api/currencies - Create new currency
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    // Validate input
    const validatedData = currencySchema.parse(body);

    // Check if currency code already exists
    const existing = await prisma.currency.findUnique({
      where: { code: validatedData.code }
    });

    if (existing) {
      return NextResponse.json(
        { error: `Currency code ${validatedData.code} already exists` },
        { status: 400 }
      );
    }

    // If setting as base currency, unset others
    if (validatedData.isBaseCurrency) {
      await prisma.currency.updateMany({
        where: { isBaseCurrency: true },
        data: { isBaseCurrency: false }
      });
    }

    // Create currency
    const currency = await prisma.currency.create({
      data: {
        ...validatedData,
        createdBy: session.user.id
      },
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    return NextResponse.json(currency, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Error creating currency:', error);
    return NextResponse.json(
      { error: 'Failed to create currency' },
      { status: 500 }
    );
  }
}

// PUT /api/currencies - Update currency
export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Currency ID is required' },
        { status: 400 }
      );
    }

    // Validate update data
    const validatedData = currencySchema.partial().parse(updateData);

    // Check if currency exists
    const existing = await prisma.currency.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Currency not found' },
        { status: 404 }
      );
    }

    // If setting as base currency, unset others
    if (validatedData.isBaseCurrency) {
      await prisma.currency.updateMany({
        where: { 
          isBaseCurrency: true,
          id: { not: parseInt(id) }
        },
        data: { isBaseCurrency: false }
      });
    }

    // Prevent unsetting base currency without setting another
    if (validatedData.isBaseCurrency === false && existing.isBaseCurrency) {
      const otherBaseCurrency = await prisma.currency.findFirst({
        where: {
          isBaseCurrency: true,
          id: { not: parseInt(id) }
        }
      });

      if (!otherBaseCurrency) {
        return NextResponse.json(
          { error: 'Cannot deactivate the only base currency. Set another currency as base first.' },
          { status: 400 }
        );
      }
    }

    // Update currency
    const currency = await prisma.currency.update({
      where: { id: parseInt(id) },
      data: validatedData,
      include: {
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    return NextResponse.json(currency);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Error updating currency:', error);
    return NextResponse.json(
      { error: 'Failed to update currency' },
      { status: 500 }
    );
  }
}

// DELETE /api/currencies/:id - Deactivate currency (soft delete)
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Currency ID is required' },
        { status: 400 }
      );
    }

    // Check if currency exists
    const currency = await prisma.currency.findUnique({
      where: { id: parseInt(id) },
      include: {
        _count: {
          select: {
            salesInvoices: true,
            purchaseInvoices: true,
            customerPayments: true,
            supplierPayments: true,
            journalEntries: true
          }
        }
      }
    });

    if (!currency) {
      return NextResponse.json(
        { error: 'Currency not found' },
        { status: 404 }
      );
    }

    // Prevent deleting base currency
    if (currency.isBaseCurrency) {
      return NextResponse.json(
        { error: 'Cannot deactivate base currency. Set another currency as base first.' },
        { status: 400 }
      );
    }

    // Check if currency is in use
    const usageCount = 
      currency._count.salesInvoices +
      currency._count.purchaseInvoices +
      currency._count.customerPayments +
      currency._count.supplierPayments +
      currency._count.journalEntries;

    if (usageCount > 0) {
      // Soft delete - just deactivate
      const deactivated = await prisma.currency.update({
        where: { id: parseInt(id) },
        data: { isActive: false }
      });

      return NextResponse.json({
        message: 'Currency deactivated (in use by transactions)',
        currency: deactivated,
        usageCount
      });
    }

    // Hard delete if not in use
    await prisma.currency.delete({
      where: { id: parseInt(id) }
    });

    return NextResponse.json({
      message: 'Currency deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting currency:', error);
    return NextResponse.json(
      { error: 'Failed to delete currency' },
      { status: 500 }
    );
  }
}
