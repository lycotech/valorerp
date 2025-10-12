import { getSession } from "@/lib/auth";
import { headers } from "next/headers";
import { 
  TrendingUp, TrendingDown, DollarSign, ShoppingCart, Package, 
  Users, FileText, AlertTriangle, Truck, Clock, 
  BarChart3, ArrowUpRight, ArrowDownRight, Activity
} from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    return null;
  }

  // Fetch comprehensive ERP stats
  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto") ?? "http";
  const host = hdrs.get("host") ?? "localhost:3000";
  const cookie = hdrs.get("cookie") ?? "";
  const base = `${proto}://${host}`;
  
  const [erpStatsRes, baseCurrencyRes] = await Promise.all([
    fetch(`${base}/api/dashboard/erp-stats`, { cache: "no-store", headers: { cookie } }).catch(() => null),
    fetch(`${base}/api/currencies?isBaseCurrency=true`, { cache: "no-store", headers: { cookie } }).catch(() => null)
  ]);

  const erpStats = erpStatsRes && erpStatsRes.ok ? await erpStatsRes.json() : null;
  const baseCurrencyData = baseCurrencyRes && baseCurrencyRes.ok ? await baseCurrencyRes.json() : null;
  
  const baseCurrency = baseCurrencyData?.currencies?.[0] ? {
    code: baseCurrencyData.currencies[0].code,
    symbol: baseCurrencyData.currencies[0].symbol,
    name: baseCurrencyData.currencies[0].name
  } : { code: 'USD', symbol: '$', name: 'US Dollar' };

  return (
    <div className="space-y-8 p-6">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            ValorERP Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Welcome back, {session.user.username} • Comprehensive business overview
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/sales/invoices/new">
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-lg shadow-blue-500/30">
              <FileText className="h-4 w-4" />
              New Invoice
            </button>
          </Link>
          <Link href="/dashboard/procurement/orders/new">
            <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-lg shadow-indigo-500/30">
              <ShoppingCart className="h-4 w-4" />
              New Purchase
            </button>
          </Link>
        </div>
      </div>

      {/* Financial Overview - Top Priority */}
      {erpStats?.financial && (
        <section>
          <SectionHeader 
            title="Financial Overview" 
            subtitle="This month's performance"
            icon={<DollarSign className="h-5 w-5" />}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mt-4">
            <FinancialCard
              label="Revenue"
              value={erpStats.financial.revenue}
              currency={baseCurrency.symbol}
              trend="up"
              icon={<TrendingUp className="h-5 w-5" />}
              color="emerald"
            />
            <FinancialCard
              label="Expenses"
              value={erpStats.financial.expenses}
              currency={baseCurrency.symbol}
              trend="neutral"
              icon={<TrendingDown className="h-5 w-5" />}
              color="rose"
            />
            <FinancialCard
              label="Profit"
              value={erpStats.financial.profit}
              currency={baseCurrency.symbol}
              trend={erpStats.financial.profit >= 0 ? "up" : "down"}
              icon={<BarChart3 className="h-5 w-5" />}
              color={erpStats.financial.profit >= 0 ? "blue" : "red"}
            />
            <FinancialCard
              label="Profit Margin"
              value={`${erpStats.financial.profitMargin}%`}
              isPercentage={true}
              trend="neutral"
              icon={<Activity className="h-5 w-5" />}
              color="violet"
            />
            <FinancialCard
              label="Receivables"
              value={erpStats.financial.receivables}
              currency={baseCurrency.symbol}
              trend="neutral"
              icon={<ArrowUpRight className="h-5 w-5" />}
              color="sky"
            />
            <FinancialCard
              label="Payables"
              value={erpStats.financial.payables}
              currency={baseCurrency.symbol}
              trend="neutral"
              icon={<ArrowDownRight className="h-5 w-5" />}
              color="amber"
            />
          </div>
        </section>
      )}

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Module */}
        {erpStats?.sales && (
          <ModuleCard title="Sales" color="blue" icon={<ShoppingCart className="h-6 w-6" />}>
            <MetricRow label="Total Invoices" value={erpStats.sales.totalInvoices} link="/dashboard/sales/invoices" />
            <MetricRow label="Active Orders" value={erpStats.sales.activeOrders} link="/dashboard/sales/orders" />
            <MetricRow label="Pending Quotations" value={erpStats.sales.pendingQuotations} link="/dashboard/sales/quotations" />
            <MetricRow 
              label="Overdue Invoices" 
              value={erpStats.sales.overdueInvoices} 
              alert={erpStats.sales.overdueInvoices > 0}
              link="/dashboard/sales/invoices?filter=overdue" 
            />
            <MetricRow label="Active Customers" value={erpStats.sales.customersCount} link="/dashboard/sales/customers" />
          </ModuleCard>
        )}

        {/* Procurement Module */}
        {erpStats?.procurement && (
          <ModuleCard title="Procurement" color="indigo" icon={<Truck className="h-6 w-6" />}>
            <MetricRow label="Purchase Invoices" value={erpStats.procurement.totalPurchaseInvoices} link="/dashboard/procurement/invoices" />
            <MetricRow label="Pending POs" value={erpStats.procurement.pendingPOs} link="/dashboard/procurement/orders" />
            <MetricRow label="Pending GRNs" value={erpStats.procurement.pendingGRNs} link="/dashboard/procurement/grn" />
            <MetricRow 
              label="Overdue Payments" 
              value={erpStats.procurement.overduePayments}
              alert={erpStats.procurement.overduePayments > 0}
              link="/dashboard/procurement/invoices?filter=overdue" 
            />
            <MetricRow label="Active Suppliers" value={erpStats.procurement.suppliersCount} link="/dashboard/suppliers" />
          </ModuleCard>
        )}

        {/* Inventory Module */}
        {erpStats?.inventory && (
          <ModuleCard title="Inventory" color="emerald" icon={<Package className="h-6 w-6" />}>
            <MetricRow label="Total Items" value={erpStats.inventory.itemsCount} link="/dashboard/inventory" />
            <MetricRow 
              label="Low Stock Items" 
              value={erpStats.inventory.lowStockCount}
              alert={erpStats.inventory.lowStockCount > 0}
              link="/dashboard/alerts?type=low-stock" 
            />
            <MetricRow 
              label="Expiring Soon" 
              value={erpStats.inventory.expiringSoonCount}
              alert={erpStats.inventory.expiringSoonCount > 0}
              link="/dashboard/alerts?type=expiring" 
            />
            <MetricRow label="Today's Transactions" value={erpStats.inventory.todayTransactions} />
            <MetricRow 
              label="Total Stock Quantity" 
              value={`${erpStats.inventory.inventoryValue.toLocaleString()} units`}
              isValue={true}
            />
          </ModuleCard>
        )}
      </div>

      {/* Top Performers Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Customers */}
        {erpStats?.sales?.topCustomers && erpStats.sales.topCustomers.length > 0 && (
          <TopPerformersCard 
            title="Top Customers"
            subtitle="By revenue this month"
            items={erpStats.sales.topCustomers}
            currency={baseCurrency.symbol}
            type="customer"
            link="/dashboard/sales/customers"
          />
        )}

        {/* Top Suppliers */}
        {erpStats?.procurement?.topSuppliers && erpStats.procurement.topSuppliers.length > 0 && (
          <TopPerformersCard 
            title="Top Suppliers"
            subtitle="By spend this month"
            items={erpStats.procurement.topSuppliers}
            currency={baseCurrency.symbol}
            type="supplier"
            link="/dashboard/suppliers"
          />
        )}
      </div>

      {/* Recent Activities */}
      {erpStats?.recentActivities && erpStats.recentActivities.length > 0 && (
        <section>
          <SectionHeader 
            title="Recent Activities" 
            subtitle="Last 7 days across all modules"
            icon={<Clock className="h-5 w-5" />}
          />
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg mt-4">
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {erpStats.recentActivities.map((activity: any, index: number) => (
                <ActivityRow key={index} activity={activity} currency={baseCurrency.symbol} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

// Component definitions

function SectionHeader({ title, subtitle, icon }: { title: string; subtitle?: string; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {icon && (
        <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg text-white shadow-lg">
          {icon}
        </div>
      )}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{title}</h2>
        {subtitle && <p className="text-sm text-gray-600 dark:text-gray-400">{subtitle}</p>}
      </div>
    </div>
  );
}

function FinancialCard({ 
  label, 
  value, 
  currency, 
  trend, 
  icon, 
  color,
  isPercentage = false 
}: { 
  label: string; 
  value: number | string; 
  currency?: string;
  trend: "up" | "down" | "neutral"; 
  icon: React.ReactNode; 
  color: string;
  isPercentage?: boolean;
}) {
  const colorClasses: Record<string, string> = {
    emerald: "from-emerald-500 to-green-600",
    rose: "from-rose-500 to-red-600",
    blue: "from-blue-500 to-indigo-600",
    red: "from-red-500 to-rose-600",
    violet: "from-violet-500 to-purple-600",
    sky: "from-sky-500 to-blue-500",
    amber: "from-amber-500 to-orange-600"
  };

  const trendIcons = {
    up: <TrendingUp className="h-4 w-4 text-emerald-500" />,
    down: <TrendingDown className="h-4 w-4 text-rose-500" />,
    neutral: null
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</span>
        <div className={`p-2 bg-gradient-to-br ${colorClasses[color]} rounded-lg text-white shadow-md`}>
          {icon}
        </div>
      </div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {!isPercentage && currency}{typeof value === 'number' && !isPercentage ? value.toLocaleString() : value}
          </div>
        </div>
        {trendIcons[trend]}
      </div>
    </div>
  );
}

function ModuleCard({ 
  title, 
  color, 
  icon, 
  children 
}: { 
  title: string; 
  color: string; 
  icon: React.ReactNode; 
  children: React.ReactNode 
}) {
  const colorClasses: Record<string, string> = {
    blue: "from-blue-500 to-indigo-600",
    indigo: "from-indigo-500 to-purple-600",
    emerald: "from-emerald-500 to-green-600"
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg overflow-hidden">
      <div className={`bg-gradient-to-r ${colorClasses[color]} p-4 text-white`}>
        <div className="flex items-center gap-3">
          {icon}
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
      </div>
      <div className="p-4 space-y-3">
        {children}
      </div>
    </div>
  );
}

function MetricRow({ 
  label, 
  value, 
  alert, 
  link,
  isValue = false 
}: { 
  label: string; 
  value: number | string; 
  alert?: boolean; 
  link?: string;
  isValue?: boolean;
}) {
  const content = (
    <div className={`flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors ${link ? 'cursor-pointer' : ''}`}>
      <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
      <div className="flex items-center gap-2">
        {alert && <AlertTriangle className="h-4 w-4 text-red-500" />}
        <span className={`font-semibold ${alert ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-100'}`}>
          {isValue ? value : typeof value === 'number' ? value.toLocaleString() : value}
        </span>
      </div>
    </div>
  );

  return link ? <Link href={link}>{content}</Link> : content;
}

function TopPerformersCard({ 
  title, 
  subtitle, 
  items, 
  currency, 
  type,
  link 
}: { 
  title: string; 
  subtitle: string; 
  items: any[]; 
  currency: string;
  type: "customer" | "supplier";
  link: string;
}) {
  const maxValue = Math.max(...items.map(item => 
    type === 'customer' ? item.totalRevenue : item.totalSpend
  ));

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">{subtitle}</p>
        </div>
        <Link href={link}>
          <button className="text-sm text-blue-600 hover:text-blue-700 font-medium">
            View All →
          </button>
        </Link>
      </div>
      <div className="space-y-3">
        {items.map((item, index) => {
          const value = type === 'customer' ? item.totalRevenue : item.totalSpend;
          const name = type === 'customer' ? item.customerName : item.supplierName;
          const percentage = (value / maxValue) * 100;
          
          return (
            <div key={index} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {index + 1}. {name}
                </span>
                <span className="text-gray-700 dark:text-gray-300 font-semibold">
                  {currency}{value.toLocaleString()}
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ActivityRow({ activity, currency }: { activity: any; currency: string }) {
  const moduleColors: Record<string, string> = {
    Sales: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    Procurement: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
    Inventory: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
  };

  return (
    <div className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${moduleColors[activity.module] || 'bg-gray-100 text-gray-800'}`}>
              {activity.module}
            </span>
            <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
              {activity.description}
            </span>
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {new Date(activity.date).toLocaleString()}
          </div>
        </div>
        {activity.amount > 0 && (
          <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            {currency}{activity.amount.toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );
}
