"use client";

import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Boxes,
  FileUp,
  Bell,
  BarChart3,
  Users,
  Database,
  Settings,
  User,
  UserCircle,
  Building2,
  ShoppingCart,
  DollarSign,
  Package,
  TrendingUp,
  Receipt,
  BookOpen,
} from "lucide-react";

type NavItem =
  | {
      label: string;
      href: string;
      icon: React.ComponentType<any>;
    }
  | {
      label: string;
      icon: React.ComponentType<any>;
      children: { label: string; href: string }[];
    };

const items: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Inventory",
    icon: Boxes,
    children: [
      { label: "Stock Items", href: "/dashboard/inventory/stock-items" },
      { label: "Manage Stock", href: "/dashboard/inventory" },
      { label: "Batch Management", href: "/dashboard/batches" },
      { label: "Stock Out", href: "/dashboard/inventory/stock-out" },
      { label: "Warehouse Management", href: "/dashboard/warehouse-transfer" },
    ],
  },
  { label: "Import Data", href: "/dashboard/import", icon: FileUp },
  { label: "Alert", href: "/dashboard/alerts", icon: Bell },
  { label: "Report", href: "/dashboard/reports", icon: BarChart3 },
  { label: "Stock Aging", href: "/dashboard/stock-aging", icon: BarChart3 },
  { label: "Users", href: "/dashboard/users", icon: Users },
  { label: "Backup", href: "/dashboard/backup", icon: Database },
  { label: "Profile", href: "/dashboard/profile", icon: User },
  { label: "Setting", href: "/dashboard/settings", icon: Settings },
];

// Helper function to check menu access (moved outside component)
function checkMenuAccess(
  userRole: string | null,
  userPrivileges: { menuPermissions: { [key: string]: boolean } } | null,
  menuKey: string
): boolean {
  // Admin has access to everything by default
  if (userRole === "admin") return true;

  // For other roles, check specific privileges
  if (userPrivileges?.menuPermissions) {
    return userPrivileges.menuPermissions[menuKey] === true;
  }

  // If no privileges loaded yet, use role-based fallback
  if (userRole === "manager") {
    return !["users", "settings", "backup", "logs"].includes(menuKey);
  } else if (userRole === "user") {
    return ["dashboard", "inventory", "alerts", "reports", "stock_aging"].includes(menuKey);
  }

  return false;
}

// Helper function to filter items (moved outside component)
function filterNavItems(
  userRole: string | null,
  userPrivileges: {
    menuPermissions: { [key: string]: boolean };
    operationPrivileges: { [key: string]: boolean };
  } | null
): NavItem[] {
  const filteredItems: NavItem[] = [];

  // Dashboard
  if (checkMenuAccess(userRole, userPrivileges, "dashboard")) {
    filteredItems.push({ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard });
  }

  // Inventory with sub-items based on privileges
  if (checkMenuAccess(userRole, userPrivileges, "inventory")) {
    const inventoryChildren: { label: string; href: string }[] = [];

    // Stock Items - basic read access
    if (checkMenuAccess(userRole, userPrivileges, "inventory")) {
      inventoryChildren.push({ label: "Stock Items", href: "/dashboard/inventory/stock-items" });
    }

    // Manage Stock - requires inventory management privileges
    if (checkMenuAccess(userRole, userPrivileges, "inventory") && 
        (userRole === "admin" || userRole === "manager" || userPrivileges?.operationPrivileges?.update)) {
      inventoryChildren.push({ label: "Manage Stock", href: "/dashboard/inventory" });
    }

    // Batch Management
    if (checkMenuAccess(userRole, userPrivileges, "batches")) {
      inventoryChildren.push({ label: "Batch Management", href: "/dashboard/batches" });
    }

    // Stock Out - requires stock adjustment privileges
    if (userRole === "admin" || userRole === "manager" || userPrivileges?.operationPrivileges?.adjust_stock) {
      inventoryChildren.push({ label: "Stock Out", href: "/dashboard/inventory/stock-out" });
    }

    // Warehouse Transfer
    if (checkMenuAccess(userRole, userPrivileges, "warehouse_transfer")) {
      inventoryChildren.push({ label: "Warehouse Management", href: "/dashboard/warehouse-transfer" });
    }

    if (inventoryChildren.length > 0) {
      filteredItems.push({
        label: "Inventory",
        icon: Boxes,
        children: inventoryChildren,
      });
    }
  }

  // Import Data
  if (checkMenuAccess(userRole, userPrivileges, "import")) {
    filteredItems.push({ label: "Import Data", href: "/dashboard/import", icon: FileUp });
  }

  // Alerts
  if (checkMenuAccess(userRole, userPrivileges, "alerts")) {
    filteredItems.push({ label: "Alert", href: "/dashboard/alerts", icon: Bell });
  }

  // Reports
  if (checkMenuAccess(userRole, userPrivileges, "reports")) {
    filteredItems.push({ label: "Report", href: "/dashboard/reports", icon: BarChart3 });
  }

  // Stock Aging
  if (checkMenuAccess(userRole, userPrivileges, "stock_aging")) {
    filteredItems.push({ label: "Stock Aging", href: "/dashboard/stock-aging", icon: BarChart3 });
  }

  // Reports & Analytics Module
  const reportsChildren: { label: string; href: string }[] = [];
  
  if (checkMenuAccess(userRole, userPrivileges, "reports")) {
    reportsChildren.push({ label: "Inventory Reports", href: "/dashboard/reports" });
  }
  
  if (checkMenuAccess(userRole, userPrivileges, "stock_aging")) {
    reportsChildren.push({ label: "Stock Aging", href: "/dashboard/stock-aging" });
  }
  
  if (checkMenuAccess(userRole, userPrivileges, "sales")) {
    reportsChildren.push({ label: "Sales Analytics", href: "/dashboard/sales" });
  }
  
  if (checkMenuAccess(userRole, userPrivileges, "procurement")) {
    reportsChildren.push({ label: "Procurement Analytics", href: "/dashboard/procurement/analytics" });
    reportsChildren.push({ label: "Procurement Reports", href: "/dashboard/procurement/reports" });
  }
  
  if (reportsChildren.length > 0) {
    filteredItems.push({
      label: "Reports & Analytics",
      icon: TrendingUp,
      children: reportsChildren,
    });
  }

  // Sales Module
  if (checkMenuAccess(userRole, userPrivileges, "sales")) {
    const salesChildren: { label: string; href: string }[] = [];
    
    if (checkMenuAccess(userRole, userPrivileges, "customers")) {
      salesChildren.push({ label: "Customers", href: "/dashboard/sales/customers" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "sales_invoices")) {
      salesChildren.push({ label: "Invoices", href: "/dashboard/sales/invoices" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "customer_payments")) {
      salesChildren.push({ label: "Payments", href: "/dashboard/payments" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "sales_returns")) {
      salesChildren.push({ label: "Sales Returns", href: "/dashboard/sales-returns" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "credit_notes")) {
      salesChildren.push({ label: "Credit Notes", href: "/dashboard/credit-notes" });
    }
    
    if (salesChildren.length > 0) {
      filteredItems.push({
        label: "Sales",
        icon: ShoppingCart,
        children: salesChildren,
      });
    }
  }

  // Customers (fallback if not in Sales module)
  if (!checkMenuAccess(userRole, userPrivileges, "sales") && checkMenuAccess(userRole, userPrivileges, "customers")) {
    filteredItems.push({ label: "Customers", href: "/dashboard/customers", icon: UserCircle });
  }

  // Procurement Module
  if (checkMenuAccess(userRole, userPrivileges, "procurement")) {
    const procurementChildren: { label: string; href: string }[] = [];
    
    if (checkMenuAccess(userRole, userPrivileges, "suppliers")) {
      procurementChildren.push({ label: "Suppliers", href: "/dashboard/procurement/suppliers" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "purchase_orders")) {
      procurementChildren.push({ label: "Purchase Orders", href: "/dashboard/procurement/orders" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "goods_receipt_notes")) {
      procurementChildren.push({ label: "Goods Receipt", href: "/dashboard/procurement/grns" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "purchase_invoices")) {
      procurementChildren.push({ label: "Purchase Invoices", href: "/dashboard/procurement/invoices" });
    }
    
    if (checkMenuAccess(userRole, userPrivileges, "supplier_payments")) {
      procurementChildren.push({ label: "Supplier Payments", href: "/dashboard/procurement/payments" });
    }

    // Always add Analytics and Reports for procurement users
    procurementChildren.push({ label: "Analytics", href: "/dashboard/procurement/analytics" });
    procurementChildren.push({ label: "Reports", href: "/dashboard/procurement/reports" });
    
    if (procurementChildren.length > 0) {
      filteredItems.push({
        label: "Procurement",
        icon: Package,
        children: procurementChildren,
      });
    }
  }

  // Suppliers (fallback if not in Procurement module)
  if (!checkMenuAccess(userRole, userPrivileges, "procurement") && checkMenuAccess(userRole, userPrivileges, "suppliers")) {
    filteredItems.push({ label: "Suppliers", href: "/dashboard/suppliers", icon: Building2 });
  }

  // Financial/Accounting Module
  // Note: Financial module will be added when frontend pages are created
  // For now, admin and managers can access via direct URLs
  if (userRole === "admin" || userRole === "manager") {
    const financialChildren: { label: string; href: string }[] = [];
    
    financialChildren.push({ label: "Chart of Accounts", href: "/dashboard/financial/accounts" });
    financialChildren.push({ label: "Journal Entries", href: "/dashboard/financial/journal-entries" });
    financialChildren.push({ label: "General Ledger", href: "/dashboard/financial/ledger" });
    financialChildren.push({ label: "Trial Balance", href: "/dashboard/financial/reports/trial-balance" });
    financialChildren.push({ label: "Balance Sheet", href: "/dashboard/financial/reports/balance-sheet" });
    financialChildren.push({ label: "Income Statement", href: "/dashboard/financial/reports/profit-loss" });
    financialChildren.push({ label: "Cash Flow", href: "/dashboard/financial/reports/cash-flow" });
    financialChildren.push({ label: "Fiscal Years", href: "/dashboard/financial/fiscal-years" });
    
    if (financialChildren.length > 0) {
      filteredItems.push({
        label: "Financial/Accounting",
        icon: BookOpen,
        children: financialChildren,
      });
    }
  }

  // Users (admin only by default, or specific privilege)
  if (checkMenuAccess(userRole, userPrivileges, "users")) {
    filteredItems.push({ label: "Users", href: "/dashboard/users", icon: Users });
  }

  // Backup
  if (checkMenuAccess(userRole, userPrivileges, "backup")) {
    filteredItems.push({ label: "Backup", href: "/dashboard/backup", icon: Database });
  }

  // Profile (always visible for logged in users)
  filteredItems.push({ label: "Profile", href: "/dashboard/profile", icon: User });

  // Settings (with Currency Management submenu)
  if (checkMenuAccess(userRole, userPrivileges, "settings")) {
    const settingsChildren: { label: string; href: string }[] = [];
    
    settingsChildren.push({ label: "General Settings", href: "/dashboard/settings" });
    settingsChildren.push({ label: "Currencies", href: "/dashboard/settings/currencies" });
    settingsChildren.push({ label: "Exchange Rates", href: "/dashboard/settings/exchange-rates" });
    
    filteredItems.push({
      label: "Settings",
      icon: Settings,
      children: settingsChildren,
    });
  }

  return filteredItems;
}

export function Sidebar() {
  const pathname = usePathname();
  const [appName, setAppName] = useState<string>("ValorERP");
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [logoErr, setLogoErr] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userPrivileges, setUserPrivileges] = useState<{
    menuPermissions: { [key: string]: boolean };
    warehouseAccess: { [key: string]: { canView: boolean; canEdit: boolean; canTransfer: boolean } };
    operationPrivileges: { [key: string]: boolean };
  } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/settings", { cache: "no-store" });
        if (r.ok) {
          const s = await r.json();
          const shorty = s?.appShortName || s?.appName;
          if (shorty) setAppName(String(shorty));
          if (s?.appLogoDataUrl) setLogoUrl(String(s.appLogoDataUrl));
          else if (s?.appLogoUrl) setLogoUrl(String(s.appLogoUrl));
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/auth/me", { cache: "no-store" });
        if (r.ok) {
          const data = await r.json();
          setUserRole(data?.user?.role || null);
          setUserPrivileges(data?.privileges || null);
        }
      } catch {}
    })();
  }, []);

  // Memoize filtered items to prevent unnecessary re-renders and hook order issues
  const filteredItems = useMemo(() => {
    return filterNavItems(userRole, userPrivileges);
  }, [userRole, userPrivileges]);

  // State for managing group expansions - must be at component level
  const [groupOpenState, setGroupOpenState] = useState<{ [key: string]: boolean }>({});

  // Initialize group open states based on current path
  useEffect(() => {
    const initialState: { [key: string]: boolean } = {};
    filteredItems.forEach((item) => {
      if ('children' in item && item.children) {
        const openDefault = pathname?.startsWith("/dashboard/inventory") && item.label === "Inventory";
        initialState[item.label] = openDefault;
      }
    });
    setGroupOpenState(initialState);
  }, [filteredItems, pathname]);

  const toggleGroup = (groupLabel: string) => {
    setGroupOpenState(prev => ({
      ...prev,
      [groupLabel]: !prev[groupLabel]
    }));
  };

  // Group items by category like Tailwick design
  const overviewItems = filteredItems.filter(item => 
    item.label === "Dashboard" || item.label === "Reports & Analytics"
  );
  
  const appsItems = filteredItems.filter(item => 
    !["Dashboard", "Reports & Analytics", "Users", "Backup", "Profile", "Settings"].includes(item.label)
  );
  
  const extraItems = filteredItems.filter(item => 
    ["Users", "Backup", "Profile", "Settings"].includes(item.label)
  );

  const renderNavItems = (items: NavItem[]) => {
    return items.map((item) => {
      const isGroup = (item as any).children?.length;
      const Icon = item.icon as any;
      if (!isGroup) {
        const it = item as Extract<NavItem, { href: string }>;
        const active =
          pathname === it.href ||
          (it.href !== "/dashboard" && pathname?.startsWith(it.href));
        return (
          <Link
            key={(it as any).href}
            href={it.href}
            className={cn(
              "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 group",
              active
                ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-600/25"
                : "text-slate-200 hover:bg-slate-700/50 hover:text-white"
            )}
          >
            <Icon className={cn(
              "h-5 w-5 transition-colors duration-200",
              active 
                ? "text-blue-200" 
                : "text-slate-400 group-hover:text-blue-400"
            )} />
            <span>{it.label}</span>
          </Link>
        );
      }
      const group = item as Extract<NavItem, { children: any }>;
      const open = groupOpenState[group.label] || false;
      const anyActive = group.children.some((c) => pathname?.startsWith(c.href));
      return (
        <div key={group.label} className="space-y-2">
          <button
            type="button"
            onClick={() => toggleGroup(group.label)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 group",
              anyActive
                ? "bg-slate-700/50 text-white"
                : "text-slate-200 hover:bg-slate-700/50 hover:text-white"
            )}
          >
            <Icon className={cn(
              "h-5 w-5 transition-colors duration-200",
              anyActive 
                ? "text-blue-400" 
                : "text-slate-400 group-hover:text-blue-400"
            )} />
            <span className="flex-1 text-left">{group.label}</span>
            <span
              className={cn(
                "transition-all duration-200 text-slate-400 group-hover:text-blue-400",
                open ? "rotate-90" : "rotate-0"
              )}
            >
              ▸
            </span>
          </button>
          {open && (
            <div className="ml-6 space-y-1 pl-4 border-l border-slate-700/50">
              {group.children.map((child) => {
                const active = pathname === child.href;
                return (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={cn(
                      "flex items-center rounded-lg px-4 py-2.5 text-sm transition-all duration-200 group",
                      active
                        ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg shadow-blue-600/25 font-medium"
                        : "text-slate-300 hover:bg-slate-700/50 hover:text-white"
                    )}
                  >
                    {child.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <aside className="h-screen sticky top-0 w-72 hidden md:flex md:flex-col bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 shadow-2xl">
      {/* Modern Header with logo */}
      <div className="sticky top-0 flex min-h-[80px] items-center justify-start px-8 backdrop-blur-sm border-b border-slate-700/50">
        <div className="flex items-center gap-4">
          {logoUrl && !logoErr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={appName}
              className="h-8 w-auto"
              onError={() => setLogoErr(true)}
            />
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <Boxes className="h-5 w-5 text-white" />
              </div>
              <div className="text-xl font-bold text-white">
                {appName}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modern Navigation */}
      <nav className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
        <div className="space-y-8">
          {/* Overview Section */}
          {overviewItems.length > 0 && (
            <div>
              <div className="px-3 mb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                Overview
              </div>
              <div className="space-y-2">
                {renderNavItems(overviewItems)}
              </div>
            </div>
          )}

          {/* Apps Section */}
          {appsItems.length > 0 && (
            <div>
              <div className="px-3 mb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                Applications
              </div>
              <div className="space-y-2">
                {renderNavItems(appsItems)}
              </div>
            </div>
          )}

          {/* Extra Section */}
          {extraItems.length > 0 && (
            <div>
              <div className="px-3 mb-4 text-xs font-bold text-slate-400 uppercase tracking-widest">
                System
              </div>
              <div className="space-y-2">
                {renderNavItems(extraItems)}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Modern Footer */}
      <div className="p-6 border-t border-slate-700/50 bg-slate-900/50">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-slate-400">
            ValorERP v1.0.0
          </div>
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" title="System Online"></div>
        </div>
      </div>
    </aside>
  );
}
