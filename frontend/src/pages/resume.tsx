import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Head from 'next/head';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { selectuser } from '@/Feature/Userslice';
import { useLanguage } from '@/context/LanguageContext';
import { User, GraduationCap, Briefcase, Code, Globe, Award, Download, CheckCircle, ShieldCheck } from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function ResumeBuilder() {
  const user = useSelector(selectuser);
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'form' | 'preview' | 'pay' | 'history'>('form');

  // Personal Info Form
  const [personalDetails, setPersonalDetails] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '+91 98765 43210',
    location: 'Bengaluru, India',
    profilePhoto: user?.photo || '',
    careerObjective: 'Motivated software student eager to learn and contribute to full-stack web development projects.',
    socialLinks: { linkedin: 'linkedin.com/in/pradeep', github: 'github.com/pradeep', portfolio: 'pradeep.dev' }
  });

  const [education, setEducation] = useState([
    { degree: 'B.Tech in Computer Science', institution: 'VTU University', year: '2022 - 2026', grade: '8.8 CGPA' }
  ]);

  const [skills, setSkills] = useState('React, Next.js, Node.js, Express, MongoDB, JavaScript, Git');

  const [internships, setInternships] = useState([
    { title: 'Web Development Trainee', company: 'Internshala', duration: 'Jan 2024 - Mar 2024', description: 'Built dynamic responsive portals and learned full-stack principles.' }
  ]);

  const [projects, setProjects] = useState([
    { title: 'InternArea Web Platform', techStack: 'Next.js, Node.js, MongoDB', link: 'https://internarea.app', description: 'Internship portal with resume builder and payment flow.' }
  ]);

  const [certifications, setCertifications] = useState(['Full Stack Web Development Certification']);
  const [achievements, setAchievements] = useState(['1st Place in College Coding Competition']);
  const [languages, setLanguages] = useState(['English', 'Hindi', 'Kannada']);
  const [references, setReferences] = useState([{ name: 'Dr. Ramesh Sharma', contact: 'ramesh@college.edu' }]);

  // Design options
  const [template, setTemplate] = useState('modern');
  const [themeColor, setThemeColor] = useState('#2563EB');
  const [fontFamily, setFontFamily] = useState('sans');

  // OTP & Payment State
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');
  const [isPaying, setIsPaying] = useState(false);
  const [generatedResume, setGeneratedResume] = useState<any>(null);

  // History & Auth State
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [authToken, setAuthToken] = useState('');
  const [authEmail, setAuthEmail] = useState('');

  const getAuthToken = () => {
    if (typeof window === 'undefined') return authToken;
    return localStorage.getItem('token') || authToken;
  };

  const getAuthHeaders = () => {
    const token = getAuthToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchHistory = async (tokenOverride?: string) => {
    try {
      const token = tokenOverride ?? getAuthToken();
      if (!token) {
        setHistoryList([]);
        return;
      }
      const res = await axios.get(`${API}/resume/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setHistoryList(res.data || []);
    } catch (e) {}
  };

  useEffect(() => {
    const syncAuth = () => {
      if (typeof window === 'undefined') return;
      const token = localStorage.getItem('token') || '';
      setAuthToken(token);

      let resolvedEmail = user?.email || '';
      let resolvedName = user?.name || '';
      let resolvedPhoto = user?.photo || '';

      if (!resolvedEmail) {
        const savedUser = localStorage.getItem('loggedInUser');
        if (savedUser) {
          try {
            const parsed = JSON.parse(savedUser);
            resolvedEmail = parsed?.email || '';
            resolvedName = resolvedName || parsed?.name || '';
            resolvedPhoto = resolvedPhoto || parsed?.photo || '';
          } catch {}
        }
      }

      setAuthEmail(resolvedEmail);
      if (resolvedEmail || resolvedName) {
        setPersonalDetails(prev => ({
          ...prev,
          fullName: prev.fullName || resolvedName || '',
          email: resolvedEmail || prev.email,
          profilePhoto: prev.profilePhoto || resolvedPhoto || ''
        }));
      }

      fetchHistory(token);
    };

    syncAuth();
    window.addEventListener('auth-state-changed', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('auth-state-changed', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, [user]);

  const activeAccountEmail = (authEmail || user?.email || '').trim().toLowerCase();

  const handleRequestOtp = async () => {
    setOtpError('');
    setOtpSuccess('');
    const token = getAuthToken();
    if (!token || !activeAccountEmail) {
      setOtpError('Please sign in to your InternArea account before requesting a verification OTP.');
      return;
    }
    if (!personalDetails.fullName.trim()) {
      setOtpError('Please enter your Full Name before requesting an OTP.');
      return;
    }
    setIsSendingOtp(true);
    try {
      const res = await axios.post(
        `${API}/resume/request-otp`,
        {
          personalDetails: {
            ...personalDetails,
            email: activeAccountEmail,
          }
        },
        {
          headers: getAuthHeaders(),
          timeout: 20000
        }
      );
      setOtpSent(true);
      setOtpSuccess(res.data.message || `OTP sent to ${activeAccountEmail}.`);
    } catch (err: any) {
      setOtpSent(false);
      setOtpError(err.response?.data?.error || err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError('');
    setOtpSuccess('');
    const token = getAuthToken();
    if (!token || !activeAccountEmail) {
      setOtpError('Please sign in again before verifying your OTP.');
      return;
    }
    if (!otp.trim()) {
      setOtpError('Please enter the 6-digit OTP.');
      return;
    }
    setIsVerifyingOtp(true);
    try {
      const res = await axios.post(
        `${API}/resume/verify-otp`,
        {
          otp: otp.trim()
        },
        {
          headers: getAuthHeaders(),
          timeout: 15000
        }
      );
      if (res.data.verified) {
        setOtpVerified(true);
        setOtpSuccess(t('otpVerifiedSuccess'));
      }
    } catch (err: any) {
      setOtpError(err.response?.data?.error || t('errorInvalidOtp'));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const getPayload = () => ({
    personalDetails,
    education,
    skills: skills.split(',').map(s => s.trim()).filter(Boolean),
    workExperience: internships,
    internships,
    projects,
    certifications,
    achievements,
    languages,
    references,
    template,
    themeColor,
    fontFamily
  });

  const handlePayAndGenerate = async () => {
    if (!otpVerified) {
      alert('Please verify your email via OTP first.');
      return;
    }

    try {
      setIsPaying(true);
      const { data: orderData } = await axios.post(
        `${API}/resume/create-order`,
        {},
        { headers: getAuthHeaders() }
      );

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
        amount: orderData.amount,
        currency: 'INR',
        name: 'InternArea Resume Builder',
        description: 'Resume Generation (₹50)',
        order_id: orderData.orderId,
        handler: async function (response: any) {
          try {
            const { data: result } = await axios.post(
              `${API}/resume/confirm-payment`,
              {
                payment_id: response.razorpay_payment_id || `pay_${Date.now()}`,
                order_id: response.razorpay_order_id || orderData.orderId,
                signature: response.razorpay_signature || 'sig',
                resumeData: getPayload()
              },
              { headers: getAuthHeaders() }
            );
            setGeneratedResume(result);
            fetchHistory();
            alert('Resume generated successfully!');
          } catch (e: any) {
            alert(e.response?.data?.error || 'Payment error');
          }
        },
        prefill: {
          name: personalDetails.fullName,
          email: activeAccountEmail || personalDetails.email,
          contact: personalDetails.phone
        }
      };

      // @ts-ignore
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        // @ts-ignore
        new (window as any).Razorpay(options).open();
      } else {
        const { data: result } = await axios.post(
          `${API}/resume/confirm-payment`,
          {
            payment_id: `pay_test_${Date.now()}`,
            order_id: orderData.orderId,
            signature: 'test_sig',
            resumeData: getPayload()
          },
          { headers: getAuthHeaders() }
        );
        setGeneratedResume(result);
        fetchHistory();
        alert('Resume generated successfully (Test Mode)!');
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Payment failed');
    } finally {
      setIsPaying(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await axios.put(`${API}/resume/set-default/${id}`, {}, { headers: getAuthHeaders() });
      alert('Resume set as default.');
      fetchHistory();
    } catch (e) {
      alert('Failed to set default.');
    }
  };

  return (
    <>
      <Head>
        <title>{t('resumeTitle')} | InternArea</title>
      </Head>

      <div className="max-w-5xl mx-auto px-4 py-8 text-gray-900 font-sans">
        {/* Simple Page Header */}
        <div className="border-b border-gray-200 pb-4 mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('resumeTitle')}</h1>
            <p className="text-sm text-gray-600 mt-0.5">{t('resumeSubtitle')}</p>
          </div>
          <div className="text-sm font-semibold bg-blue-50 text-blue-700 px-3 py-1 rounded border border-blue-200">
            ₹50 / Resume
          </div>
        </div>

        {/* Simple Tabs */}
        <div className="flex flex-wrap sm:flex-nowrap border-b border-gray-200 mb-6 gap-1 text-xs sm:text-sm font-medium overflow-x-auto">
          <button
            onClick={() => setActiveTab('form')}
            className={`py-2 px-3 sm:px-4 border-b-2 whitespace-nowrap transition ${activeTab === 'form' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
          >
            {t('tabForm')}
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`py-2 px-3 sm:px-4 border-b-2 whitespace-nowrap transition ${activeTab === 'preview' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
          >
            {t('tabPreview')}
          </button>
          <button
            onClick={() => setActiveTab('pay')}
            className={`py-2 px-3 sm:px-4 border-b-2 whitespace-nowrap transition ${activeTab === 'pay' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
          >
            {t('tabPayment')}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-2 px-3 sm:px-4 border-b-2 whitespace-nowrap transition ${activeTab === 'history' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
          >
            {t('tabHistory')}
          </button>
        </div>

        {/* TAB 1: SIMPLE CLEAN FORM */}
        {activeTab === 'form' && (
          <div className="space-y-6">
            {/* Personal Details */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h2 className="text-base font-bold text-gray-900 mb-3">{t('personalInfo')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('fullName')} *</label>
                  <input
                    type="text"
                    value={personalDetails.fullName}
                    onChange={e => setPersonalDetails({ ...personalDetails, fullName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('email')} *</label>
                  <input
                    type="email"
                    value={personalDetails.email}
                    onChange={e => setPersonalDetails({ ...personalDetails, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('phone')}</label>
                  <input
                    type="text"
                    value={personalDetails.phone}
                    onChange={e => setPersonalDetails({ ...personalDetails, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('location')}</label>
                  <input
                    type="text"
                    value={personalDetails.location}
                    onChange={e => setPersonalDetails({ ...personalDetails, location: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-gray-700 mb-1">{t('careerObjective')}</label>
                <textarea
                  rows={2}
                  value={personalDetails.careerObjective}
                  onChange={e => setPersonalDetails({ ...personalDetails, careerObjective: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-sm">
                <input
                  type="text"
                  placeholder="LinkedIn URL"
                  value={personalDetails.socialLinks.linkedin}
                  onChange={e => setPersonalDetails({ ...personalDetails, socialLinks: { ...personalDetails.socialLinks, linkedin: e.target.value } })}
                  className="px-3 py-1.5 border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="GitHub URL"
                  value={personalDetails.socialLinks.github}
                  onChange={e => setPersonalDetails({ ...personalDetails, socialLinks: { ...personalDetails.socialLinks, github: e.target.value } })}
                  className="px-3 py-1.5 border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Portfolio URL"
                  value={personalDetails.socialLinks.portfolio}
                  onChange={e => setPersonalDetails({ ...personalDetails, socialLinks: { ...personalDetails.socialLinks, portfolio: e.target.value } })}
                  className="px-3 py-1.5 border border-gray-300 rounded"
                />
              </div>
            </div>

            {/* Education */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-base font-bold text-gray-900">{t('education')}</h2>
                <button
                  onClick={() => setEducation([...education, { degree: '', institution: '', year: '', grade: '' }])}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  {t('addEducation')}
                </button>
              </div>
              {education.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-4 gap-2 mb-2 text-sm">
                  <input
                    type="text"
                    placeholder="Degree"
                    value={item.degree}
                    onChange={e => {
                      const c = [...education]; c[idx].degree = e.target.value; setEducation(c);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Institution"
                    value={item.institution}
                    onChange={e => {
                      const c = [...education]; c[idx].institution = e.target.value; setEducation(c);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Year"
                    value={item.year}
                    onChange={e => {
                      const c = [...education]; c[idx].year = e.target.value; setEducation(c);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    placeholder="Grade / CGPA"
                    value={item.grade}
                    onChange={e => {
                      const c = [...education]; c[idx].grade = e.target.value; setEducation(c);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded"
                  />
                </div>
              ))}
            </div>

            {/* Skills */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h2 className="text-base font-bold text-gray-900 mb-2">{t('skills')}</h2>
              <input
                type="text"
                value={skills}
                onChange={e => setSkills(e.target.value)}
                placeholder="React, Node.js, Python, SQL..."
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Internships & Work Experience */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-base font-bold text-gray-900">{t('experience')}</h2>
                <button
                  onClick={() => setInternships([...internships, { title: '', company: '', duration: '', description: '' }])}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  {t('addExperience')}
                </button>
              </div>
              {internships.map((item, idx) => (
                <div key={idx} className="space-y-2 mb-3 border-b border-gray-100 pb-3 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Role Title"
                      value={item.title}
                      onChange={e => {
                        const c = [...internships]; c[idx].title = e.target.value; setInternships(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="Company"
                      value={item.company}
                      onChange={e => {
                        const c = [...internships]; c[idx].company = e.target.value; setInternships(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="Duration"
                      value={item.duration}
                      onChange={e => {
                        const c = [...internships]; c[idx].duration = e.target.value; setInternships(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Key responsibilities and achievements..."
                    value={item.description}
                    onChange={e => {
                      const c = [...internships]; c[idx].description = e.target.value; setInternships(c);
                    }}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm"
                  />
                </div>
              ))}
            </div>

            {/* Projects */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-base font-bold text-gray-900">{t('projects')}</h2>
                <button
                  onClick={() => setProjects([...projects, { title: '', techStack: '', link: '', description: '' }])}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  {t('addProject')}
                </button>
              </div>
              {projects.map((proj, idx) => (
                <div key={idx} className="space-y-2 mb-3 border-b border-gray-100 pb-3 text-sm">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Project Name"
                      value={proj.title}
                      onChange={e => {
                        const c = [...projects]; c[idx].title = e.target.value; setProjects(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="Tech Stack"
                      value={proj.techStack}
                      onChange={e => {
                        const c = [...projects]; c[idx].techStack = e.target.value; setProjects(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="Project Link"
                      value={proj.link}
                      onChange={e => {
                        const c = [...projects]; c[idx].link = e.target.value; setProjects(c);
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Short project overview..."
                    value={proj.description}
                    onChange={e => {
                      const c = [...projects]; c[idx].description = e.target.value; setProjects(c);
                    }}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm"
                  />
                </div>
              ))}
            </div>

            {/* Button */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setActiveTab('preview')}
                className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded hover:bg-blue-700 transition"
              >
                Next: {t('tabPreview')} →
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: PREVIEW */}
        {activeTab === 'preview' && (
          <div className="space-y-6">
            {/* Quick customization bar */}
            <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-gray-700">Template:</span>
                <select
                  value={template}
                  onChange={e => setTemplate(e.target.value)}
                  className="border border-gray-300 rounded px-2.5 py-1 text-sm bg-white"
                >
                  <option value="modern">Modern Pro</option>
                  <option value="classic">Classic Serif</option>
                  <option value="minimalist">Minimal Tech</option>
                  <option value="executive">Executive</option>
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <span className="font-semibold text-gray-700">Theme Color:</span>
                {['#2563EB', '#059669', '#1F2937', '#7C3AED', '#DC2626'].map(color => (
                  <button
                    key={color}
                    onClick={() => setThemeColor(color)}
                    className={`w-6 h-6 rounded-full border ${themeColor === color ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>

              <button
                onClick={() => setActiveTab('pay')}
                className="bg-blue-600 text-white font-semibold px-5 py-2 rounded text-sm hover:bg-blue-700"
              >
                Next: {t('tabPayment')} →
              </button>
            </div>

            {/* Clean Resume Preview */}
            <div
              className="bg-white border border-gray-300 rounded-lg p-4 sm:p-8 shadow-sm text-gray-900 min-h-[420px] sm:min-h-[600px]"
              style={{ borderTop: `4px solid ${themeColor}` }}
            >
              <div className="border-b border-gray-200 pb-4 mb-4 text-center">
                <h1 className="text-xl sm:text-2xl font-bold uppercase tracking-wide break-words" style={{ color: themeColor }}>
                  {personalDetails.fullName || 'Candidate Name'}
                </h1>
                <div className="text-xs text-gray-600 mt-1 flex flex-wrap justify-center gap-2">
                  {personalDetails.email && <span>{personalDetails.email}</span>}
                  {personalDetails.phone && <span>• {personalDetails.phone}</span>}
                  {personalDetails.location && <span>• {personalDetails.location}</span>}
                  {personalDetails.socialLinks.linkedin && <span>• {personalDetails.socialLinks.linkedin}</span>}
                  {personalDetails.socialLinks.github && <span>• {personalDetails.socialLinks.github}</span>}
                </div>
              </div>

              {personalDetails.careerObjective && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase mb-1" style={{ color: themeColor }}>{t('careerObjective')}</h3>
                  <p className="text-xs text-gray-700 leading-relaxed">{personalDetails.careerObjective}</p>
                </div>
              )}

              {skills && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase mb-1" style={{ color: themeColor }}>{t('skills')}</h3>
                  <p className="text-xs text-gray-800">{skills}</p>
                </div>
              )}

              {education.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase mb-1" style={{ color: themeColor }}>{t('education')}</h3>
                  <div className="space-y-1 text-xs">
                    {education.map((e, i) => (
                      <div key={i} className="flex flex-col sm:flex-row sm:justify-between gap-0.5">
                        <span><strong>{e.degree}</strong> — {e.institution} {e.grade && `(${e.grade})`}</span>
                        <span className="text-gray-500">{e.year}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {internships.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase mb-1" style={{ color: themeColor }}>{t('experience')}</h3>
                  <div className="space-y-2 text-xs">
                    {internships.map((e, i) => (
                      <div key={i}>
                        <div className="flex flex-col sm:flex-row sm:justify-between gap-0.5 font-semibold">
                          <span>{e.title} — {e.company}</span>
                          <span className="text-gray-500 font-normal">{e.duration}</span>
                        </div>
                        {e.description && <p className="text-gray-600 mt-0.5">{e.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {projects.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-xs font-bold uppercase mb-1" style={{ color: themeColor }}>{t('projects')}</h3>
                  <div className="space-y-2 text-xs">
                    {projects.map((p, i) => (
                      <div key={i}>
                        <div className="font-semibold text-gray-900">{p.title} {p.techStack && <span className="text-gray-500 font-normal">({p.techStack})</span>}</div>
                        {p.description && <p className="text-gray-600 mt-0.5">{p.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: VERIFY & PAY */}
        {activeTab === 'pay' && (
          <div className="max-w-xl mx-auto space-y-6">
            {/* Step 1: OTP */}
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-bold text-gray-900">{t('step1Otp')}</h2>
                {otpVerified && <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded border border-green-200">✓ {t('otpVerifiedSuccess')}</span>}
              </div>
              {authToken && activeAccountEmail ? (
                <p className="text-xs text-gray-600 mb-3">
                  A 6-digit OTP will be sent to your registered account email (<strong>{activeAccountEmail}</strong>) for identity verification.
                </p>
              ) : (
                <div className="mb-3 p-2.5 rounded border border-amber-200 bg-amber-50 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
                  <span>Please sign in to your InternArea account to send the OTP to your registered email.</span>
                  <Link href="/login" className="px-2.5 py-1 bg-blue-600 text-white font-semibold rounded hover:bg-blue-700">
                    Sign In
                  </Link>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  disabled={isSendingOtp || otpVerified || !authToken || !activeAccountEmail}
                  onClick={handleRequestOtp}
                  className={`text-xs font-semibold px-4 py-2 rounded transition ${
                    otpVerified || !authToken || !activeAccountEmail
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : isSendingOtp
                        ? 'bg-blue-400 text-white cursor-wait'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isSendingOtp ? 'Sending...' : otpSent ? 'Resend OTP' : t('sendOtp')}
                </button>
              </div>

              {otpError && (
                <div className="mt-3 p-2.5 rounded border border-red-200 bg-red-50 text-xs text-red-700">
                  {otpError}
                </div>
              )}
              {otpSuccess && (
                <div className="mt-3 p-2.5 rounded border border-green-200 bg-green-50 text-xs text-green-800">
                  {otpSuccess}
                </div>
              )}

              {otpSent && !otpVerified && (
                <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otp}
                    onChange={e => setOtp(e.target.value)}
                    className="w-36 px-3 py-1.5 border border-gray-300 rounded text-center font-mono font-bold text-sm"
                  />
                  <button
                    onClick={handleVerifyOtp}
                    disabled={isVerifyingOtp}
                    className="bg-green-600 text-white text-xs font-bold px-4 py-2 rounded hover:bg-green-700"
                  >
                    {isVerifyingOtp ? 'Verifying...' : 'Verify OTP'}
                  </button>
                </div>
              )}
            </div>

            {/* Step 2: Pay ₹50 */}
            <div className={`bg-white border rounded-lg p-5 ${otpVerified ? 'border-blue-400 shadow-sm' : 'border-gray-200 opacity-60'}`}>
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-base font-bold text-gray-900">{t('step2Payment')}</h2>
                <span className="text-lg font-bold text-blue-600">₹50</span>
              </div>
              <p className="text-xs text-gray-600 mb-4">
                Generates high-resolution ATS-friendly PDF and links it as your default application resume.
              </p>

              <button
                disabled={!otpVerified || isPaying}
                onClick={handlePayAndGenerate}
                className={`w-full py-2.5 rounded font-bold text-sm transition ${otpVerified ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer' : 'bg-gray-200 text-gray-500 cursor-not-allowed'}`}
              >
                {isPaying ? 'Processing...' : t('payButton')}
              </button>

              {!otpVerified && (
                <p className="text-xs text-amber-700 mt-2 text-center">
                  Verify OTP in Step 1 first to unlock payment.
                </p>
              )}
            </div>

            {/* Success Download */}
            {generatedResume && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-5 text-sm">
                <div className="text-green-800 font-bold mb-1">✓ {generatedResume.message}</div>
                <p className="text-xs text-gray-600 mb-3">Invoice: {generatedResume.invoice?.paymentId} | Amount: ₹50</p>
                <a
                  href={
                    generatedResume.resumeId
                      ? `${API}/resume/download/${generatedResume.resumeId}`
                      : `${API.replace(/\/api$/, '')}${generatedResume.downloadUrl}`
                  }
                  download
                  className="inline-flex items-center bg-green-600 text-white text-xs font-bold px-4 py-2 rounded hover:bg-green-700"
                >
                  <Download size={14} className="mr-1.5" /> {t('downloadPdf')}
                </a>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SAVED RESUMES */}
        {activeTab === 'history' && (
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h2 className="text-base font-bold text-gray-900 mb-4">{t('tabHistory')}</h2>
            {historyList.length === 0 ? (
              <p className="text-xs text-gray-500 py-6 text-center">No resumes saved yet.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {historyList.map(res => (
                  <div key={res._id} className="py-3 flex flex-wrap justify-between items-center gap-2 text-sm">
                    <div>
                      <div className="font-semibold text-gray-900">
                        Resume v{res.version || 1} {res.isDefault && <span className="ml-2 text-[11px] bg-green-100 text-green-800 font-bold px-2 py-0.5 rounded">Default</span>}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {new Date(res.createdAt).toLocaleDateString()} • Template: {res.template || 'Modern'}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      {!res.isDefault && (
                        <button
                          onClick={() => handleSetDefault(res._id)}
                          className="text-xs text-blue-600 font-semibold hover:underline"
                        >
                          {t('setAsDefault')}
                        </button>
                      )}
                      <a
                        href={`${API}/resume/download/${res._id}`}
                        download
                        className="text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded text-gray-800 font-semibold"
                      >
                        PDF
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
