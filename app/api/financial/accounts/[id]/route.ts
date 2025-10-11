import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single account by ID
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const accountId = parseInt(id);

    if (isNaN(accountId)) {
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }

    const account = await prisma.account.findUnique({
      where: { id: accountId },
      include: {
        parentAccount: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
            accountType: true,
          },
        },
        childAccounts: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
            accountType: true,
            accountSubType: true,
            currentBalance: true,
            isActive: true,
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    return NextResponse.json({ account });
  } catch (error) {
    console.error("Error fetching account:", error);
    return NextResponse.json(
      { error: "Failed to fetch account" },
      { status: 500 }
    );
  }
}

// PATCH - Update an account
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const accountId = parseInt(id);

    if (isNaN(accountId)) {
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if account exists
    const existing = await prisma.account.findUnique({
      where: { id: accountId },
      include: { journalLines: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    // Prevent changing account type if there are journal entries
    if (data.accountType && data.accountType !== existing.accountType && existing.journalLines.length > 0) {
      return NextResponse.json(
        { error: "Cannot change account type for accounts with journal entries" },
        { status: 400 }
      );
    }

    // If changing parent account, validate
    let level = existing.level;
    if (data.parentAccountId !== undefined) {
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

        // Prevent circular reference
        if (parseInt(data.parentAccountId) === accountId) {
          return NextResponse.json(
            { error: "Account cannot be its own parent" },
            { status: 400 }
          );
        }

        level = parentAccount.level + 1;
      } else {
        level = 1; // Root account
      }
    }

    const updatedData: any = {};
    if (data.accountName) updatedData.accountName = data.accountName;
    if (data.accountType) updatedData.accountType = data.accountType;
    if (data.accountSubType !== undefined) updatedData.accountSubType = data.accountSubType;
    if (data.parentAccountId !== undefined) {
      updatedData.parentAccountId = data.parentAccountId ? parseInt(data.parentAccountId) : null;
      updatedData.level = level;
    }
    if (data.description !== undefined) updatedData.description = data.description;
    if (data.currency) updatedData.currency = data.currency;
    if (data.taxable !== undefined) updatedData.taxable = data.taxable;
    if (data.reconcilable !== undefined) updatedData.reconcilable = data.reconcilable;
    if (data.isActive !== undefined) updatedData.isActive = data.isActive;

    // Update account
    const account = await prisma.account.update({
      where: { id: accountId },
      data: updatedData,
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
      message: "Account updated successfully",
    });
  } catch (error) {
    console.error("Error updating account:", error);
    return NextResponse.json(
      { error: "Failed to update account" },
      { status: 500 }
    );
  }
}

// DELETE - Delete an account
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete accounts
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const accountId = parseInt(id);

    if (isNaN(accountId)) {
      return NextResponse.json({ error: "Invalid account ID" }, { status: 400 });
    }

    // Check if account exists and has no transactions or child accounts
    const existing = await prisma.account.findUnique({
      where: { id: accountId },
      include: {
        journalLines: true,
        childAccounts: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    if (existing.journalLines.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete account with journal entries" },
        { status: 400 }
      );
    }

    if (existing.childAccounts.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete account with child accounts" },
        { status: 400 }
      );
    }

    // Delete account
    await prisma.account.delete({
      where: { id: accountId },
    });

    return NextResponse.json({
      success: true,
      message: "Account deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting account:", error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 }
    );
  }
}