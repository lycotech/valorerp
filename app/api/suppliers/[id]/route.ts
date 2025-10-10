import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single supplier by ID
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
    const supplierId = parseInt(id);

    if (isNaN(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID" }, { status: 400 });
    }

    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    return NextResponse.json({ supplier });
  } catch (error) {
    console.error("Error fetching supplier:", error);
    return NextResponse.json(
      { error: "Failed to fetch supplier" },
      { status: 500 }
    );
  }
}

// PATCH - Update a supplier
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
    const supplierId = parseInt(id);

    if (isNaN(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if supplier exists
    const existing = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    // If changing supplier code, check for duplicates
    if (data.supplierCode && data.supplierCode !== existing.supplierCode) {
      const duplicate = await prisma.supplier.findUnique({
        where: { supplierCode: data.supplierCode },
      });

      if (duplicate) {
        return NextResponse.json(
          { error: "Supplier code already exists" },
          { status: 409 }
        );
      }
    }

    // Update supplier
    const supplier = await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        supplierCode: data.supplierCode || existing.supplierCode,
        supplierName: data.supplierName || existing.supplierName,
        contactPerson: data.contactPerson !== undefined ? data.contactPerson : existing.contactPerson,
        email: data.email !== undefined ? data.email : existing.email,
        phone: data.phone !== undefined ? data.phone : existing.phone,
        address: data.address !== undefined ? data.address : existing.address,
        city: data.city !== undefined ? data.city : existing.city,
        state: data.state !== undefined ? data.state : existing.state,
        country: data.country !== undefined ? data.country : existing.country,
        postalCode: data.postalCode !== undefined ? data.postalCode : existing.postalCode,
        taxId: data.taxId !== undefined ? data.taxId : existing.taxId,
        paymentTerms: data.paymentTerms !== undefined ? data.paymentTerms : existing.paymentTerms,
        bankName: data.bankName !== undefined ? data.bankName : existing.bankName,
        bankAccount: data.bankAccount !== undefined ? data.bankAccount : existing.bankAccount,
        notes: data.notes !== undefined ? data.notes : existing.notes,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive,
      },
    });

    return NextResponse.json({
      success: true,
      supplier,
      message: "Supplier updated successfully",
    });
  } catch (error) {
    console.error("Error updating supplier:", error);
    return NextResponse.json(
      { error: "Failed to update supplier" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a supplier (soft delete by setting isActive to false)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete suppliers
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const supplierId = parseInt(id);

    if (isNaN(supplierId)) {
      return NextResponse.json({ error: "Invalid supplier ID" }, { status: 400 });
    }

    // Check if supplier exists
    const existing = await prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    // Soft delete by setting isActive to false
    await prisma.supplier.update({
      where: { id: supplierId },
      data: { isActive: false },
    });

    return NextResponse.json({
      success: true,
      message: "Supplier deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting supplier:", error);
    return NextResponse.json(
      { error: "Failed to delete supplier" },
      { status: 500 }
    );
  }
}
