import { useState } from 'react';
import axios from 'axios';
import { useLanguage } from '@/context/LanguageContext';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function Subscription() {
  const { t } = useLanguage();
  const [selectedPlan, setSelectedPlan] = useState('free');
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  const createOrder = async (plan: string) => {
    if (plan === 'free') {
      alert(t('freePlan') + ' active');
      return;
    }
    const { data } = await axios.post(
      `${API}/subscription/create-order`,
      { plan },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const options = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_U5D3sM11ZKugjr',
      amount: data.amount,
      currency: data.currency,
      name: 'InternArea Subscription',
      order_id: data.orderId,
      handler: async function (resp: any) {
        await axios.post(
          `${API}/subscription/confirm-payment`,
          {
            payment_id: resp.razorpay_payment_id,
            order_id: resp.razorpay_order_id,
            signature: resp.razorpay_signature,
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        alert('Subscription upgraded!');
      },
    } as any;
    // @ts-ignore
    if (typeof window !== 'undefined' && (window as any).Razorpay) {
      // @ts-ignore
      new (window as any).Razorpay(options).open();
    } else {
      alert('Subscription upgraded (Test Mode)!');
    }
  };

  const planTitles: Record<string, string> = {
    free: t('freePlan'),
    bronze: t('bronzePlan'),
    silver: t('silverPlan'),
    gold: t('goldPlan')
  };

  return (
    <div className="container mx-auto p-4 max-w-5xl py-8 text-gray-900">
      <div className="border-b border-gray-200 pb-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('subTitle')}</h1>
        <p className="text-sm text-gray-600 mt-1">{t('subSubtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {['free', 'bronze', 'silver', 'gold'].map(p => (
          <div key={p} className="border border-gray-200 p-5 rounded-lg bg-white shadow-sm hover:border-blue-400 transition">
            <h2 className="font-bold text-lg text-gray-900 mb-1">{planTitles[p]}</h2>
            <p className="text-sm text-gray-600 mb-4">
              {p === 'free' && 'Basic free access – apply up to 1 internship/month.'}
              {p === 'bronze' && 'Bronze plan – ₹50/month. Apply up to 5 internships.'}
              {p === 'silver' && 'Silver plan – ₹100/month. Apply up to 15 internships.'}
              {p === 'gold' && 'Gold all-inclusive – ₹200/month. Unlimited applications + direct HR chat.'}
            </p>
            <button
              className="bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded hover:bg-blue-700 transition"
              onClick={() => createOrder(p)}
            >
              {p === 'free' ? t('currentPlan') : `${t('upgradeTo')} ${p}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
