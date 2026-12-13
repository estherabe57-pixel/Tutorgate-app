import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';

export default function PaymentReturn() {
  const [params] = useSearchParams();
  const [state, setState] = useState('verifying');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const reference = params.get('reference') || params.get('trxref');
    if (!reference) {
      setState('failed');
      setMessage('No payment reference was returned.');
      return;
    }
    (async () => {
      try {
        const res = await base44.functions.invoke('verifyPaystackPayment', { reference });
        if (res.data?.error) throw new Error(res.data.error);
        setState('success');
      } catch (err) {
        setState('failed');
        setMessage(err.message || 'Payment verification failed.');
      }
    })();
  }, [params]);

  return (
    <div className="mx-auto w-full max-w-md px-4 py-16 sm:px-6 text-center">
      {state === 'verifying' && (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Confirming your payment with Paystack…</p>
        </div>
      )}
      {state === 'success' && (
        <div className="paper-card p-8">
          <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
          <h1 className="mt-4 font-heading font-semibold text-page-title">Subscription activated</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your subscription is now live. Head back to your workspace to continue.</p>
          <Button asChild className="mt-6 rounded-full"><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>
      )}
      {state === 'failed' && (
        <div className="paper-card p-8">
          <XCircle className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 font-heading font-semibold text-page-title">Payment not confirmed</h1>
          <p className="mt-2 text-sm text-muted-foreground">{message || 'We could not confirm this payment.'}</p>
          <Button asChild variant="outline" className="mt-6 rounded-full"><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>
      )}
    </div>
  );
}