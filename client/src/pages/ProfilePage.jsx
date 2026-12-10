import { GraduationCap, LogOut, Mail, Shield, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../layouts/AppLayout';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-900">Campus Profile</h1>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-xl font-bold text-white">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">
                {user?.studentId} • {user?.role === 'admin' ? 'Campus Administrator' : 'Student'}
              </p>
            </div>
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-center gap-3 text-slate-700">
              <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <dt className="w-32 font-medium text-slate-500">College Email</dt>
              <dd>{user?.email}</dd>
            </div>
            <div className="flex items-center gap-3 text-slate-700">
              <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <dt className="w-32 font-medium text-slate-500">Department</dt>
              <dd>{user?.department}</dd>
            </div>
            <div className="flex items-center gap-3 text-slate-700">
              <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <dt className="w-32 font-medium text-slate-500">Year of Study</dt>
              <dd>{user?.year}</dd>
            </div>
            <div className="flex items-center gap-3 text-slate-700">
              <Shield className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <dt className="w-32 font-medium text-slate-500">Access Role</dt>
              <dd className="capitalize">{user?.role}</dd>
            </div>
          </dl>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out of FindIt AI
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
