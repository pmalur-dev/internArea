import { useEffect, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { selectuser } from '@/Feature/Userslice';
import { useLanguage } from '@/context/LanguageContext';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const FALLBACK_INTERNSHIPS = [
  {
    _id: 'demo-1',
    title: 'Frontend Developer Intern',
    company: 'Tech Innovators',
    location: 'Remote',
    stipend: '₹10,000/month',
    category: 'Web Development',
    aboutInternship: 'Work on Next.js, React, and Tailwind CSS applications.'
  },
  {
    _id: 'demo-2',
    title: 'Backend Developer Intern',
    company: 'Cloud Systems',
    location: 'Bengaluru',
    stipend: '₹15,000/month',
    category: 'Backend Development',
    aboutInternship: 'Build scalable Express.js and MongoDB REST APIs.'
  }
];

export default function Internships() {
  const { t } = useLanguage();
  const user = useSelector(selectuser);
  const userEmail = user?.email || 'student@internarea.com';
  const [list, setList] = useState<any[]>([]);
  const [quotaInfo, setQuotaInfo] = useState<any>(null);
  const [applyMsg, setApplyMsg] = useState('');
  const [applyErr, setApplyErr] = useState('');

  const loadData = async () => {
    try {
      const [internRes, subRes] = await Promise.all([
        axios.get(`${API}/internship`).catch(() => ({ data: [] })),
        axios.get(`${API}/subscription/status?email=${encodeURIComponent(userEmail)}`).catch(() => ({ data: null }))
      ]);
      const data = Array.isArray(internRes.data) && internRes.data.length > 0 ? internRes.data : FALLBACK_INTERNSHIPS;
      setList(data);
      setQuotaInfo(subRes.data);
    } catch {
      setList(FALLBACK_INTERNSHIPS);
    }
  };

  useEffect(() => {
    loadData();
  }, [userEmail]);

  const handleQuickApply = async (item: any) => {
    setApplyMsg('');
    setApplyErr('');
    try {
      await axios.post(`${API}/application`, {
        company: item.company || 'Partner Company',
        category: item.category || 'Internship',
        coverLetter: 'Excited to apply for this internship role.',
        email: userEmail,
        user: { email: userEmail, name: user?.name || 'Student' },
        Application: item._id
      });
      setApplyMsg(`Successfully applied to ${item.title}!`);
      loadData();
    } catch (err: any) {
      setApplyErr(err.response?.data?.error || 'Failed to submit application.');
    }
  };

  return (
    <div className="container mx-auto max-w-5xl p-4 py-8 text-gray-900">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-200 pb-4 mb-6 gap-2">
        <h1 className="text-3xl font-bold text-gray-900">{t('internships')}</h1>
        {quotaInfo && (
          <div className="text-xs bg-blue-50 text-blue-800 border border-blue-200 px-3 py-1.5 rounded-lg font-semibold">
            Plan: {quotaInfo.planName} • Remaining Applications: {quotaInfo.remainingQuota}{' '}
            <Link href="/subscription" className="underline ml-1 text-blue-600">Upgrade</Link>
          </div>
        )}
      </div>

      {applyMsg && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800 font-medium">
          {applyMsg}
        </div>
      )}
      {applyErr && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium flex flex-wrap justify-between items-center gap-2">
          <span>{applyErr}</span>
          <Link href="/subscription" className="px-3 py-1 bg-blue-600 text-white text-xs font-bold rounded hover:bg-blue-700">
            Upgrade Plan
          </Link>
        </div>
      )}

      {list.length === 0 && <p className="text-gray-700 text-lg">No internships available.</p>}
      <ul className="space-y-4">
        {list.map(item => (
          <li key={item._id} className="border border-gray-200 p-5 rounded-xl shadow-sm bg-white flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <div>
              <h2 className="font-bold text-xl text-gray-900">{item.title}</h2>
              <p className="text-sm font-medium text-blue-700">{item.company}</p>
              <p className="text-gray-700 text-sm mt-1">{item.aboutInternship || item.description}</p>
              <p className="text-xs text-gray-500 mt-2">
                Location: {item.location} {item.stipend ? `• Stipend: ${item.stipend}` : ''}
              </p>
            </div>
            <div className="flex-shrink-0 flex space-x-2">
              <button
                onClick={() => handleQuickApply(item)}
                className="bg-blue-600 text-white text-xs font-bold px-4 py-2.5 rounded-lg hover:bg-blue-700 transition"
              >
                Apply Now
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
