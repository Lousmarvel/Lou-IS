import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, formatRelativeTime } from '../lib/api';
import type { AdminStats, AdminStatus, Category, Pin, PublicUser, ReportItem } from '../types';
import { SafeImage } from './SafeImage';

interface AdminViewProps {
  user: PublicUser | null;
  onUserUpdated: (user: PublicUser) => void;
  onCategoriesChanged: (categories: Category[]) => void;
  onPinDeleted: (pinId: string) => void;
  onOpenPin: (pinId: string) => void;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
}

type AdminTab = 'overview' | 'users' | 'pins' | 'reports' | 'categories';

export function AdminView({
  user,
  onUserUpdated,
  onCategoriesChanged,
  onPinDeleted,
  onOpenPin,
  onRequireAuth,
  onToast,
}: AdminViewProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<Array<PublicUser & { email: string }>>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [loading, setLoading] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [s, u, p, r, c] = await Promise.all([
        api.adminStats(),
        api.adminUsers(),
        api.adminPins(),
        api.adminReports(),
        api.listCategories(),
      ]);
      setStats(s);
      setUsers(u.items);
      setPins(p.items);
      setReports(r.items);
      setCategories(c.items);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load admin dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api
      .adminStatus()
      .then(setStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadDashboard();
    }
  }, [user?.role]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setClaimError(null);
    setClaiming(true);
    try {
      const res = await api.adminClaim(passcode);
      onUserUpdated(res.user);
      setPasscode('');
      onToast('Administrator access enabled.');
      const nextStatus = await api.adminStatus();
      setStatus(nextStatus);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setClaiming(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto py-24 px-4 text-center">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">Admin Dashboard</h1>
        <p className="mt-3 text-sm text-[#575753]">
          Sign in with your account to claim initial administrator setup or unlock platform moderation tools.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg"
        >
          Sign In
        </button>
      </section>
    );
  }

  if (user.role !== 'admin') {
    return (
      <section className="max-w-md mx-auto py-20 px-4">
        <div className="p-7 bg-white border border-[#E6E6E2] rounded-2xl space-y-5">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#141413]">
              {status?.needsClaim ? 'Set Up Admin Access' : 'Unlock Admin Dashboard'}
            </h1>
            <p className="mt-1.5 text-sm text-[#575753] leading-relaxed">
              {status?.needsClaim
                ? 'No administrator passcode is set yet. Choose a passcode (at least 6 characters) to claim the first admin role on your account.'
                : 'Enter the server administrator passcode to manage users, content, reports, and categories.'}
            </p>
          </div>

          <form onSubmit={handleClaim} className="space-y-4">
            {claimError && (
              <div className="px-3.5 py-2.5 text-xs text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-lg">
                {claimError}
              </div>
            )}
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#141413] mb-1.5">
                {status?.needsClaim ? 'Create admin passcode' : 'Admin passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
              />
            </div>
            <button
              type="submit"
              disabled={claiming}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] disabled:opacity-60 rounded-lg"
            >
              {claiming
                ? 'Verifying...'
                : status?.needsClaim
                  ? 'Claim Admin Access'
                  : 'Unlock Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const handleToggleSuspend = async (target: PublicUser & { email: string }) => {
    try {
      const res = await api.adminUpdateUser(target.id, { suspended: !target.suspended });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.user : u)));
      setStats((prev) =>
        prev
          ? {
              ...prev,
              activeUsers: prev.activeUsers + (res.user.suspended ? -1 : 1),
              suspendedUsers: prev.suspendedUsers + (res.user.suspended ? 1 : -1),
            }
          : prev
      );
      onToast(res.user.suspended ? `Suspended @${target.username}` : `Restored @${target.username}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update account.');
    }
  };

  const handleDeletePin = async (pinId: string) => {
    try {
      await api.deletePin(pinId);
      setPins((prev) => prev.filter((p) => p.id !== pinId));
      onPinDeleted(pinId);
      onToast('Photograph removed.');
      void loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove photograph.');
    }
  };

  const handleResolveReport = async (
    reportId: string,
    action: 'resolve' | 'dismiss' | 'remove_pin'
  ) => {
    try {
      await api.adminResolveReport(reportId, action);
      if (action === 'remove_pin') {
        const rep = reports.find((r) => r.id === reportId);
        if (rep) onPinDeleted(rep.pinId);
      }
      onToast(
        action === 'remove_pin'
          ? 'Photograph removed and report resolved.'
          : action === 'resolve'
            ? 'Report marked resolved.'
            : 'Report dismissed.'
      );
      void loadDashboard();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update report.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.adminCreateCategory({ name: newCatName, description: newCatDesc });
      const next = [...categories, res.category];
      setCategories(next);
      onCategoriesChanged(next);
      setNewCatName('');
      setNewCatDesc('');
      onToast(`Category "${res.category.name}" added.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await api.adminDeleteCategory(id);
      const next = categories.filter((c) => c.id !== id);
      setCategories(next);
      onCategoriesChanged(next);
      onToast('Category removed.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove category.');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: `Users (${users.length})` },
    { id: 'pins', label: `Photographs (${pins.length})` },
    { id: 'reports', label: `Reports (${stats?.openReports ?? 0})` },
    { id: 'categories', label: `Categories (${categories.length})` },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="pb-6 border-b border-[#E6E6E2]">
        <h1 className="font-display text-3xl font-semibold text-[#141413]">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-[#575753]">
          Manage creators, review reported photographs, curate discovery categories, and monitor platform activity.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              tab === t.id
                ? 'bg-[#141413] text-white'
                : 'bg-[#F6F6F4] text-[#575753] hover:text-[#141413]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !stats ? (
        <p className="text-sm text-[#575753]">Loading platform data...</p>
      ) : tab === 'overview' && stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {[
            { label: 'Registered Users', value: stats.totalUsers, note: `${stats.suspendedUsers} suspended` },
            { label: 'Visual Uploads', value: stats.totalPins, note: `${stats.publicPins} public` },
            { label: 'Thoughts & Threads', value: stats.totalThoughts ?? 0, note: 'Microblogging posts' },
            { label: 'Questions & Answers', value: (stats.totalQuestions ?? 0) + (stats.totalAnswers ?? 0), note: `${stats.totalQuestions ?? 0} questions` },
            { label: 'Brainstorms & Groups', value: (stats.totalBrainstorms ?? 0) + (stats.totalCommunities ?? 0), note: `${stats.totalCommunities ?? 0} communities` },
            { label: 'Collections', value: stats.totalBoards, note: 'Curated study boards' },
            { label: 'Categories', value: stats.totalCategories, note: 'Active subjects' },
            { label: 'Open Reports', value: stats.openReports, note: 'Awaiting moderation' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="p-6 bg-[#F6F6F4] border border-[#E6E6E2] rounded-2xl"
            >
              <p className="text-xs font-medium text-[#575753]">{metric.label}</p>
              <p className="mt-2 font-display text-3xl font-semibold text-[#141413] tabular-nums">
                {metric.value}
              </p>
              <p className="mt-1 text-xs text-[#7A7A74] tabular-nums">{metric.note}</p>
            </div>
          ))}
        </div>
      ) : tab === 'users' ? (
        <div className="overflow-x-auto border border-[#E6E6E2] rounded-2xl bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F6F6F4] text-xs font-medium text-[#575753] border-b border-[#E6E6E2]">
              <tr>
                <th className="py-3 px-4">Creator</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Uploads</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E6E2]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4 font-medium text-[#141413]">
                    {u.displayName}{' '}
                    <span className="text-xs font-normal text-[#575753]">@{u.username}</span>
                  </td>
                  <td className="py-3 px-4 text-[#575753]">{u.email}</td>
                  <td className="py-3 px-4 text-[#575753] capitalize">{u.role}</td>
                  <td className="py-3 px-4 text-xs font-medium">
                    {u.suspended ? (
                      <span className="text-[#8F1D1D]">Suspended</span>
                    ) : (
                      <span className="text-[#1B4D3E]">Active</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#575753]">{u.pinsCount}</td>
                  <td className="py-3 px-4 text-right">
                    {u.id !== user.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleSuspend(u)}
                        className="text-xs font-medium text-[#141413] underline underline-offset-2 hover:text-[#8F1D1D]"
                      >
                        {u.suspended ? 'Restore' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'pins' ? (
        <div className="overflow-x-auto border border-[#E6E6E2] rounded-2xl bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F6F6F4] text-xs font-medium text-[#575753] border-b border-[#E6E6E2]">
              <tr>
                <th className="py-3 px-4">Photograph</th>
                <th className="py-3 px-4">Uploader</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E6E2]">
              {pins.map((pin) => (
                <tr key={pin.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onOpenPin(pin.id)}
                      className="flex items-center gap-3 text-left group"
                    >
                      <SafeImage
                        src={pin.imageUrl}
                        alt={pin.title}
                        className="h-10 w-10 rounded-lg object-cover shrink-0"
                      />
                      <span className="font-medium text-[#141413] group-hover:text-[#1B4D3E] truncate max-w-[240px]">
                        {pin.title}
                      </span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-[#575753]">@{pin.uploader.username}</td>
                  <td className="py-3 px-4 text-[#575753]">{pin.categoryName}</td>
                  <td className="py-3 px-4 text-[#575753] capitalize">{pin.visibility}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeletePin(pin.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8F1D1D] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#575753]">
            No reported photographs right now.
          </p>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white border border-[#E6E6E2] rounded-2xl"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <SafeImage
                    src={report.pinImageUrl}
                    alt={report.pinTitle}
                    className="h-14 w-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141413] truncate">{report.pinTitle}</p>
                    <p className="text-xs text-[#575753] mt-0.5">{report.reason}</p>
                    <p className="text-xs text-[#7A7A74] mt-1">
                      Reported by @{report.reporterUsername} · {formatRelativeTime(report.createdAt)}{' '}
                      · Status: <span className="capitalize text-[#141413]">{report.status}</span>
                    </p>
                  </div>
                </div>
                {report.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(report.id, 'dismiss')}
                      className="px-3 py-1.5 text-xs font-medium text-[#575753] border border-[#E6E6E2] rounded-lg hover:bg-[#F6F6F4]"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(report.id, 'remove_pin')}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#8F1D1D] rounded-lg hover:bg-[#721717]"
                    >
                      Remove Content
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-4 p-6 bg-[#F6F6F4] border border-[#E6E6E2] rounded-2xl space-y-4 h-fit"
          >
            <h2 className="text-sm font-semibold text-[#141413]">Add Category</h2>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name"
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
            />
            <textarea
              rows={2}
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              placeholder="Short description"
              className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg focus:outline-none focus:border-[#1B4D3E]"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          </form>

          <div className="lg:col-span-8 border border-[#E6E6E2] rounded-2xl overflow-hidden bg-white divide-y divide-[#E6E6E2]">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#141413]">{cat.name}</p>
                  <p className="text-xs text-[#575753] truncate">
                    {cat.description || cat.slug} ·{' '}
                    <span className="tabular-nums">{cat.pinCount ?? 0} pins</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="p-1.5 text-[#7A7A74] hover:text-[#8F1D1D] shrink-0"
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
