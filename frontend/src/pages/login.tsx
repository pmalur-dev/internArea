import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import { useDispatch } from 'react-redux';
import { login } from '@/Feature/Userslice';
import { auth, provider } from '@/firebase/firebase';
import { signInWithPopup, signOut } from 'firebase/auth';
import { ShieldCheck, Mail, Lock, AlertCircle, CheckCircle, Key } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

function getClientHints() {
  if (typeof window === 'undefined') return {};
  return {
    screenWidth: window.screen?.width || 1280,
    isLaptop: window.screen?.width <= 1536 && !/Mobile|Android|iPhone/i.test(navigator.userAgent)
  };
}

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('student@internarea.com');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [otpRequired, setOtpRequired] = useState(false);
  const [otp, setOtp] = useState('');
  const [mustChangePwd, setMustChangePwd] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const completeSessionLogin = (data: any, photo = '') => {
    const userPayload = {
      uid: data.user?.email || email,
      email: data.user?.email || email,
      name: data.user?.name || name || email.split('@')[0],
      photo: data.user?.photo || photo
    };
    if (typeof window !== 'undefined') {
      if (data.token) localStorage.setItem('token', data.token);
      if (data.sessionId) localStorage.setItem('sessionId', data.sessionId);
      localStorage.setItem('loggedInUser', JSON.stringify(userPayload));
      window.dispatchEvent(new Event('auth-state-changed'));
    }
    dispatch(login(userPayload));

    if (data.mustChangePassword) {
      setMustChangePwd(true);
      setOtpRequired(false);
      setInfoMsg('Temporary password detected. Please set a new permanent password to continue.');
      return;
    }

    router.push('/profile');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await axios.post(`${API}/auth/register`, { name, email, password, phoneNumber });
        setInfoMsg('Account created! You can now sign in.');
        setMode('login');
      } else {
        const res = await axios.post(`${API}/auth/login`, {
          email,
          password,
          clientHints: getClientHints()
        });
        if (res.data.requiresOtp) {
          setOtpRequired(true);
          setInfoMsg(res.data.message);
        } else {
          completeSessionLogin(res.data);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, provider);
      const gUser = result.user;
      const gEmail = gUser.email || email;
      setEmail(gEmail);

      const res = await axios.post(`${API}/auth/environment-login`, {
        email: gEmail,
        name: gUser.displayName || gEmail.split('@')[0],
        photo: gUser.photoURL || '',
        clientHints: getClientHints()
      });

      if (res.data.requiresOtp) {
        setOtpRequired(true);
        setInfoMsg(res.data.message);
      } else {
        completeSessionLogin(res.data, gUser.photoURL || '');
      }
    } catch (err: any) {
      if (err.response?.status === 403) {
        await signOut(auth).catch(() => {});
        setErrorMsg(err.response?.data?.error || 'Login blocked by environment security policy.');
      } else {
        setErrorMsg(err.response?.data?.error || err.message || 'Google login failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await axios.post(`${API}/auth/verify-login-otp`, {
        email,
        otp,
        clientHints: getClientHints()
      });
      completeSessionLogin(res.data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMsg('');
    setInfoMsg('');
    try {
      const res = await axios.post(`${API}/auth/resend-login-otp`, { email });
      setInfoMsg(res.data.message);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Please wait before resending OTP.');
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await axios.post(`${API}/auth/change-password`, { email, newPassword });
      router.push('/profile');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Could not update password.');
    }
  };

  return (
    <>
      <Head>
        <title>Sign In | InternArea Security</title>
      </Head>

      <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 text-gray-900">
        <div className="max-w-md mx-auto bg-white border border-gray-200 rounded-xl shadow-sm p-6">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 text-blue-600 rounded-full mb-2">
              <ShieldCheck size={24} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              {mustChangePwd ? 'Set New Password' : otpRequired ? 'Chrome OTP Verification' : mode === 'login' ? 'Sign In to InternArea' : 'Create Account'}
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Environment-aware security: Chrome requires Email OTP; Mobile access allowed 10:00 AM – 1:00 PM IST.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-start gap-2">
              <CheckCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mustChangePwd ? (
            <form onSubmit={handleSetNewPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700">
                Save Password & Continue
              </button>
            </form>
          ) : otpRequired ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Enter 6-Digit Email OTP ({email})</label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={e => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full text-center font-mono text-lg font-bold tracking-widest py-2 border-2 border-blue-500 rounded-lg"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-green-600 text-white font-bold text-xs rounded-lg hover:bg-green-700">
                {loading ? 'Verifying...' : 'Verify OTP & Trust Device'}
              </button>
              <div className="flex justify-between text-xs pt-1">
                <button type="button" onClick={handleResendOtp} className="text-blue-600 font-semibold hover:underline">
                  Resend OTP
                </button>
                <button type="button" onClick={() => setOtpRequired(false)} className="text-gray-500 hover:underline">
                  Back to Login
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
                      <input type="text" required value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Mobile Number</label>
                      <input type="text" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="+91 9876543210" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-2.5 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-gray-700">Password</label>
                    <Link href="/forgot-password" className="text-xs text-blue-600 hover:underline">
                      Forgot Password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-2.5 text-gray-400" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <button type="submit" disabled={loading} className="w-full py-2.5 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 flex justify-center items-center">
                  <Key size={14} className="mr-1.5" /> {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register'}
                </button>
              </form>

              <div className="my-4 flex items-center text-xs text-gray-400">
                <div className="flex-1 border-t border-gray-200" />
                <span className="px-2">OR</span>
                <div className="flex-1 border-t border-gray-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full bg-white border border-gray-300 rounded-lg py-2 px-4 flex items-center justify-center space-x-2 hover:bg-gray-50 text-xs font-semibold text-gray-700"
              >
                <span>Continue with Google</span>
              </button>

              <div className="mt-4 text-center text-xs text-gray-600">
                {mode === 'login' ? (
                  <>
                    New to InternArea?{' '}
                    <button type="button" onClick={() => setMode('register')} className="text-blue-600 font-semibold hover:underline">
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button type="button" onClick={() => setMode('login')} className="text-blue-600 font-semibold hover:underline">
                      Sign In
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
