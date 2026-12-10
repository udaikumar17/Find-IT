import { AlertCircle, ArrowLeft, Calendar, Lock, MapPin, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

export function ItemDetailsPage() {
  const { type, id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    const endpoint = type === 'found' ? `/found/${id}` : `/lost/${id}`;
    api
      .get(endpoint)
      .then((res) => setItem(res.data.item))
      .catch((err) => setError(getApiError(err, 'Item not found.')))
      .finally(() => setLoading(false));
  }, [type, id]);

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to AI Match Center
        </Link>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading item details...
          </div>
        ) : error ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : item ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid md:grid-cols-2">
              <div className="bg-slate-100">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.itemName || item.category}
                    className="h-full max-h-96 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                    No photograph attached
                  </div>
                )}
              </div>

              <div className="space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    {type === 'found' ? 'Found Item Report' : 'Lost Item Report'}
                  </span>
                  <StatusBadge status={item.status} />
                </div>

                <h1 className="text-2xl font-bold text-slate-900">
                  {item.itemName || item.category}
                </h1>
                <p className="text-sm leading-relaxed text-slate-700">{item.description}</p>

                <dl className="space-y-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Tag className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <dt className="font-medium">Category &amp; Colour:</dt>
                    <dd>{item.category} • {item.colour} {item.brand ? `(${item.brand})` : ''}</dd>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <dt className="font-medium">Location:</dt>
                    <dd>{item.lastSeenLocation || item.foundLocation}</dd>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <dt className="font-medium">Reported Time:</dt>
                    <dd>{new Date(item.lostAt || item.foundAt).toLocaleString()}</dd>
                  </div>
                </dl>

                {item.privateVerificationFacts || item.privateCharacteristics ? (
                  <div className="rounded-xl border border-violet-200 bg-violet-50 p-3.5 text-xs text-violet-900">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      Your Private Verification Note (Hidden from Others)
                    </p>
                    <p className="mt-1">
                      {item.privateVerificationFacts || item.privateCharacteristics}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                    <Lock className="mr-1.5 inline h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    Confidential identifying details are protected and omitted from public views.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </AppLayout>
  );
}
