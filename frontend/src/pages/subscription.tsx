import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Head from 'next/head';
import { useSelector } from 'react-redux';
import { selectuser } from '@/Feature/Userslice';
import { useLanguage } from '@/context/LanguageContext';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const PLANS = [
  { id: 'free', price: 0, quotaText: '1 internship application / month', tier: 0 },
  { id: 'bronze', price: 100, quotaText: 'Up to 3 internship applications / month', tier: 1 },
  { id: 'silver', price: 300, quotaText: 'Up to 5 internship applications / month', tier: 2 },
  { id: 'gold', price: 1000, quotaText: 'Unlimited internship applications / month', tier: 3 }
];

export default function Subscription() {
  const { t } = useLanguage();
  const user = useSelector(selectuser);
  const userEmail = user?.email || 'student@internarea.com';

  const [statusData, setStatusData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [latestInvoice, setLatestInvoice] = useState<any>(null);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/subscription/status?email=${encodeURIComponent(userEmail)}`);
      setStatusData(res.data);
    } catch (err) {
      console.error('Failed to fetch subscription status', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, [userEmail]);

  const handlePlanAction = async (planId: string, isRenewal = false) => {
    setErrorMsg('');
    setSuccessMsg('');
    setProcessingPlan(planId);

    try {
      const { data } = await axios.post(`${API}/subscription/create-order`, {
        plan: planId,
        email: userEmail,
        isRenewal
      });

      if (data.freeSwitch) {
        setSuccessMsg(data.message);
        fetchStatus();
        setProcessingPlan(null);
        return;
      }

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
        amount: data.amount,
        currency: data.currency || 'INR',
        name: 'InternArea Subscription',
        description: `${data.planName} (₹${data.amountRupees}/month)`,
        order_id: data.orderId,
        handler: async function (resp: any) {
          try {
            const confirmRes = await axios.post(`${API}/subscription/confirm-payment`, {
              payment_id: resp.razorpay_payment_id,
              order_id: resp.razorpay_order_id || data.orderId,
              signature: resp.razorpay_signature,
              plan: planId,
              email: userEmail
            });
            setSuccessMsg(confirmRes.data.message);
            setLatestInvoice(confirmRes.data.invoice);
            fetchStatus();
          } catch (confirmErr: any) {
            setErrorMsg(confirmErr.response?.data?.error || 'Payment verification failed.');
          } finally {
            setProcessingPlan(null);
          }
        },
        modal: {
          ondismiss: async function () {
            await axios.post(`${API}/subscription/payment-failed`, {
              order_id: data.orderId,
              status: 'cancelled',
              reason: 'User cancelled checkout'
            }).catch(() => {});
            setErrorMsg('Payment cancelled.');
            setProcessingPlan(null);
            fetchStatus();
          }
        },
        prefill: { name: user?.name || 'Student', email: userEmail }
      };

      // @ts-ignore
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        // @ts-ignore
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', async function (response: any) {
          await axios.post(`${API}/subscription/payment-failed`, {
            order_id: data.orderId,
            status: 'failed',
            reason: response.error?.description || 'Payment failed'
          }).catch(() => {});
          setErrorMsg(`Payment failed: ${response.error?.description || 'Declined'}`);
          setProcessingPlan(null);
          fetchStatus();
        });
        rzp.open();
      } else {
        const confirmRes = await axios.post(`${API}/subscription/confirm-payment`, {
          payment_id: `pay_test_${Date.now()}`,
          order_id: data.orderId,
          signature: 'test_sig',
          plan: planId,
          email: userEmail,
          isTestMode: true
        });
        setSuccessMsg(confirmRes.data.message);
        setLatestInvoice(confirmRes.data.invoice);
        fetchStatus();
        setProcessingPlan(null);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to initiate payment.');
      setProcessingPlan(null);
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Cancel subscription and revert to Free Plan?')) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await axios.post(`${API}/subscription/cancel`, { email: userEmail });
      setSuccessMsg(res.data.message);
      fetchStatus();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Failed to cancel subscription.');
    }
  };

  const currentPlanId = statusData?.currentPlan || 'free';
  const currentTier = PLANS.find(p => p.id === currentPlanId)?.tier ?? 0;

  const planTitles: Record<string, string> = {
    free: t('freePlan'),
    bronze: t('bronzePlan'),
    silver: t('silverPlan'),
    gold: t('goldPlan')
  };

  return (
    <>
      <Head>
        <title>{t('subTitle')} | InternArea</title>
      </Head>

      <div className="max-w-5xl mx-auto px-4 py-8 text-gray-900 font-sans">
        {/* Simple Header */}
        <div className="border-b border-gray-200 pb-4 mb-6 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t('subTitle')}</h1>
            <p className="text-sm text-gray-600 mt-0.5">{t('subSubtitle')}</p>
          </div>
          <div className="text-xs text-gray-700 bg-gray-100 border border-gray-200 px-3 py-1.5 rounded">
            Payment Window: 5:00 AM – 11:45 AM IST {statusData?.currentIstTime ? `(Now: ${statusData.currentIstTime})` : ''}
          </div>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-5 p-3 bg-green-50 border border-green-200 rounded text-sm text-green-800">
            {successMsg}
          </div>
        )}

        {latestInvoice && (
          <div className="mb-5 p-4 bg-blue-50 border border-blue-200 rounded text-xs text-gray-800 space-y-1">
            <div className="font-bold text-sm text-gray-900">Invoice ({latestInvoice.invoiceId})</div>
            <div>Plan: {latestInvoice.planName} | Amount: ₹{latestInvoice.amount} | Transaction ID: {latestInvoice.transactionId}</div>
            <div>Validity: {latestInvoice.validity} | Status: {latestInvoice.status}</div>
          </div>
        )}

        {/* Current Plan Summary */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-col sm:flex-row justify-between sm:items-center gap-3 text-sm">
          <div>
            <div className="font-bold text-base text-gray-900">
              Current Plan: {loading ? 'Loading...' : statusData?.planName || 'Free Plan'}
            </div>
            <div className="text-xs text-gray-600 mt-0.5">
              Remaining Quota: {statusData?.remainingQuota ?? 1} (Used: {statusData?.applicationsUsed ?? 0} / {currentPlanId === 'gold' ? 'Unlimited' : (statusData?.applicationQuota ?? 1)}) • Renewal Date:{' '}
              {statusData?.renewalDate ? new Date(statusData.renewalDate).toLocaleDateString('en-IN') : 'N/A'}
            </div>
          </div>

          {currentPlanId !== 'free' && (
            <div className="flex space-x-2 text-xs">
              <button
                onClick={() => handlePlanAction(currentPlanId, true)}
                disabled={!!processingPlan}
                className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 font-semibold"
              >
                Renew Plan
              </button>
              <button
                onClick={handleCancelSubscription}
                className="px-3 py-1.5 border border-red-300 text-red-700 rounded hover:bg-red-50 font-semibold"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Simple Plan Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {PLANS.map(p => {
            const isCurrent = currentPlanId === p.id;
            const isDowngrade = p.tier < currentTier;
            return (
              <div key={p.id} className={`border rounded-lg p-4 bg-white flex flex-col justify-between ${isCurrent ? 'border-blue-600' : 'border-gray-200'}`}>
                <div>
                  <h2 className="font-bold text-base text-gray-900">{planTitles[p.id]}</h2>
                  <div className="text-xl font-bold text-gray-900 mt-1">₹{p.price}<span className="text-xs font-normal text-gray-500">/month</span></div>
                  <p className="text-xs text-gray-600 mt-2 mb-4">{p.quotaText}</p>
                </div>

                <button
                  disabled={isCurrent || !!processingPlan}
                  onClick={() => handlePlanAction(p.id, false)}
                  className={`w-full py-2 px-3 rounded text-xs font-semibold ${
                    isCurrent
                      ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                      : isDowngrade
                        ? 'bg-gray-800 text-white hover:bg-gray-900'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {processingPlan === p.id
                    ? 'Processing...'
                    : isCurrent
                      ? t('currentPlan')
                      : isDowngrade
                        ? `Downgrade to ${p.id}`
                        : `${t('upgradeTo')} ${p.id}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Simple Plan Comparison Table */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 sm:p-5 mb-8 overflow-x-auto">
          <h2 className="text-base font-bold text-gray-900 mb-3">Compare Plans</h2>
          <table className="w-full min-w-[460px] text-left text-xs">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-gray-700">
                <th className="py-2 px-3">Plan</th>
                <th className="py-2 px-3">Price</th>
                <th className="py-2 px-3">Monthly Application Limit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              <tr><td className="py-2 px-3 font-medium">Free</td><td className="py-2 px-3">₹0/month</td><td className="py-2 px-3">1 internship application</td></tr>
              <tr><td className="py-2 px-3 font-medium">Bronze</td><td className="py-2 px-3">₹100/month</td><td className="py-2 px-3">Up to 3 internship applications</td></tr>
              <tr><td className="py-2 px-3 font-medium">Silver</td><td className="py-2 px-3">₹300/month</td><td className="py-2 px-3">Up to 5 internship applications</td></tr>
              <tr><td className="py-2 px-3 font-medium">Gold</td><td className="py-2 px-3">₹1000/month</td><td className="py-2 px-3">Unlimited internship applications</td></tr>
            </tbody>
          </table>
        </div>

        {/* Invoice History */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 sm:p-5 overflow-x-auto">
          <h2 className="text-base font-bold text-gray-900 mb-3">Payment & Invoice History</h2>
          {!statusData?.invoices || statusData.invoices.length === 0 ? (
            <p className="text-xs text-gray-500">No subscription transactions yet.</p>
          ) : (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-gray-600">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Plan</th>
                  <th className="py-2 px-3">Amount</th>
                  <th className="py-2 px-3">Transaction ID</th>
                  <th className="py-2 px-3">Validity</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {statusData.invoices.map((inv: any) => (
                  <tr key={inv._id}>
                    <td className="py-2 px-3">{new Date(inv.createdAt).toLocaleDateString('en-IN')}</td>
                    <td className="py-2 px-3">{inv.planName || inv.plan}</td>
                    <td className="py-2 px-3">₹{inv.amount}</td>
                    <td className="py-2 px-3 font-mono">{inv.paymentId || inv.orderId}</td>
                    <td className="py-2 px-3">{inv.validity || '30 Days'}</td>
                    <td className="py-2 px-3 uppercase">{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
