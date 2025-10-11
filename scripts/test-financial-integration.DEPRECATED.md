# DEPRECATED - Old Test Script

⚠️ **This test script is outdated and has schema mismatches.**

## Issues
- Uses old schema field names that have changed
- References models that don't exist (`category`, `item`)
- Field name mismatches (25+ errors)

## Use Instead
Use the **working test script**: `scripts/test-financial-integration-simple.ts`

This script:
- ✅ Matches current Prisma schema
- ✅ Successfully tests all 6 financial integration functions
- ✅ No compilation errors
- ✅ Creates real test data

## To Run Working Test
```bash
npx tsx scripts/test-financial-integration-simple.ts
```

## Status
This file is kept for reference only. Do not attempt to run it without updating to match the current schema.

---

**Alternative**: Delete this file if not needed for historical reference.
