import { AlertCircle, CheckCircle2, Lock, Sparkles, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';
import { api, getApiError } from '../services/api';

const DEFAULT_CATEGORIES = [
  'ID Card',
  'Smartphone',
  'Laptop',
  'Wallet',
  'Watch',
  'Book',
  'Earbuds & Headphones',
  'Bag & Backpack',
  'Keys',
  'Other Accessories',
];

const DEFAULT_LOCATIONS = [
  'Central Library',
  'Engineering Block A',
  'Engineering Block B',
  'Science & Innovation Hub',
  'Student Union Center',
  'Main Cafeteria & Food Court',
  'Campus Sports Complex',
  'North Residence Halls',
  'South Residence Halls',
  'Main Gate & Transit Plaza',
];

export function ReportLostPage() {
  const { systemInfo, refreshUnreadCount } = useAuth();
  const categories = systemInfo.categories?.length ? systemInfo.categories : DEFAULT_CATEGORIES;
  const locations = systemInfo.campusLocations?.length ? systemInfo.campusLocations : DEFAULT_LOCATIONS;

  const [form, setForm] = useState({
    itemName: '',
    category: categories[7] || 'Bag & Backpack',
    description: '',
    colour: '',
    brand: '',
    lastSeenLocation: locations[0],
    lostAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString().slice(0, 16),
    privateVerificationFacts: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    if (
      !form.itemName.trim() ||
      !form.description.trim() ||
      !form.colour.trim() ||
      !form.lastSeenLocation.trim() ||
      !form.lostAt
    ) {
      setError('Please fill in all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v));
      if (imageFile) payload.append('image', imageFile);

      const { data } = await api.post('/lost', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
      await refreshUnreadCount();
    } catch (err) {
      setError(getApiError(err, 'Failed to submit lost item report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Report a Lost Belonging</h1>
          <p className="mt-1 text-sm text-slate-600">
            Submitting this report automatically triggers our Vision, Description, Context, and Matching agents.
          </p>
        </div>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {result ? (
          <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div className="space-y-2">
                <h2 className="font-semibold">Lost Item Report Saved &amp; Analyzed</h2>
                <p className="text-sm">
                  Workflow <code className="rounded bg-white px-1.5 py-0.5 text-xs">{result.workflowId}</code> completed.{' '}
                  <strong>{result.matchesFound}</strong> potential match(es) identified.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/matches"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    View Matches in AI Match Center
                  </Link>
                  <Link
                    to="/my-reports"
                    className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Manage My Reports
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lost-name" className="block text-sm font-medium text-slate-700">
                Item Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="lost-name"
                name="itemName"
                required
                value={form.itemName}
                onChange={handleChange}
                placeholder="e.g., Black Lenovo Backpack"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="lost-cat" className="block text-sm font-medium text-slate-700">
                Item Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="lost-cat"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lost-colour" className="block text-sm font-medium text-slate-700">
                Primary Colour <span className="text-rose-600">*</span>
              </label>
              <input
                id="lost-colour"
                name="colour"
                required
                value={form.colour}
                onChange={handleChange}
                placeholder="e.g., Black, Navy Blue, Silver"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="lost-brand" className="block text-sm font-medium text-slate-700">
                Brand (Optional)
              </label>
              <input
                id="lost-brand"
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="e.g., Apple, Lenovo, Fossil"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="lost-loc" className="block text-sm font-medium text-slate-700">
                Last Seen Campus Location <span className="text-rose-600">*</span>
              </label>
              <select
                id="lost-loc"
                name="lastSeenLocation"
                value={form.lastSeenLocation}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lost-time" className="block text-sm font-medium text-slate-700">
                Approximate Date &amp; Time Lost <span className="text-rose-600">*</span>
              </label>
              <input
                id="lost-time"
                name="lostAt"
                type="datetime-local"
                required
                value={form.lostAt}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lost-desc" className="block text-sm font-medium text-slate-700">
              Public Item Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="lost-desc"
              name="description"
              rows={3}
              required
              value={form.description}
              onChange={handleChange}
              placeholder="Describe visible accessories, size, stickers, or condition (e.g., Black backpack with a small red keychain)."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
            <label htmlFor="lost-private" className="flex items-center gap-2 text-sm font-semibold text-violet-950">
              <Lock className="h-4 w-4 text-violet-700" aria-hidden="true" />
              Private Ownership Verification Facts (Hidden from Public)
            </label>
            <p className="mt-1 text-xs text-violet-800">
              Mention unique inner contents, non-sensitive engravings, or hidden marks. Our Verification Agent uses this privately—never share passwords or PINs.
            </p>
            <textarea
              id="lost-private"
              name="privateVerificationFacts"
              rows={2}
              value={form.privateVerificationFacts}
              onChange={handleChange}
              placeholder="e.g., Blue Algorithms notebook with initials AS inside main pocket and silver USB hub"
              className="mt-2 w-full rounded-xl border border-violet-200 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="lost-image" className="block text-sm font-medium text-slate-700">
              Item Image (Optional, JPEG/PNG/WebP up to 5 MB)
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-4">
              <label
                htmlFor="lost-image"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Choose Image
                <input
                  id="lost-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview of uploaded lost item"
                  className="h-20 w-20 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <span className="text-xs text-slate-500">No image selected</span>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Running Multi-Agent Analysis...' : 'Submit Lost Report & Run AI Match'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
