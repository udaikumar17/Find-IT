import { AlertCircle, CheckCircle2, Shield, Sparkles, Upload } from 'lucide-react';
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

export function ReportFoundPage() {
  const { systemInfo, refreshUnreadCount } = useAuth();
  const categories = systemInfo.categories?.length ? systemInfo.categories : DEFAULT_CATEGORIES;
  const locations = systemInfo.campusLocations?.length ? systemInfo.campusLocations : DEFAULT_LOCATIONS;

  const [form, setForm] = useState({
    category: categories[7] || 'Bag & Backpack',
    description: '',
    colour: '',
    brand: '',
    foundLocation: locations[1] || locations[0],
    foundAt: new Date().toISOString().slice(0, 16),
    privateCharacteristics: '',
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
      !form.description.trim() ||
      !form.colour.trim() ||
      !form.foundLocation.trim() ||
      !form.foundAt
    ) {
      setError('Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v));
      if (imageFile) payload.append('image', imageFile);

      const { data } = await api.post('/found', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
      await refreshUnreadCount();
    } catch (err) {
      setError(getApiError(err, 'Failed to submit found item report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Report a Found Belonging</h1>
          <p className="mt-1 text-sm text-slate-600">
            Confidential item contents stay encrypted/hidden from public listings and are used strictly for AI ownership verification.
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
                <h2 className="font-semibold">Found Report Saved &amp; Privacy Protected</h2>
                <p className="text-sm">
                  Workflow <code className="rounded bg-white px-1.5 py-0.5 text-xs">{result.workflowId}</code> checked open lost reports and identified{' '}
                  <strong>{result.matchesFound}</strong> potential match(es).
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/matches"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Inspect Matches
                  </Link>
                  <Link
                    to="/my-reports"
                    className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    My Reports
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="found-cat" className="block text-sm font-medium text-slate-700">
                Item Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="found-cat"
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
              <label htmlFor="found-colour" className="block text-sm font-medium text-slate-700">
                Primary Colour <span className="text-rose-600">*</span>
              </label>
              <input
                id="found-colour"
                name="colour"
                required
                value={form.colour}
                onChange={handleChange}
                placeholder="e.g., Black, Brown, Silver"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="found-brand" className="block text-sm font-medium text-slate-700">
                Brand (Optional)
              </label>
              <input
                id="found-brand"
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="e.g., Lenovo, Sony, Fossil"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="found-loc" className="block text-sm font-medium text-slate-700">
                Found Campus Location <span className="text-rose-600">*</span>
              </label>
              <select
                id="found-loc"
                name="foundLocation"
                value={form.foundLocation}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="found-time" className="block text-sm font-medium text-slate-700">
                Date &amp; Time Found <span className="text-rose-600">*</span>
              </label>
              <input
                id="found-time"
                name="foundAt"
                type="datetime-local"
                required
                value={form.foundAt}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="found-desc" className="block text-sm font-medium text-slate-700">
              Public Safe Description <span className="text-rose-600">*</span>
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              Describe only outer appearance. Do NOT list wallet contents, full ID numbers, or hidden items here.
            </p>
            <textarea
              id="found-desc"
              name="description"
              rows={3}
              required
              value={form.description}
              onChange={handleChange}
              placeholder="e.g., Dark black college bag with a red accessory attached."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
            <label htmlFor="found-private" className="flex items-center gap-2 text-sm font-semibold text-blue-950">
              <Shield className="h-4 w-4 text-blue-700" aria-hidden="true" />
              Confidential Inner Characteristics (Never Shown Publicly)
            </label>
            <p className="mt-1 text-xs text-blue-800">
              Record specific items inside, hidden stickers, or marks so the Verification Agent can verify the real owner privately.
            </p>
            <textarea
              id="found-private"
              name="privateCharacteristics"
              rows={2}
              value={form.privateCharacteristics}
              onChange={handleChange}
              placeholder="e.g., Contains a blue Algorithms notebook with initials AS and a silver USB-C hub"
              className="mt-2 w-full rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="found-image" className="block text-sm font-medium text-slate-700">
              Item Image (Recommended, JPEG/PNG/WebP up to 5 MB)
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-4">
              <label
                htmlFor="found-image"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Upload Photo
                <input
                  id="found-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="sr-only"
                />
              </label>
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview of found item"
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
            {submitting ? 'Analyzing & Matching...' : 'Submit Found Report & Trigger AI Matching'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
