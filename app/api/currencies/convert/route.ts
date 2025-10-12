import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { convertCurrency } from '@/lib/currency-utils';

// GET /api/currencies/convert?amount=100&from=1&to=2&date=2025-01-01
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const amount = searchParams.get('amount');
    const fromCurrencyId = searchParams.get('from');
    const toCurrencyId = searchParams.get('to');
    const dateStr = searchParams.get('date');

    // Validate required parameters
    if (!amount || !fromCurrencyId || !toCurrencyId) {
      return NextResponse.json(
        { 
          error: 'Missing required parameters',
          required: ['amount', 'from', 'to']
        },
        { status: 400 }
      );
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 0) {
      return NextResponse.json(
        { error: 'Invalid amount' },
        { status: 400 }
      );
    }

    const fromId = parseInt(fromCurrencyId);
    const toId = parseInt(toCurrencyId);

    if (isNaN(fromId) || isNaN(toId)) {
      return NextResponse.json(
        { error: 'Invalid currency IDs' },
        { status: 400 }
      );
    }

    // Parse date if provided
    const date = dateStr ? new Date(dateStr) : undefined;

    // Perform conversion
    const result = await convertCurrency(numAmount, fromId, toId, date);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error converting currency:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to convert currency' },
      { status: 500 }
    );
  }
}

// POST /api/currencies/convert - Batch conversion
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { conversions } = body;

    if (!Array.isArray(conversions) || conversions.length === 0) {
      return NextResponse.json(
        { error: 'conversions array is required' },
        { status: 400 }
      );
    }

    if (conversions.length > 100) {
      return NextResponse.json(
        { error: 'Maximum 100 conversions per request' },
        { status: 400 }
      );
    }

    // Process all conversions
    const results = await Promise.all(
      conversions.map(async (conv: any) => {
        try {
          const { amount, fromCurrencyId, toCurrencyId, date } = conv;
          
          if (!amount || !fromCurrencyId || !toCurrencyId) {
            return {
              error: 'Missing required fields',
              input: conv
            };
          }

          const parseDate = date ? new Date(date) : undefined;
          
          const result = await convertCurrency(
            amount,
            fromCurrencyId,
            toCurrencyId,
            parseDate
          );

          return {
            success: true,
            input: conv,
            result
          };
        } catch (error: any) {
          return {
            success: false,
            error: error.message,
            input: conv
          };
        }
      })
    );

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    return NextResponse.json({
      results,
      summary: {
        total: conversions.length,
        successful: successCount,
        failed: failureCount
      }
    });
  } catch (error: any) {
    console.error('Error in batch conversion:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to process conversions' },
      { status: 500 }
    );
  }
}
