import React, { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { auth, provider } from "../firebase/firebase";
import { Search, Globe, ShieldCheck, Menu, X } from "lucide-react";
import { signInWithPopup, signOut } from "firebase/auth";
import { toast } from "react-toastify";
import { useDispatch, useSelector } from "react-redux";
import { logout, selectuser } from "@/Feature/Userslice";
import { useLanguage, LANGUAGES } from "@/context/LanguageContext";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const Navbar = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectuser);
  const { language, changeLanguage, t } = useLanguage();
  const [adminUser, setAdminUser] = useState<{ username: string } | null>(null);
  const [chromeOtpEmail, setChromeOtpEmail] = useState("");
  const [chromeOtpCode, setChromeOtpCode] = useState("");
  const [showChromeModal, setShowChromeModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const syncAuth = () => {
      if (typeof window === "undefined") return;
      const savedAdmin = localStorage.getItem("adminUser");
      if (savedAdmin) {
        try {
          setAdminUser(JSON.parse(savedAdmin));
        } catch {
          setAdminUser(null);
        }
      } else {
        setAdminUser(null);
      }
    };
    syncAuth();
    window.addEventListener("auth-state-changed", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("auth-state-changed", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  const isLoggedIn = Boolean(user || adminUser);

  const handlelogin = async () => {
    try {
      const result = await signInWithPopup(auth, provider);
      const gUser = result.user;
      const gEmail = gUser.email || "";

      const envRes = await axios.post(`${API}/auth/environment-login`, {
        email: gEmail,
        name: gUser.displayName,
        photo: gUser.photoURL,
        clientHints: {
          screenWidth: typeof window !== "undefined" ? window.screen?.width : 1280,
          isLaptop:
            typeof window !== "undefined"
              ? window.screen?.width <= 1536 && !/Mobile|Android|iPhone/i.test(navigator.userAgent)
              : false
        }
      });

      if (envRes.data.requiresOtp) {
        setChromeOtpEmail(gEmail);
        setShowChromeModal(true);
        toast.info(envRes.data.message);
      } else {
        if (envRes.data.token) localStorage.setItem("token", envRes.data.token);
        if (envRes.data.sessionId) localStorage.setItem("sessionId", envRes.data.sessionId);
        if (typeof window !== "undefined") window.dispatchEvent(new Event("auth-state-changed"));
        toast.success(envRes.data.message || "Logged in successfully");
      }
      setMobileMenuOpen(false);
    } catch (error: any) {
      if (error.response?.status === 403) {
        await signOut(auth).catch(() => {});
        toast.error(error.response?.data?.error || "Mobile login restricted to 10:00 AM - 1:00 PM IST");
      } else {
        console.error(error);
        toast.error(error.response?.data?.error || "Login failed");
      }
    }
  };

  const verifyChromeLoginOtp = async () => {
    try {
      const res = await axios.post(`${API}/auth/verify-login-otp`, {
        email: chromeOtpEmail,
        otp: chromeOtpCode
      });
      if (res.data.token) localStorage.setItem("token", res.data.token);
      if (res.data.sessionId) localStorage.setItem("sessionId", res.data.sessionId);
      if (typeof window !== "undefined") window.dispatchEvent(new Event("auth-state-changed"));
      setShowChromeModal(false);
      setChromeOtpCode("");
      toast.success(res.data.message || "Verified & device marked trusted!");
    } catch (err: any) {
      toast.error(err.response?.data?.error || "Invalid or expired OTP");
    }
  };

  const handlelogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("sessionId");
      localStorage.removeItem("token");
      localStorage.removeItem("loggedInUser");
      localStorage.removeItem("adminUser");
      setAdminUser(null);
      window.dispatchEvent(new Event("auth-state-changed"));
    }
    dispatch(logout());
    setMobileMenuOpen(false);
    signOut(auth).catch(() => {});
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
        <div className="flex justify-between h-14 items-center gap-2 min-w-0">
          {/* Logo */}
          <Link href="/" className="flex-shrink-0 flex items-center">
            <img src="/logo.png" alt="InternArea" className="h-8 sm:h-9 w-auto" />
          </Link>

          {/* Compact Desktop / Laptop Nav Links */}
          <nav className="hidden lg:flex items-center gap-3 xl:gap-5 text-xs xl:text-sm font-medium min-w-0">
            <Link href="/internships" className="text-gray-700 hover:text-blue-600 transition truncate max-w-[115px] xl:max-w-none" title={t("internships")}>
              {t("internships")}
            </Link>
            <Link href="/public" className="text-gray-700 hover:text-blue-600 transition truncate max-w-[115px] xl:max-w-none" title={t("publicSpace")}>
              {t("publicSpace")}
            </Link>
            <Link href="/resume" className="text-gray-700 hover:text-blue-600 transition truncate max-w-[125px] xl:max-w-none" title={t("resumeBuilder")}>
              {t("resumeBuilder")}
            </Link>
            <Link href="/subscription" className="text-gray-700 hover:text-blue-600 transition truncate max-w-[115px] xl:max-w-none" title={t("subscription")}>
              {t("subscription")}
            </Link>
            <Link href="/job" className="text-gray-700 hover:text-blue-600 transition truncate max-w-[90px] xl:max-w-none" title={t("jobs")}>
              {t("jobs")}
            </Link>
          </nav>

          {/* Compact Search (Large Laptop/Desktop inline) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typeof window !== "undefined") {
                window.location.href = searchQuery.trim()
                  ? `/internship?q=${encodeURIComponent(searchQuery.trim())}`
                  : "/internship";
              }
            }}
            className="hidden xl:flex items-center bg-gray-100 rounded-md px-2 py-1 border border-gray-200 flex-shrink-0"
          >
            <Search size={14} className="text-gray-400 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="ml-1.5 bg-white text-gray-900 placeholder-gray-500 focus:outline-none text-xs w-36 border border-gray-300 rounded px-1.5 py-0.5"
            />
            <button type="submit" className="ml-1.5 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded px-2 py-0.5 transition">
              {t("searchButton")}
            </button>
          </form>

          {/* Right Controls: Search Toggle (mobile/tablet/lg) + Language + Auth + Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="xl:hidden p-1.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100"
              aria-label="Toggle Search"
              title={t("searchButton")}
            >
              <Search size={16} />
            </button>

            {/* Compact Language Switcher */}
            <div className="flex items-center bg-gray-50 border border-gray-200 rounded px-1.5 py-1">
              <Globe size={13} className="text-gray-500 mr-1 hidden sm:inline flex-shrink-0" />
              <select
                value={language}
                onChange={(e) => changeLanguage(e.target.value as any)}
                className="bg-transparent text-[11px] font-semibold text-gray-700 focus:outline-none cursor-pointer max-w-[78px] sm:max-w-[96px] xl:max-w-[115px]"
                title="Language"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.flag} {lang.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Auth Controls (Tablet md+ & Laptop/Desktop) */}
            <div className="hidden md:flex items-center gap-1.5">
              {isLoggedIn ? (
                <>
                  {user ? (
                    <Link
                      href="/profile"
                      title="Profile & Login History"
                      className="flex items-center space-x-1.5 bg-green-50 border border-green-200 text-green-800 px-2.5 py-1 rounded text-xs font-semibold hover:bg-green-100 transition whitespace-nowrap"
                    >
                      {user.photo && (
                        <img src={user.photo} alt="" className="w-5 h-5 rounded-full border border-green-300" />
                      )}
                      <span>Logged in</span>
                    </Link>
                  ) : (
                    <Link
                      href="/adminpanel"
                      className="flex items-center bg-green-50 border border-green-200 text-green-800 px-2.5 py-1 rounded text-xs font-semibold hover:bg-green-100 transition whitespace-nowrap"
                    >
                      Logged in (Admin)
                    </Link>
                  )}
                  <button
                    className="text-xs font-semibold px-2.5 py-1 text-gray-700 hover:bg-gray-100 rounded border border-gray-200 transition whitespace-nowrap"
                    onClick={handlelogout}
                  >
                    {t("logout")}
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-xs font-semibold text-blue-600 hover:bg-blue-50 border border-blue-200 px-2.5 py-1 rounded transition whitespace-nowrap"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/adminlogin"
                    className="text-xs font-semibold text-gray-600 hover:bg-gray-100 border border-gray-200 px-2 py-1 rounded transition whitespace-nowrap"
                  >
                    Admin
                  </Link>
                  <button
                    onClick={handlelogin}
                    className="bg-white border border-gray-300 rounded px-2.5 py-1 flex items-center space-x-1.5 hover:bg-gray-50 text-xs font-medium transition whitespace-nowrap"
                    title={t("loginWithGoogle")}
                  >
                    <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <span className="hidden xl:inline text-gray-700">{t("loginWithGoogle")}</span>
                    <span className="xl:hidden text-gray-700">Google</span>
                  </button>
                </>
              )}
            </div>

            {/* Hamburger Button (Mobile & Tablet) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 rounded border border-gray-200 text-gray-700 hover:bg-gray-100"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Collapsible Search Bar for Mobile, Tablet & Standard Laptop (< xl) */}
        {searchOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typeof window !== "undefined") {
                window.location.href = searchQuery.trim()
                  ? `/internship?q=${encodeURIComponent(searchQuery.trim())}`
                  : "/internship";
              }
            }}
            className="xl:hidden pb-2.5 pt-1 flex items-center gap-2 border-t border-gray-100"
          >
            <div className="flex-1 flex items-center bg-gray-100 rounded px-2.5 py-1.5 border border-gray-200">
              <Search size={15} className="text-gray-400 flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="ml-2 flex-1 bg-white text-gray-900 placeholder-gray-500 text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none min-w-0"
              />
            </div>
            <button type="submit" className="text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded px-3 py-1.5 flex-shrink-0">
              {t("searchButton")}
            </button>
          </form>
        )}

        {/* Collapsible Mobile / Tablet Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-200 py-3 space-y-3 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-medium text-xs">
              <Link href="/internships" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                {t("internships")}
              </Link>
              <Link href="/public" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                {t("publicSpace")}
              </Link>
              <Link href="/resume" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                {t("resumeBuilder")}
              </Link>
              <Link href="/subscription" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                {t("subscription")}
              </Link>
              <Link href="/job" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                {t("jobs")}
              </Link>
              <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                Profile
              </Link>
              {adminUser && (
                <Link href="/adminpanel" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                  Admin Panel
                </Link>
              )}
              {!isLoggedIn && (
                <Link href="/adminlogin" onClick={() => setMobileMenuOpen(false)} className="px-2.5 py-2 rounded hover:bg-gray-100 text-gray-800 truncate">
                  Admin Login
                </Link>
              )}
            </div>

            <div className="md:hidden flex flex-wrap gap-2 pt-2 border-t border-gray-100 text-xs">
              {isLoggedIn ? (
                <div className="w-full flex items-center justify-between gap-2">
                  <Link
                    href={adminUser ? "/adminpanel" : "/profile"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 text-center py-2 bg-green-50 border border-green-200 text-green-800 rounded font-semibold"
                  >
                    {adminUser ? "Logged in (Admin)" : "Logged in"}
                  </Link>
                  <button onClick={handlelogout} className="px-4 py-2 border border-gray-300 rounded font-semibold text-gray-700">
                    {t("logout")}
                  </button>
                </div>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center py-2 bg-blue-600 text-white rounded font-semibold">
                    Sign In
                  </Link>
                  <Link href="/forgot-password" onClick={() => setMobileMenuOpen(false)} className="flex-1 text-center py-2 border border-gray-300 rounded font-semibold text-gray-700">
                    Forgot Password
                  </Link>
                  <button onClick={handlelogin} className="w-full py-2 border border-gray-300 rounded font-semibold text-gray-700 bg-white">
                    {t("loginWithGoogle")}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Chrome OTP Modal */}
      {showChromeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl border border-gray-200 text-gray-900">
            <div className="flex items-center gap-2 font-bold text-base mb-2">
              <ShieldCheck size={20} className="text-blue-600" /> Google Chrome OTP Check
            </div>
            <p className="text-xs text-gray-600 mb-3">
              Enter the 6-digit OTP sent to <strong>{chromeOtpEmail}</strong> to verify your browser and mark this device as trusted.
            </p>
            <input
              type="text"
              maxLength={6}
              value={chromeOtpCode}
              onChange={(e) => setChromeOtpCode(e.target.value)}
              placeholder="6-digit OTP"
              className="w-full text-center font-mono font-bold text-lg py-2 border-2 border-blue-500 rounded-lg mb-3"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button
                onClick={() => {
                  setShowChromeModal(false);
                  signOut(auth).catch(() => {});
                }}
                className="px-3 py-1.5 rounded border border-gray-300 text-gray-600"
              >
                Cancel
              </button>
              <button
                onClick={verifyChromeLoginOtp}
                className="px-4 py-1.5 rounded bg-blue-600 text-white font-bold hover:bg-blue-700"
              >
                Verify & Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
