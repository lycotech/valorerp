import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all accounts or filter by type/status
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const accountType = searchParams.get("accountType");
    const accountSubType = searchParams.get("accountSubType");
    const isActive = searchParams.get("isActive");
    const parentAccountId = searchParams.get("parentAccountId");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: any = {};
    
    if (accountType) {
      where.accountType = accountType;
    }
    
    if (accountSubType) {
      where.accountSubType = accountSubType;
    }
    
    if (isActive !== null && isActive !== undefined) {
      where.isActive = isActive === "true";
    }
    
    if (parentAccountId === "null") {
      where.parentAccountId = null; // Root accounts only
    } else if (parentAccountId) {
      where.parentAccountId = parseInt(parentAccountId);
    }
    
    if (search) {
      where.OR = [
        { accountCode: { contains: search, mode: "insensitive" } },
        { accountName: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.account.count({ where });

    // Get accounts with pagination
    const accounts = await prisma.account.findMany({
      where,
      include: {
        parentAccount: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
          },
        },
        childAccounts: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
            accountType: true,
            isActive: true,
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: [
        { accountCode: "asc" },
      ],
      skip,
      take: limit,
    });

    return NextResponse.json({
      accounts,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching accounts:", error);
    return NextResponse.json(
      { error: "Failed to fetch accounts" },
      { status: 500 }
    );
  }
}

// POST - Create a new account
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["accountCode", "accountName", "accountType"];
    for (const field of requiredFields) {
      if (!data[field]) {
        return NextResponse.json(
          { error: `${field} is required` },
          { status: 400 }
        );
      }
    }

    // Check if account code already exists
    const existingAccount = await prisma.account.findUnique({
      where: { accountCode: data.accountCode },
    });

    if (existingAccount) {
      return NextResponse.json(
        { error: "Account code already exists" },
        { status: 400 }
      );
    }

    // If parent account is specified, validate it exists and calculate level
    let level = 1;
    if (data.parentAccountId) {
      const parentAccount = await prisma.account.findUnique({
        where: { id: parseInt(data.parentAccountId) },
      });

      if (!parentAccount) {
        return NextResponse.json(
          { error: "Parent account not found" },
          { status: 404 }
        );
      }

      // Child account must be same type as parent
      if (parentAccount.accountType !== data.accountType) {
        return NextResponse.json(
          { error: "Child account must have the same type as parent account" },
          { status: 400 }
        );
      }

      level = parentAccount.level + 1;
    }

    // Create account
    const account = await prisma.account.create({
      data: {
        accountCode: data.accountCode,
        accountName: data.accountName,
        accountType: data.accountType,
        accountSubType: data.accountSubType || null,
        parentAccountId: data.parentAccountId ? parseInt(data.parentAccountId) : null,
        level,
        description: data.description || null,
        openingBalance: data.openingBalance ? parseFloat(data.openingBalance) : 0,
        currentBalance: data.openingBalance ? parseFloat(data.openingBalance) : 0,
        currency: data.currency || "USD",
        taxable: data.taxable || false,
        reconcilable: data.reconcilable || false,
        isActive: data.isActive !== false,
        createdBy: session.user.id,
      },
      include: {
        parentAccount: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      account,
      message: "Account created successfully",
    });
  } catch (error) {
    console.error("Error creating account:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}