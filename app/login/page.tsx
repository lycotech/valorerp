"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Package, ArrowLeft, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [logoErr, setLogoErr] = useState(false);
  const [appName, setAppName] = useState<string>("ValorERP");

  const onLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Login failed");
      }
      
      // After login, speak alert details if enabled
      try {
        const [sRes, stRes] = await Promise.all([
          fetch("/api/settings", { cache: "no-store" }).catch(() => null),
          fetch("/api/dashboard/stats", { cache: "no-store" }).catch(() => null),
        ]);
        const settings = sRes && sRes.ok ? await sRes.json() : {};
        const stats = stRes && stRes.ok ? await stRes.json() : null;
        const speechEnabled = settings?.alertSpeechEnabled ?? true;
        const speechRate = Number.isFinite(Number(settings?.alertSpeechRate)) ? Number(settings.alertSpeechRate) : 1.0;
        const speechVoice = settings?.alertSpeechVoice || 'female';
        
        if (speechEnabled && stats && typeof window !== "undefined" && "speechSynthesis" in window) {
          const low = Number(stats.lowStock) || 0;
          const exp = Number(stats.expiringSoon) || 0;
          const parts: string[] = [];
          parts.push(`${low} item${low === 1 ? "" : "s"} below stock alert`);
          parts.push(`${exp} item${exp === 1 ? "" : "s"} expiring soon`);
          const utter = new SpeechSynthesisUtterance(parts.join(", "));
          utter.rate = Math.min(2, Math.max(0.5, speechRate));
          
          try {
            const prefer = speechVoice;
            const voices = window.speechSynthesis.getVoices?.() || [];
            let chosen: SpeechSynthesisVoice | undefined;
            if (prefer && prefer !== 'auto' && prefer !== 'female' && prefer !== 'male') {
              chosen = voices.find(v => v.name === prefer);
            }
            if (!chosen && (prefer === 'female' || prefer === 'male')) {
              const wantFemale = prefer === 'female';
              const byName = voices.find(v => new RegExp(wantFemale ? /(female|woman|samantha|victoria|zira)/i : /(male|man|daniel|david|mark|george|fred)/i).test(v.name));
              const byLang = voices.find(v => (wantFemale ? /female/i : /male/i).test((v as any).gender || ''));
              chosen = byName || byLang || voices.find(v => v.lang?.toLowerCase().startsWith('en')) || voices[0];
              if (wantFemale && utter.pitch !== undefined) utter.pitch = 1.1;
            }
            if (chosen) utter.voice = chosen;
          } catch {}
          
          try {
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(utter);
          } catch {}
        }
      } catch {}
      
      router.replace("/dashboard");
    } catch (e: any) {
      setError(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && username && password && !loading) {
      onLogin();
    }
  };

  // If already authenticated, go straight to dashboard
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

  // Load branding (logo and app name) for login screen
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/20 to-pink-400/20 rounded-full blur-3xl animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-blue-300/10 to-purple-300/10 rounded-full blur-3xl animate-pulse" style={{animationDelay: '2s'}}></div>
      </div>

      <div className="relative w-full max-w-md">
        {/* Back to home button */}
        <button
          onClick={() => router.push("/")}
          className="absolute -top-16 left-0 flex items-center gap-2 px-4 py-2 text-slate-700 hover:text-blue-600 transition-colors duration-200 group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="font-medium">Back to Home</span>
        </button>

        {/* Login card */}
        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 overflow-hidden">
          {/* Header section with gradient */}
          <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 p-8 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:20px_20px]"></div>
            
            <div className="relative z-10">
              <div className="flex items-center justify-center mb-4">
                {logoUrl && !logoErr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt={appName}
                    className="h-16 w-auto drop-shadow-2xl"
                    onError={() => setLogoErr(true)}
                  />
                ) : (
                  <div className="relative">
                    <div className="absolute inset-0 bg-white/30 rounded-2xl blur-xl"></div>
                    <div className="relative bg-white/20 backdrop-blur-sm p-4 rounded-2xl border border-white/30 shadow-lg">
                      <Package className="h-10 w-10 text-white" />
                    </div>
                  </div>
                )}
              </div>
              <h1 className="text-3xl font-extrabold text-white mb-2 flex items-center justify-center gap-2">
                {appName}
                <Sparkles className="w-6 h-6" />
              </h1>
              <p className="text-white/90 text-sm font-medium">Enterprise Resource Planning System</p>
            </div>
          </div>

          {/* Form section */}
          <div className="p-8 space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
                Welcome Back!
              </h2>
              <p className="text-slate-600 text-sm">Sign in to access your dashboard</p>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); onLogin(); }} className="space-y-5">
              {/* Username field */}
              <div className="space-y-2">
                <Label htmlFor="username" className="text-slate-700 font-semibold">Username</Label>
                <Input
                  id="username"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyPress={handleKeyPress}
                  autoComplete="username"
                  className="h-12 bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-blue-500 rounded-xl transition-all duration-300 hover:bg-slate-100"
                  disabled={loading}
                />
              </div>

              {/* Password field */}
              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700 font-semibold">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyPress={handleKeyPress}
                    autoComplete="current-password"
                    className="h-12 pr-12 bg-slate-50 border-slate-200 focus:border-blue-500 focus:ring-blue-500 rounded-xl transition-all duration-300 hover:bg-slate-100"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 transition-colors duration-200 rounded-lg hover:bg-slate-100"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Error message */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 animate-in slide-in-from-top-2 duration-300">
                  <p className="text-red-600 text-sm flex items-center gap-2">
                    <span className="flex-shrink-0 w-2 h-2 bg-red-500 rounded-full"></span>
                    {error}
                  </p>
                </div>
              )}

              {/* Sign in button */}
              <Button 
                type="submit"
                className="w-full h-12 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 hover:from-blue-700 hover:via-purple-700 hover:to-pink-700 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transform transition-all duration-300 hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none" 
                disabled={loading || !username || !password}
              >
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Signing in...</span>
                  </div>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    🔐 Sign In to Dashboard
                  </span>
                )}
              </Button>
            </form>
          </div>

          {/* Footer */}
          <div className="px-8 pb-8">
            <div className="border-t border-slate-200 pt-6 text-center space-y-2">
              <p className="text-xs text-slate-500">
                Secure inventory management powered by {appName}
              </p>
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} All rights reserved
              </p>
            </div>
          </div>
        </div>

        {/* Additional info */}
        <div className="mt-6 text-center">
          <p className="text-sm text-slate-600">
            Need help? Contact your system administrator
          </p>
        </div>
      </div>
    </div>
  );
}
