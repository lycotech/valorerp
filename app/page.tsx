"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Package, 
  TrendingUp, 
  AlertCircle, 
  FileText, 
  Users, 
  Warehouse, 
  BarChart3, 
  Shield, 
  Clock, 
  Zap,
  ArrowRight,
  CheckCircle2
} from "lucide-react";

export default function LandingPage() {
  const router = useRouter();
  const [appName, setAppName] = useState<string>("ValorERP");

  // Check if already authenticated
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data?.authenticated) router.replace("/dashboard");
        }
      } catch {}
    };
    checkAuth();
  }, [router]);

  // Fetch app name from settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          if (data?.appName) setAppName(data.appName);
        }
      } catch {}
    };
    fetchSettings();
  }, []);

  const features = [
    {
      icon: Package,
      title: "Inventory Management",
      description: "Complete stock control with real-time tracking, multi-warehouse support, batch management, and automated alerts.",
      color: "from-blue-500 to-blue-600",
      iconBg: "bg-blue-500",
      status: "✅ Complete"
    },
    {
      icon: TrendingUp,
      title: "Sales Module",
      description: "End-to-end sales process: quotations, orders, invoices, payments, and customer management with analytics.",
      color: "from-green-500 to-green-600",
      iconBg: "bg-green-500",
      status: "✅ 85% Complete"
    },
    {
      icon: Package,
      title: "Procurement Module",
      description: "Complete procurement cycle: requisitions, purchase orders, GRN with quality checks, and supplier management.",
      color: "from-purple-500 to-purple-600",
      iconBg: "bg-purple-500",
      status: "✅ 90% Complete"
    },
    {
      icon: BarChart3,
      title: "Financial Accounting",
      description: "Full accounting system with chart of accounts, journal entries, general ledger, and financial reports including multi-currency support.",
      color: "from-cyan-500 to-cyan-600",
      iconBg: "bg-cyan-500",
      status: "✅ 75% Complete"
    },
    {
      icon: FileText,
      title: "Point of Sale (POS)",
      description: "Fast retail checkout with barcode scanning, multiple payment methods, shift management, and receipt printing.",
      color: "from-orange-500 to-orange-600",
      iconBg: "bg-orange-500",
      status: "🔄 Coming Soon"
    },
    {
      icon: Users,
      title: "CRM & Customer Management",
      description: "Lead management, sales pipeline, opportunity tracking, and complete customer relationship management.",
      color: "from-pink-500 to-pink-600",
      iconBg: "bg-pink-500",
      status: "🔄 Planned"
    },
    {
      icon: Warehouse,
      title: "Manufacturing Module",
      description: "Bill of materials (BOM), work orders, production planning, MRP, and manufacturing cost tracking.",
      color: "from-indigo-500 to-indigo-600",
      iconBg: "bg-indigo-500",
      status: "🔄 Planned"
    },
    {
      icon: Users,
      title: "Human Resources (HR)",
      description: "Employee management, attendance tracking, leave management, payroll processing, and performance reviews.",
      color: "from-red-500 to-red-600",
      iconBg: "bg-red-500",
      status: "🔄 Planned"
    },
    {
      icon: AlertCircle,
      title: "Smart Alerts & Workflow",
      description: "Real-time alerts for low stock, expiring items, approval workflows, and automated notifications via email and SMS.",
      color: "from-amber-500 to-amber-600",
      iconBg: "bg-amber-500",
      status: "✅ Complete"
    }
  ];

  const additionalFeatures = [
    { icon: Shield, text: "Role-Based Access Control with granular privileges" },
    { icon: Clock, text: "Multi-Warehouse Support with stock transfers" },
    { icon: Zap, text: "Multi-Currency Support for international business" },
    { icon: FileText, text: "Comprehensive Reports: Trial Balance, P&L, Balance Sheet, Cash Flow" },
    { icon: BarChart3, text: "Real-time Analytics Dashboards for all modules" },
    { icon: Package, text: "Batch Management with expiry tracking" },
    { icon: Users, text: "User Privileges System for menu access and operations" },
    { icon: TrendingUp, text: "Stock Aging Analysis and Inventory Reports" }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-purple-600 to-pink-500">
        <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:32px_32px]"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          {/* Logo/Icon */}
          <div className="flex justify-center mb-8">
            <div className="w-24 h-24 bg-gradient-to-br from-white/20 to-white/5 backdrop-blur-lg rounded-3xl flex items-center justify-center shadow-2xl border border-white/20">
              <Package className="w-12 h-12 text-white" />
            </div>
          </div>

          {/* Main Heading */}
          <h1 className="text-center">
            <span className="block text-5xl md:text-7xl font-extrabold text-white mb-4 tracking-tight">
              {appName}
            </span>
            <span className="block text-3xl md:text-5xl font-bold bg-gradient-to-r from-blue-200 via-purple-200 to-pink-200 bg-clip-text text-transparent">
              Enterprise Resource Planning System ✨
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-8 max-w-3xl mx-auto text-center text-xl md:text-2xl text-white/90 leading-relaxed">
            🚀 Transform your entire business operations with our comprehensive ERP platform—
            from inventory and sales to procurement, accounting, and beyond, all seamlessly integrated!
          </p>

          {/* CTA Buttons */}
          <div className="mt-12 flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button
              onClick={() => router.push("/login")}
              className="group px-8 py-4 bg-white text-blue-600 rounded-2xl font-bold text-lg shadow-2xl hover:shadow-white/20 hover:scale-105 transition-all duration-300 flex items-center gap-3"
            >
              🔐 Login to Your Account
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            
            <button
              onClick={() => router.push("/register")}
              className="px-8 py-4 bg-white/10 backdrop-blur-md text-white rounded-2xl font-bold text-lg border-2 border-white/30 hover:bg-white/20 hover:scale-105 transition-all duration-300 flex items-center gap-3"
            >
              ✨ Request Demo Access
            </button>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-extrabold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent mb-4">
            Complete ERP Modules
          </h2>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto">
            From inventory to accounting, sales to manufacturing—everything you need to run your business efficiently
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className="group bg-white rounded-3xl p-8 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 border border-slate-200"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg`}>
                    <Icon className="w-8 h-8 text-white" />
                  </div>
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    feature.status.includes('Complete') 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {feature.status}
                  </span>
                </div>
                
                <h3 className="text-xl font-bold text-slate-900 mb-3">
                  {feature.title}
                </h3>
                
                <p className="text-slate-600 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Additional Features Section */}
      <div className="bg-gradient-to-br from-slate-900 via-blue-900 to-purple-900 py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
              Why Choose {appName}?
            </h2>
            <p className="text-xl text-white/80 max-w-2xl mx-auto">
              Built with modern technology and best practices for reliability and performance
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {additionalFeatures.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={index}
                  className="flex items-start gap-4 bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-white/20 hover:bg-white/15 transition-all duration-300"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-400 to-purple-400 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-white">
                      {feature.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 py-24">
        <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:32px_32px]"></div>
        
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-6">
            🚀 Ready to Transform Your Inventory Management?
          </h2>
          <p className="text-xl text-white/90 mb-10 leading-relaxed">
            Join businesses already using {appName} to streamline their operations and boost efficiency!
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => router.push("/login")}
              className="group px-10 py-5 bg-white text-blue-600 rounded-2xl font-bold text-xl shadow-2xl hover:shadow-white/20 hover:scale-105 transition-all duration-300 flex items-center justify-center gap-3"
            >
              Get Started Now
              <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-slate-900 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center text-slate-400">
            <p className="text-sm">
              © {new Date().getFullYear()} {appName}. All rights reserved. 
              <span className="mx-2">•</span>
              Built with ❤️ for efficient inventory management
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
