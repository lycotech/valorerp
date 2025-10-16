"use client";

import { useEffect, useState } from "react";
import { Package, AlertTriangle, Clock, Warehouse, TrendingUp, TrendingDown } from "lucide-react";
import BatchExpiryAlerts from "@/components/dashboard/batch-expiry-alerts";

interface DashboardStats {
  totalItems: number;
  lowStock: number;
  pendingItems: number;
  totalWarehouses: number;
}

interface StockHealth {
  healthy: number;
  lowStock: number;
  outOfStock: number;
}

interface CategoryData {
  name: string;
  value: number;
  color: string;
}

interface TransactionTrend {
  date: string;
  receive: number;
  issue: number;
  adjustment: number;
}

interface WarehouseDistribution {
  warehouse: string;
  items: number;
}

interface RecentActivity {
  id: number;
  itemName: string;
  warehouse: string;
  type: string;
  quantity: number;
  at: string;
  referenceDoc?: string;
}

interface Alert {
  id: number;
  message: string;
  type: "stock" | "expiry" | "system";
  severity: "low" | "medium" | "high" | "critical";
  createdAt: string;
  itemName?: string;
  warehouseName?: string;
}

const COLORS = ['#22c55e', '#eab308', '#ef4444', '#3b82f6', '#8b5cf6', '#f97316', '#06b6d4', '#84cc16'];

export default function DashboardClient() {
  const [stats, setStats] = useState<DashboardStats>({
    totalItems: 0,
    lowStock: 0,
    pendingItems: 0,
    totalWarehouses: 0
  });
  const [stockHealth, setStockHealth] = useState<StockHealth>({
    healthy: 0,
    lowStock: 0,
    outOfStock: 0
  });
  const [categoryData, setCategoryData] = useState<CategoryData[]>([]);
  const [transactionTrends, setTransactionTrends] = useState<TransactionTrend[]>([]);
  const [warehouseDistribution, setWarehouseDistribution] = useState<WarehouseDistribution[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/dashboard/stats").then(r => r.json()),
      fetch("/api/dashboard/recent").then(r => r.json()),
      fetch("/api/dashboard/alerts").then(r => r.json())
    ]).then(([statsData, recentData, alertsData]) => {
      setStats(statsData.stats || stats);
      setStockHealth(statsData.stockHealth || stockHealth);
      setCategoryData(statsData.categoryData || []);
      setTransactionTrends(statsData.transactionTrends || []);
      setWarehouseDistribution(statsData.warehouseDistribution || []);
      setRecentActivity(recentData.recent || []);
      setAlerts(alertsData.alerts || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Modern Header Section */}
      <div className="bg-white border-b border-slate-200 px-8 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome back, admin</h1>
            <p className="text-slate-600 text-lg">Monitor your inventory levels, alerts, and recent activities</p>
          </div>
          <div className="text-right">
            <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 px-4 py-2 rounded-full border border-green-200">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium">System Online</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-8 py-8 space-y-8">
        {/* Modern Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Total Items Card */}
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm font-medium uppercase tracking-wide">Total Items</p>
                <p className="text-3xl font-bold mt-2">{stats.totalItems.toLocaleString()}</p>
                <p className="text-blue-100 text-sm mt-1">Active inventory</p>
              </div>
              <div className="bg-white/20 rounded-xl p-3 backdrop-blur-sm">
                <Package className="h-8 w-8" />
              </div>
            </div>
          </div>

          {/* Low Stock Card */}
          <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-2xl p-6 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-red-100 text-sm font-medium uppercase tracking-wide">Low Stock</p>
                <p className="text-3xl font-bold mt-2">{stats.lowStock}</p>
                <p className="text-red-100 text-sm mt-1">Needs attention</p>
              </div>
              <div className="bg-white/20 rounded-xl p-3 backdrop-blur-sm">
                <AlertTriangle className="h-8 w-8" />
              </div>
            </div>
          </div>

          {/* Pending Items Card */}
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-2xl p-6 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 text-sm font-medium uppercase tracking-wide">Pending</p>
                <p className="text-3xl font-bold mt-2">{stats.pendingItems}</p>
                <p className="text-amber-100 text-sm mt-1">Awaiting processing</p>
              </div>
              <div className="bg-white/20 rounded-xl p-3 backdrop-blur-sm">
                <Clock className="h-8 w-8" />
              </div>
            </div>
          </div>

          {/* Total Warehouses Card */}
          <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-2xl p-6 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-sm font-medium uppercase tracking-wide">Warehouses</p>
                <p className="text-3xl font-bold mt-2">{stats.totalWarehouses}</p>
                <p className="text-green-100 text-sm mt-1">Active locations</p>
              </div>
              <div className="bg-white/20 rounded-xl p-3 backdrop-blur-sm">
                <Warehouse className="h-8 w-8" />
              </div>
            </div>
          </div>
        </div>

        {/* Modern Analytics Cards Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Stock Health Overview */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-900">Stock Health Overview</h3>
              <div className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">Live Data</div>
            </div>
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-green-500 to-green-600 mx-auto mb-4 flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">{stockHealth.healthy}</span>
                </div>
                <p className="text-sm font-semibold text-slate-700">Healthy Stock</p>
                <p className="text-xs text-slate-500 mt-1">Optimal levels</p>
              </div>
              <div className="text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 mx-auto mb-4 flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">{stockHealth.lowStock}</span>
                </div>
                <p className="text-sm font-semibold text-slate-700">Low Stock</p>
                <p className="text-xs text-slate-500 mt-1">Needs reorder</p>
              </div>
              <div className="text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-red-500 to-red-600 mx-auto mb-4 flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">{stockHealth.outOfStock}</span>
                </div>
                <p className="text-sm font-semibold text-slate-700">Out of Stock</p>
                <p className="text-xs text-slate-500 mt-1">Urgent restock</p>
              </div>
            </div>
          </div>

          {/* Inventory by Category */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-900">Inventory by Category</h3>
              <div className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">Top 6</div>
            </div>
            <div className="space-y-4">
              {categoryData.slice(0, 6).map((category, index) => (
                <div key={category.name} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors duration-200">
                  <div className="flex items-center space-x-4">
                    <div 
                      className="w-4 h-4 rounded-full shadow-sm"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    ></div>
                    <span className="text-sm font-semibold text-slate-700">{category.name}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-bold text-slate-900">{category.value}</span>
                    <span className="text-xs text-slate-500">items</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Transaction Trends & Performance */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-slate-900">Recent Activity</h3>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-slate-600">Receive</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-slate-600">Issue</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-sm text-slate-600">Transfer</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center p-4 bg-green-50 rounded-xl">
              <TrendingUp className="h-8 w-8 text-green-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-600">156</p>
              <p className="text-sm text-slate-600">Items Received</p>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-xl">
              <TrendingDown className="h-8 w-8 text-red-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-red-600">89</p>
              <p className="text-sm text-slate-600">Items Issued</p>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-xl">
              <Package className="h-8 w-8 text-blue-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-blue-600">23</p>
              <p className="text-sm text-slate-600">Transfers</p>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-xl">
              <AlertTriangle className="h-8 w-8 text-purple-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-purple-600">12</p>
              <p className="text-sm text-slate-600">Adjustments</p>
            </div>
          </div>
        </div>

        {/* Warehouse Distribution */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-slate-900">Warehouse Distribution</h3>
            <div className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">Live Inventory</div>
          </div>
          <div className="space-y-4">
            {warehouseDistribution.slice(0, 8).map((warehouse, index) => (
              <div key={warehouse.warehouse} className="p-4 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors duration-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-700">{warehouse.warehouse}</span>
                  <span className="text-lg font-bold text-slate-900">{warehouse.items}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-3">
                  <div 
                    className="bg-gradient-to-r from-blue-500 to-blue-600 h-3 rounded-full transition-all duration-500 shadow-sm" 
                    style={{ width: `${Math.min(100, (warehouse.items / Math.max(...warehouseDistribution.map(w => w.items))) * 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Batch Expiry Alerts */}
        <div className="col-span-2">
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
            <h3 className="text-xl font-bold text-slate-900 mb-6">Batch Expiry Alerts</h3>
            <BatchExpiryAlerts />
          </div>
        </div>

        {/* Bottom Row - Recent Activity and Alerts */}
        <div className="col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Activity */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-900">Recent Activity</h3>
              <div className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">Last 24h</div>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {recentActivity.slice(0, 10).map((activity) => (
                <div key={activity.id} className="flex items-center space-x-4 p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors duration-200">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center shadow-sm ${
                    activity.type === 'receive' ? 'bg-gradient-to-br from-green-500 to-green-600' :
                    activity.type === 'issue' ? 'bg-gradient-to-br from-red-500 to-red-600' :
                    activity.type === 'adjustment' ? 'bg-gradient-to-br from-blue-500 to-blue-600' :
                    activity.type === 'transfer' ? 'bg-gradient-to-br from-purple-500 to-purple-600' :
                    'bg-gradient-to-br from-orange-500 to-orange-600'
                  }`}>
                    {activity.type === 'receive' ? <TrendingUp className="h-5 w-5 text-white" /> :
                     activity.type === 'issue' ? <TrendingDown className="h-5 w-5 text-white" /> :
                     <Package className="h-5 w-5 text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {activity.itemName}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {activity.warehouse} • <span className="font-medium uppercase">{activity.type}</span> • {activity.quantity} units
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">
                      {new Date(activity.at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Alerts */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 hover:shadow-lg transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-slate-900">Active Alerts</h3>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-slate-500">Real-time</span>
              </div>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {alerts.slice(0, 10).map((alert) => (
                <div key={alert.id} className={`flex items-start space-x-4 p-4 rounded-xl transition-colors duration-200 border-l-4 ${
                  alert.severity === 'critical' ? 'bg-red-50 border-red-500 hover:bg-red-100' :
                  alert.severity === 'high' ? 'bg-orange-50 border-orange-500 hover:bg-orange-100' :
                  alert.severity === 'medium' ? 'bg-amber-50 border-amber-500 hover:bg-amber-100' :
                  'bg-blue-50 border-blue-500 hover:bg-blue-100'
                }`}>
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center shadow-sm ${
                    alert.severity === 'critical' ? 'bg-gradient-to-br from-red-500 to-red-600' :
                    alert.severity === 'high' ? 'bg-gradient-to-br from-orange-500 to-orange-600' :
                    alert.severity === 'medium' ? 'bg-gradient-to-br from-amber-500 to-amber-600' :
                    'bg-gradient-to-br from-blue-500 to-blue-600'
                  }`}>
                    <AlertTriangle className="h-5 w-5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {alert.message}
                    </p>
                    {alert.itemName && (
                      <p className="text-xs text-slate-500 mt-1">
                        {alert.itemName} • {alert.warehouseName}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                      alert.severity === 'critical' ? 'bg-red-100 text-red-800' :
                      alert.severity === 'high' ? 'bg-orange-100 text-orange-800' :
                      alert.severity === 'medium' ? 'bg-amber-100 text-amber-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {alert.severity.toUpperCase()}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {new Date(alert.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
