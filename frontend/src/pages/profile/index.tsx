import { selectuser } from "@/Feature/Userslice";
import axios from "axios";
import { CreditCard, ExternalLink, FileText, Globe, Laptop, LogOut, Mail, ShieldCheck, Smartphone, User } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const ProfilePage = () => {
  const user = useSelector(selectuser);
  const userEmail = user?.email || "student@internarea.com";
  const [subStatus, setSubStatus] = useState<any>(null);
  const [resumes, setResumes] = useState<any[]>([]);
  const [authData, setAuthData] = useState<any>({ history: [], activeSessions: [], trustedDevices: [] });
  const [currentSessionId, setCurrentSessionId] = useState("");
  const [sessionMsg, setSessionMsg] = useState("");

  const loadProfileData = () => {
    axios
      .get(`${API}/subscription/status?email=${encodeURIComponent(userEmail)}`)
      .then((res) => setSubStatus(res.data))
      .catch(() => {});

    axios
      .get(`${API}/resume/history?email=${encodeURIComponent(userEmail)}`)
      .then((res) => setResumes(res.data || []))
      .catch(() => {});

    axios
      .get(`${API}/auth/history?email=${encodeURIComponent(userEmail)}`)
      .then((res) => setAuthData(res.data || { history: [], activeSessions: [], trustedDevices: [] }))
      .catch(() => {});
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentSessionId(localStorage.getItem("sessionId") || "");
    }
    loadProfileData();
  }, [userEmail]);

  const handleRevokeSession = async (sessionId: string) => {
    try {
      const res = await axios.post(`${API}/auth/sessions/revoke`, { email: userEmail, sessionId });
      setSessionMsg(res.data.message);
      loadProfileData();
    } catch {
      setSessionMsg("Could not sign out device.");
    }
  };

  const handleSignOutOtherDevices = async () => {
    try {
      const res = await axios.post(`${API}/auth/sessions/revoke`, {
        email: userEmail,
        revokeOthers: true,
        currentSessionId
      });
      setSessionMsg(res.data.message);
      loadProfileData();
    } catch {
      setSessionMsg("Could not sign out other devices.");
    }
  };

  const defaultResume = resumes.find((r) => r.isDefault) || resumes[0];

  return (
    <div className="min-h-screen bg-gray-50 py-8 text-gray-900">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 border-b border-gray-200 pb-5 mb-5">
            {user?.photo ? (
              <img src={user.photo} alt={user.name} className="w-16 h-16 rounded-full border border-gray-300" />
            ) : (
              <div className="w-16 h-16 rounded-full border border-gray-300 bg-gray-100 flex items-center justify-center">
                <User className="h-8 w-8 text-gray-500" />
              </div>
            )}
            <div className="text-center sm:text-left">
              <h1 className="text-xl font-bold text-gray-900">{user?.name || "Student Profile"}</h1>
              <div className="mt-1 flex items-center justify-center sm:justify-start text-gray-600 text-sm">
                <Mail className="h-4 w-4 mr-1.5" />
                <span>{userEmail}</span>
              </div>
            </div>
          </div>

          {/* Subscription & Quota Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 text-sm">
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="text-xs text-gray-500">Current Plan</div>
              <div className="text-lg font-bold text-gray-900 mt-1">{subStatus?.planName || "Free Plan"}</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="text-xs text-gray-500">Remaining Application Quota</div>
              <div className="text-lg font-bold text-gray-900 mt-1">
                {subStatus?.remainingQuota ?? 1} <span className="text-xs font-normal text-gray-500">({subStatus?.applicationsUsed ?? 0} used)</span>
              </div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="text-xs text-gray-500">Renewal Date</div>
              <div className="text-lg font-bold text-gray-900 mt-1">
                {subStatus?.renewalDate ? new Date(subStatus.renewalDate).toLocaleDateString("en-IN") : "N/A"}
              </div>
            </div>
          </div>

          {/* Default Resume */}
          <div className="border border-gray-200 rounded-lg p-4 mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-gray-50">
            <div className="flex items-center space-x-3">
              <FileText className="text-blue-600" size={18} />
              <div className="text-sm">
                <div className="font-semibold text-gray-900">
                  {defaultResume
                    ? `Default Resume: Version ${defaultResume.version || 1} (${defaultResume.template || "Modern"})`
                    : "No Default Resume Generated Yet"}
                </div>
                <div className="text-xs text-gray-500">Automatically attached to internship applications</div>
              </div>
            </div>
            <Link href="/resume" className="text-xs font-semibold bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700">
              Manage Resumes
            </Link>
          </div>

          {/* Previous Invoices */}
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-base font-bold text-gray-900 flex items-center">
                <CreditCard size={16} className="mr-1.5 text-gray-700" /> Previous Invoices
              </h2>
              <Link href="/subscription" className="text-xs font-semibold text-blue-600 hover:underline">
                Manage Subscription
              </Link>
            </div>
            {!subStatus?.invoices || subStatus.invoices.length === 0 ? (
              <p className="text-xs text-gray-500 border border-gray-200 rounded p-3">No subscription invoices yet.</p>
            ) : (
              <div className="overflow-x-auto border border-gray-200 rounded">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 px-3">Transaction ID</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {subStatus.invoices.map((inv: any) => (
                      <tr key={inv._id}>
                        <td className="py-2 px-3">{new Date(inv.createdAt).toLocaleDateString("en-IN")}</td>
                        <td className="py-2 px-3">{inv.planName || inv.plan}</td>
                        <td className="py-2 px-3">₹{inv.amount}</td>
                        <td className="py-2 px-3 font-mono">{inv.paymentId || inv.orderId}</td>
                        <td className="py-2 px-3 uppercase">{inv.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/userapplication" className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded hover:bg-blue-700">
              View Applications <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
            </Link>
            <Link href="/subscription" className="inline-flex items-center px-4 py-2 bg-gray-800 text-white text-xs font-semibold rounded hover:bg-gray-900">
              Upgrade / Renew Plan
            </Link>
          </div>
        </div>

        {/* Active Sessions & Trusted Devices */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-gray-200 pb-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center">
                <ShieldCheck size={18} className="mr-1.5 text-blue-600" /> Active Sessions & Trusted Devices
              </h2>
              <p className="text-xs text-gray-500">Review active logins across devices and sign out remotely if needed.</p>
            </div>
            {authData.activeSessions?.length > 0 && (
              <button
                onClick={handleSignOutOtherDevices}
                className="text-xs font-semibold text-red-600 border border-red-200 bg-red-50 px-3 py-1.5 rounded hover:bg-red-100 inline-flex items-center w-fit"
              >
                <LogOut size={13} className="mr-1.5" /> Sign Out From Other Devices
              </button>
            )}
          </div>

          {sessionMsg && <div className="mb-3 p-2 bg-blue-50 text-blue-800 text-xs rounded">{sessionMsg}</div>}

          {!authData.activeSessions || authData.activeSessions.length === 0 ? (
            <p className="text-xs text-gray-500">
              No tracked active sessions yet. Sign in via <Link href="/login" className="text-blue-600 underline">Sign In</Link> or Continue with Google to record device sessions.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {authData.activeSessions.map((s: any) => (
                <div key={s.sessionId} className="py-3 flex flex-col sm:flex-row justify-between sm:items-center gap-2 text-xs">
                  <div className="flex items-start gap-2.5">
                    {s.deviceType === "mobile" ? <Smartphone size={16} className="text-gray-500 mt-0.5" /> : <Laptop size={16} className="text-gray-500 mt-0.5" />}
                    <div>
                      <div className="font-semibold text-gray-900">
                        {s.browser} {s.browserVersion} on {s.os} ({s.deviceType} — {s.deviceModel})
                        {s.sessionId === currentSessionId && (
                          <span className="ml-2 text-[11px] bg-green-100 text-green-800 px-2 py-0.5 rounded">Current</span>
                        )}
                      </div>
                      <div className="text-gray-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span>IP: {s.ip}</span>
                        <span>• <Globe size={11} className="inline mr-0.5" />{s.geoLocation}</span>
                        <span>• Started: {new Date(s.createdAt).toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRevokeSession(s.sessionId)}
                    className="text-xs text-red-600 hover:underline font-medium w-fit"
                  >
                    Sign Out
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Login History */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-bold text-gray-900 mb-1">Login History</h2>
          <p className="text-xs text-gray-500 mb-4">Complete log of browser, OS, device type, device model, IP address, location, and login status.</p>

          {!authData.history || authData.history.length === 0 ? (
            <p className="text-xs text-gray-500">No login history recorded yet.</p>
          ) : (
            <div className="overflow-x-auto border border-gray-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                  <tr>
                    <th className="py-2 px-3">Date & Time</th>
                    <th className="py-2 px-3">Browser & Version</th>
                    <th className="py-2 px-3">OS & Device</th>
                    <th className="py-2 px-3">IP & Location</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {authData.history.map((h: any, i: number) => (
                    <tr key={h._id || i}>
                      <td className="py-2 px-3 whitespace-nowrap">{new Date(h.timestamp).toLocaleString("en-IN")}</td>
                      <td className="py-2 px-3">{h.browser} {h.browserVersion}</td>
                      <td className="py-2 px-3">
                        {h.os} ({h.deviceType}{h.deviceModel ? ` - ${h.deviceModel}` : ""})
                        {h.isNewEnvironment && (
                          <span className="ml-1.5 text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">New Device</span>
                        )}
                      </td>
                      <td className="py-2 px-3">{h.ip} • {h.geoLocation}</td>
                      <td className="py-2 px-3 font-medium">
                        <span className={
                          h.status === "success" || h.status === "otp_verified" ? "text-green-700" :
                          h.status === "otp_pending" ? "text-amber-700" : "text-red-700"
                        }>
                          {h.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
