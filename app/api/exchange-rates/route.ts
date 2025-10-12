import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for exchange rate
const exchangeRateSchema = z.object({
  fromCurrencyId: z.number().int().positive(),
  toCurrencyId: z.number().int().positive(),
  rate: z.number().positive(),
  effectiveDate: z.string().or(z.date()),
  source: z.string().max(50).optional(),
  notes: z.string().optional()
}).refine((data) => data.fromCurrencyId !== data.toCurrencyId, {
  message: "From and To currencies must be different"
});

// GET /api/exchange-rates - List exchange rates
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const fromCurrencyId = searchParams.get('fromCurrencyId');
    const toCurrencyId = searchParams.get('toCurrencyId');
    const fromDate = searchParams.get('fromDate');
    const toDate = searchParams.get('toDate');
    const latest = searchParams.get('latest') === 'true';

    // Build filter
    const where: any = {};
    
    if (fromCurrencyId) {
      where.fromCurrencyId = parseInt(fromCurrencyId);
    }
    
    if (toCurrencyId) {
      where.toCurrencyId = parseInt(toCurrencyId);
    }
    
    if (fromDate || toDate) {
      where.effectiveDate = {};
      if (fromDate) {
        where.effectiveDate.gte = new Date(fromDate);
      }
      if (toDate) {
        where.effectiveDate.lte = new Date(toDate);
      }
    }

    let exchangeRates;

    if (latest && fromCurrencyId && toCurrencyId) {
      // Get the latest rate for specific currency pair
      exchangeRates = await prisma.exchangeRate.findFirst({
        where,
        include: {
          fromCurrency: true,
          toCurrency: true,
          creator: {
            select: {
              id: true,
              username: true,
              email: true
            }
          }
        },
        orderBy: {
          effectiveDate: 'desc'
        }
      });

      return NextResponse.json(exchangeRates || null);
    }

    // Get all matching rates
    exchangeRates = await prisma.exchangeRate.findMany({
      where,
      include: {
        fromCurrency: true,
        toCurrency: true,
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      },
      orderBy: [
        { effectiveDate: 'desc' },
        { fromCurrency: { code: 'asc' } },
        { toCurrency: { code: 'asc' } }
      ],
      take: 100 // Limit to prevent huge responses
    });

    return NextResponse.json({
      exchangeRates,
      total: exchangeRates.length
    });
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch exchange rates' },
      { status: 500 }
    );
  }
}

// POST /api/exchange-rates - Create new exchange rate
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    // Validate input
    const validatedData = exchangeRateSchema.parse(body);

    // Convert effectiveDate to Date object
    const effectiveDate = new Date(validatedData.effectiveDate);
    effectiveDate.setHours(0, 0, 0, 0); // Normalize to start of day

    // Check if currencies exist
    const [fromCurrency, toCurrency] = await Promise.all([
      prisma.currency.findUnique({ where: { id: validatedData.fromCurrencyId } }),
      prisma.currency.findUnique({ where: { id: validatedData.toCurrencyId } })
    ]);

    if (!fromCurrency || !toCurrency) {
      return NextResponse.json(
        { error: 'One or both currencies not found' },
        { status: 404 }
      );
    }

    // Check if rate already exists for this date
    const existing = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrencyId: validatedData.fromCurrencyId,
        toCurrencyId: validatedData.toCurrencyId,
        effectiveDate
      }
    });

    if (existing) {
      return NextResponse.json(
        { 
          error: `Exchange rate for ${fromCurrency.code} to ${toCurrency.code} already exists for this date`,
          existingRate: existing
        },
        { status: 400 }
      );
    }

    // Create exchange rate
    const exchangeRate = await prisma.exchangeRate.create({
      data: {
        fromCurrencyId: validatedData.fromCurrencyId,
        toCurrencyId: validatedData.toCurrencyId,
        rate: validatedData.rate,
        effectiveDate,
        source: validatedData.source || 'Manual',
        notes: validatedData.notes,
        createdBy: session.user.id
      },
      include: {
        fromCurrency: true,
        toCurrency: true,
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    return NextResponse.json(exchangeRate, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Error creating exchange rate:', error);
    return NextResponse.json(
      { error: 'Failed to create exchange rate' },
      { status: 500 }
    );
  }
}

// PUT /api/exchange-rates - Update exchange rate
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
        { error: 'Exchange rate ID is required' },
        { status: 400 }
      );
    }

    // Validate update data
    const validatedData = exchangeRateSchema.partial().parse(updateData);

    // Check if exchange rate exists
    const existing = await prisma.exchangeRate.findUnique({
      where: { id: parseInt(id) }
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Exchange rate not found' },
        { status: 404 }
      );
    }

    // Prepare update data
    const updatePayload: any = {};
    
    if (validatedData.rate !== undefined) {
      updatePayload.rate = validatedData.rate;
    }
    
    if (validatedData.effectiveDate !== undefined) {
      const effectiveDate = new Date(validatedData.effectiveDate);
      effectiveDate.setHours(0, 0, 0, 0);
      updatePayload.effectiveDate = effectiveDate;
    }
    
    if (validatedData.source !== undefined) {
      updatePayload.source = validatedData.source;
    }
    
    if (validatedData.notes !== undefined) {
      updatePayload.notes = validatedData.notes;
    }

    // Update exchange rate
    const exchangeRate = await prisma.exchangeRate.update({
      where: { id: parseInt(id) },
      data: updatePayload,
      include: {
        fromCurrency: true,
        toCurrency: true,
        creator: {
          select: {
            id: true,
            username: true,
            email: true
          }
        }
      }
    });

    return NextResponse.json(exchangeRate);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      );
    }
    
    console.error('Error updating exchange rate:', error);
    return NextResponse.json(
      { error: 'Failed to update exchange rate' },
      { status: 500 }
    );
  }
}

// DELETE /api/exchange-rates - Delete exchange rate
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
        { error: 'Exchange rate ID is required' },
        { status: 400 }
      );
    }

    // Check if exchange rate exists
    const exchangeRate = await prisma.exchangeRate.findUnique({
      where: { id: parseInt(id) }
    });

    if (!exchangeRate) {
      return NextResponse.json(
        { error: 'Exchange rate not found' },
        { status: 404 }
      );
    }

    // Delete exchange rate
    await prisma.exchangeRate.delete({
      where: { id: parseInt(id) }
    });

    return NextResponse.json({
      message: 'Exchange rate deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting exchange rate:', error);
    return NextResponse.json(
      { error: 'Failed to delete exchange rate' },
      { status: 500 }
    );
  }
}
