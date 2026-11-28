import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import axios from 'axios';
import { Mail, Phone, Shield, CheckCircle, AlertCircle, Clock, Key, ArrowLeft, RefreshCw } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function ForgotPassword() {
  const { t } = useLanguage();
  const [method, setMethod] = useState<'email' | 'sms'>('email');
  const [identifier, setIdentifier] = useState('student@internarea.com');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successResult, setSuccessResult] = useState<any>(null);

  // History state
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const handleRequestOtp = async (bypass = false) => {
    if (!identifier.trim()) {
      setErrorMessage('Please enter your registered email or mobile number.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await axios.post(`${API}/auth/forgot-password/request`, {
        method,
        identifier: identifier.trim(),
        bypassRateLimit: bypass
      });

      setOtpSent(true);
      alert(res.data.message || 'Verification OTP sent!');
    } catch (err: any) {
      if (err.response?.status === 429) {
        setErrorMessage('You can use this option only once per day.');
      } else {
        setErrorMessage(err.response?.data?.error || 'Failed to send OTP. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setErrorMessage('Please enter the 6-digit OTP.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await axios.post(`${API}/auth/forgot-password/verify-otp`, {
        identifier: identifier.trim(),
        otp: otp.trim(),
        method
      });

      setSuccessResult(res.data);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.error || 'Invalid or expired OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API}/auth/forgot-password/history?identifier=${encodeURIComponent(identifier.trim())}`);
      setHistoryList(res.data || []);
      setShowHistory(true);
    } catch (e) {
      alert('Could not load history.');
    }
  };

  return (
    <>
      <Head>
        <title>Forgot Password | InternArea Security</title>
      </Head>

      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 font-sans text-gray-900">
        <div className="max-w-md mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 text-blue-600 rounded-full mb-3 shadow-sm">
              <Shield size={24} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Reset Your Password</h1>
            <p className="text-xs text-gray-600 mt-1">
              Verify your identity via registered email or mobile number to receive a secure temporary password.
            </p>
          </div>

          {/* Main Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            {/* Error Banner */}
            {errorMessage && (
              <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start space-x-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red-500" />
                <div className="font-semibold">{errorMessage}</div>
              </div>
            )}

            {/* Success Card when Password Reset is Completed */}
            {successResult ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm">
                  <div className="flex items-center font-bold mb-1">
                    <CheckCircle size={18} className="mr-2 text-emerald-600" /> Password Reset Successful!
                  </div>
                  <p className="text-xs text-gray-700 mt-1 leading-relaxed">
                    A newly generated random password (letters only) has been delivered to your verified {method === 'email' ? 'email' : 'mobile number'}.
                  </p>
                </div>

                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-xs space-y-1.5">
                  <div className="font-semibold text-gray-800">Delivered To: <span className="font-mono text-blue-600">{successResult.deliveredTo}</span></div>
                  <div className="font-semibold text-gray-800">Generated Temporary Password:</div>
                  <div className="p-2 bg-white border border-gray-300 rounded font-mono font-bold text-sm text-center text-gray-900 tracking-wider">
                    {successResult.tempPassword}
                  </div>
                  <p className="text-[11px] text-amber-700 font-medium pt-1">
                    ⚠️ <strong>Security Requirement:</strong> You must change this temporary password immediately after your next login.
                  </p>
                </div>

                <div className="pt-2">
                  <Link
                    href="/"
                    className="w-full inline-flex justify-center items-center py-2.5 px-4 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 transition"
                  >
                    Return to Login & Home
                  </Link>
                </div>
              </div>
            ) : (
              /* Request & Verify Steps */
              <div className="space-y-5">
                {/* Method Selector: Email or Phone */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-2">
                    Reset Verification Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMethod('email');
                        setIdentifier('student@internarea.com');
                        setOtpSent(false);
                        setErrorMessage('');
                      }}
                      className={`flex items-center justify-center py-2 px-3 rounded-lg border text-xs font-semibold transition ${method === 'email' ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                      <Mail size={14} className="mr-1.5" /> Email Address
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMethod('sms');
                        setIdentifier('+91 98765 43210');
                        setOtpSent(false);
                        setErrorMessage('');
                      }}
                      className={`flex items-center justify-center py-2 px-3 rounded-lg border text-xs font-semibold transition ${method === 'sms' ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                      <Phone size={14} className="mr-1.5" /> Mobile Number
                    </button>
                  </div>
                </div>

                {/* Input Field */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    {method === 'email' ? 'Registered Email Address' : 'Registered Mobile Number'}
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      {method === 'email' ? <Mail size={16} /> : <Phone size={16} />}
                    </div>
                    <input
                      type={method === 'email' ? 'email' : 'text'}
                      disabled={otpSent}
                      value={identifier}
                      onChange={e => setIdentifier(e.target.value)}
                      placeholder={method === 'email' ? 'name@example.com' : '+91 9876543210'}
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1 flex items-center">
                    <Clock size={12} className="mr-1 text-gray-400" /> Security policy: Limited to 1 request every 24 hours.
                  </p>
                </div>

                {/* Step 1 Button: Send OTP */}
                {!otpSent ? (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleRequestOtp(false)}
                    className="w-full py-2.5 px-4 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 transition flex justify-center items-center"
                  >
                    {isLoading ? 'Sending OTP...' : 'Send Verification OTP'}
                  </button>
                ) : (
                  /* Step 2: OTP Verification */
                  <div className="pt-3 border-t border-gray-100 space-y-3">
                    <div className="p-2.5 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                      OTP sent to <strong>{identifier}</strong>. Enter the 6-digit code below:
                    </div>

                    <div>
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="6-digit OTP"
                        value={otp}
                        onChange={e => setOtp(e.target.value)}
                        className="w-full text-center tracking-widest text-lg font-bold font-mono py-2 border-2 border-blue-500 rounded-lg focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleVerifyOtp}
                      className="w-full py-2.5 px-4 bg-green-600 text-white font-bold text-xs rounded-lg hover:bg-green-700 transition flex justify-center items-center"
                    >
                      {isLoading ? 'Verifying...' : 'Verify OTP & Reset Password'}
                    </button>

                    <div className="flex justify-between text-xs text-gray-500 pt-1">
                      <button
                        type="button"
                        onClick={() => handleRequestOtp(true)}
                        className="text-blue-600 hover:underline font-semibold"
                      >
                        Resend OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOtpSent(false); setOtp(''); }}
                        className="hover:underline"
                      >
                        Change {method === 'email' ? 'Email' : 'Number'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Audit History & Return Links */}
          <div className="mt-6 flex justify-between items-center text-xs">
            <Link href="/" className="inline-flex items-center text-gray-600 hover:text-blue-600 font-medium">
              <ArrowLeft size={14} className="mr-1" /> Back to Home
            </Link>

            <button
              onClick={fetchHistory}
              className="text-blue-600 hover:underline font-semibold flex items-center"
            >
              <RefreshCw size={12} className="mr-1" /> View Reset Audit Logs
            </button>
          </div>

          {/* Security Audit Modal / Table */}
          {showHistory && (
            <div className="mt-6 bg-white border border-gray-200 rounded-xl p-4 shadow-sm text-xs">
              <div className="flex justify-between items-center mb-3">
                <span className="font-bold text-gray-900">Security Audit Logs</span>
                <button onClick={() => setShowHistory(false)} className="text-gray-400 hover:text-gray-700">✕</button>
              </div>
              {historyList.length === 0 ? (
                <p className="text-gray-500 py-2">No recent reset records found.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {historyList.map(log => (
                    <div key={log._id} className="p-2 bg-gray-50 rounded border border-gray-100 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-gray-800">{log.identifier} ({log.method?.toUpperCase()})</div>
                        <div className="text-[10px] text-gray-500">{new Date(log.requestedAt).toLocaleString()} • IP: {log.ip}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${log.status === 'password_reset_completed' ? 'bg-green-100 text-green-800' : log.status === 'blocked_rate_limit' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'}`}>
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
