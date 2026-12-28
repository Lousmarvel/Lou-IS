import { useEffect, useState } from 'react';
import { ArrowLeft, FileText, Plus } from 'lucide-react';
import { api, formatBytes, formatRelativeTime } from '../lib/api';
import type {
  Attachment,
  BrainstormSession,
  Category,
  Community,
  CommunityPost,
  CompactAuthor,
  PublicUser,
  Question,
} from '../types';
import { Avatar } from './Avatar';
import { RichText } from './RichText';
import { RichTextEditor } from './RichTextEditor';
import { SafeImage } from './SafeImage';

interface CommunitiesViewProps {
  user: PublicUser | null;
  categories: Category[];
  selectedSlug: string | null;
  onSelectCommunity: (slug: string | null) => void;
  onOpenQuestion: (id: string) => void;
  onOpenBrainstorm: (id: string) => void;
  onOpenProfile: (username: string) => void;
  onRequireAuth: () => void;
  onToast: (msg: string) => void;
}

export function CommunitiesView({
  user,
  categories,
  selectedSlug,
  onSelectCommunity,
  onOpenQuestion,
  onOpenBrainstorm,
  onOpenProfile,
  onRequireAuth,
  onToast,
}: CommunitiesViewProps) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [catSlug, setCatSlug] = useState(categories[0]?.slug || 'architecture');

  // Detail state
  const [detail, setDetail] = useState<{
    community: Community;
    posts: CommunityPost[];
    questions: Question[];
    brainstorms: BrainstormSession[];
    members: CompactAuthor[];
  } | null>(null);
  const [tab, setTab] = useState<'resources' | 'questions' | 'brainstorms' | 'members'>('resources');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postAttachments, setPostAttachments] = useState<Attachment[]>([]);
  const [posting, setPosting] = useState(false);

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await api.listCommunities();
      setCommunities(res.items);
    } catch {
      setCommunities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedSlug) {
      void loadList();
    } else {
      api
        .getCommunityDetail(selectedSlug)
        .then(setDetail)
        .catch(() => setDetail(null));
    }
  }, [selectedSlug, user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.createCommunity({ name, description, categorySlug: catSlug });
      setCreating(false);
      setName('');
      setDescription('');
      onToast(`Created "${res.community.name}".`);
      onSelectCommunity(res.community.slug);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create community.');
    }
  };

  const handleToggleJoin = async (community: Community) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.toggleCommunityJoin(community.id);
      setCommunities((prev) =>
        prev.map((c) =>
          c.id === community.id
            ? { ...c, isMember: res.isMember, membersCount: res.membersCount }
            : c
        )
      );
      if (detail && detail.community.id === community.id) {
        setDetail({
          ...detail,
          community: {
            ...detail.community,
            isMember: res.isMember,
            membersCount: res.membersCount,
          },
        });
      }
      onToast(res.isMember ? `Joined ${community.name}.` : `Left ${community.name}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update membership.');
    }
  };

  const handlePostResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setPosting(true);
    try {
      const res = await api.createCommunityPost(detail.community.id, {
        title: postTitle,
        body: postBody,
        attachments: postAttachments,
      });
      setDetail({
        ...detail,
        posts: [res.post, ...detail.posts],
        community: {
          ...detail.community,
          postsCount: detail.community.postsCount + 1,
          isMember: true,
        },
      });
      setPostTitle('');
      setPostBody('');
      setPostAttachments([]);
      onToast('Resource note published.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not publish note.');
    } finally {
      setPosting(false);
    }
  };

  if (selectedSlug) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <button
          type="button"
          onClick={() => onSelectCommunity(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#575753] hover:text-[#141413]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Communities
        </button>

        {!detail ? (
          <p className="text-sm text-[#575753] py-12">Loading community...</p>
        ) : (
          <>
            <section className="pb-6 border-b border-[#E6E6E2] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs text-[#575753]">
                  {detail.community.categoryName} ·{' '}
                  <span className="tabular-nums">{detail.community.membersCount} members</span>
                </p>
                <h1 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#141413]">
                  {detail.community.name}
                </h1>
                <p className="mt-2 text-sm text-[#575753] leading-relaxed">
                  {detail.community.description}
                </p>
                <p className="mt-2 text-xs text-[#7A7A74] italic">
                  Guideline: {detail.community.guidelines}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleJoin(detail.community)}
                className={`px-5 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 self-start transition-colors ${
                  detail.community.isMember
                    ? 'bg-[#F6F6F4] text-[#141413] border border-[#E6E6E2] hover:bg-[#ECECE7]'
                    : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
                }`}
              >
                {detail.community.isMember ? 'Joined' : 'Join Community'}
              </button>
            </section>

            {/* Tabs */}
            <div className="flex items-center gap-6 border-b border-[#E6E6E2] text-sm font-medium overflow-x-auto no-scrollbar">
              {[
                { id: 'resources' as const, label: `Notes & Resources (${detail.posts.length})` },
                { id: 'questions' as const, label: `Questions (${detail.questions.length})` },
                { id: 'brainstorms' as const, label: `Brainstorms (${detail.brainstorms.length})` },
                { id: 'members' as const, label: `Members (${detail.members.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`pb-3 border-b-2 whitespace-nowrap tabular-nums transition-colors ${
                    tab === t.id
                      ? 'border-[#1B4D3E] text-[#141413]'
                      : 'border-transparent text-[#575753] hover:text-[#141413]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'resources' && (
              <div className="space-y-8">
                <form
                  onSubmit={handlePostResource}
                  className="p-5 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-3"
                >
                  <p className="text-xs font-semibold text-[#141413]">
                    Share a study note, reading summary, or visual resource
                  </p>
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg"
                  />
                  <RichTextEditor
                    value={postBody}
                    onChange={setPostBody}
                    minRows={3}
                    attachments={postAttachments}
                    onAttachmentsChange={setPostAttachments}
                    isAuthenticated={Boolean(user)}
                    onRequireAuth={onRequireAuth}
                    onError={onToast}
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={posting}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#1B4D3E] rounded-lg"
                    >
                      {posting ? 'Posting...' : 'Share Note'}
                    </button>
                  </div>
                </form>

                <div className="space-y-5">
                  {detail.posts.map((post) => (
                    <article key={post.id} className="p-6 bg-white border border-[#E6E6E2] rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 text-xs text-[#575753]">
                        <Avatar src={post.author.avatarUrl} name={post.author.displayName} size="xs" />
                        <button
                          type="button"
                          onClick={() => onOpenProfile(post.author.username)}
                          className="font-medium text-[#141413] hover:text-[#1B4D3E]"
                        >
                          {post.author.displayName}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(post.createdAt)}</span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#141413]">
                        {post.title}
                      </h3>
                      <RichText content={post.body} />
                      {post.attachments.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-3">
                          {post.attachments.map((att) =>
                            att.kind === 'image' ? (
                              <SafeImage
                                key={att.id}
                                src={att.url}
                                alt={att.name}
                                className="max-h-64 rounded-xl border border-[#E6E6E2] object-contain bg-[#F6F6F4]"
                              />
                            ) : (
                              <a
                                key={att.id}
                                href={att.url}
                                download={att.name}
                                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-[#F6F6F4] border border-[#E6E6E2] rounded-lg"
                              >
                                <FileText className="h-3.5 w-3.5 text-[#1B4D3E]" />
                                {att.name} ({formatBytes(att.sizeBytes)})
                              </a>
                            )
                          )}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            )}

            {tab === 'questions' && (
              <div className="divide-y divide-[#E6E6E2]">
                {detail.questions.length === 0 ? (
                  <p className="text-sm text-[#575753] py-8">No questions linked to this community yet.</p>
                ) : (
                  detail.questions.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onOpenQuestion(q.id)}
                      className="w-full text-left py-4 hover:bg-[#FAFAF8] px-2 rounded-lg"
                    >
                      <p className="font-display text-lg font-semibold text-[#141413]">{q.title}</p>
                      <p className="mt-1 text-xs text-[#575753] tabular-nums">
                        {q.voteScore} votes · {q.answersCount} answers · {q.author.displayName}
                      </p>
                    </button>
                  ))
                )}
              </div>
            )}

            {tab === 'brainstorms' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {detail.brainstorms.length === 0 ? (
                  <p className="text-sm text-[#575753] py-8">No brainstorm sessions here yet.</p>
                ) : (
                  detail.brainstorms.map((bs) => (
                    <button
                      key={bs.id}
                      type="button"
                      onClick={() => onOpenBrainstorm(bs.id)}
                      className="text-left p-5 bg-white border border-[#E6E6E2] rounded-2xl hover:border-[#1B4D3E]/50"
                    >
                      <p className="font-display text-lg font-semibold text-[#141413]">{bs.title}</p>
                      <p className="mt-1 text-xs text-[#575753] tabular-nums">
                        {bs.ideasCount} ideas · {bs.participantsCount} collaborators
                      </p>
                    </button>
                  ))
                )}
              </div>
            )}

            {tab === 'members' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {detail.members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenProfile(m.username)}
                    className="flex items-center gap-3 p-4 bg-white border border-[#E6E6E2] rounded-2xl hover:border-[#1B4D3E]/50 text-left"
                  >
                    <Avatar src={m.avatarUrl} name={m.displayName} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#141413] truncate">{m.displayName}</p>
                      <p className="text-xs text-[#575753] tabular-nums">
                        @{m.username} · {m.reputation ?? 0} rep
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E6E2]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#141413]">
            Communities
          </h1>
          <p className="mt-1.5 text-sm text-[#575753]">
            Join subject-specific study circles to share resources, ask focused questions, and learn with peers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (user ? setCreating((p) => !p) : onRequireAuth())}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1B4D3E] hover:bg-[#143B2F] rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="h-4 w-4" />
          New Community
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="p-6 bg-[#FAFAF8] border border-[#E6E6E2] rounded-2xl space-y-4 animate-fade-in"
        >
          <h2 className="font-display text-xl font-semibold text-[#141413]">Create Study Community</h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Community name (e.g. Urban Ecology)"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E6E2] rounded-xl"
          />
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What topics and resources belong in this community?"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E6E2] rounded-xl"
          />
          <select
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#E6E6E2] rounded-lg"
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 text-sm text-[#575753]">
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium text-white bg-[#1B4D3E] rounded-lg"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#575753] py-12 text-center">Loading communities...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {communities.map((com) => (
            <div
              key={com.id}
              className="p-6 bg-white border border-[#E6E6E2] rounded-2xl flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-[#575753]">{com.categoryName}</p>
                <button
                  type="button"
                  onClick={() => onSelectCommunity(com.slug)}
                  className="mt-1.5 text-left font-display text-2xl font-semibold text-[#141413] hover:text-[#1B4D3E] transition-colors"
                >
                  {com.name}
                </button>
                <p className="mt-2 text-sm text-[#575753] leading-relaxed">{com.description}</p>
              </div>
              <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between gap-3">
                <span className="text-xs text-[#575753] tabular-nums">
                  {com.membersCount} members · {com.questionsCount} questions · {com.brainstormsCount} sessions
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleJoin(com)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    com.isMember
                      ? 'bg-[#F6F6F4] text-[#141413] border border-[#E6E6E2]'
                      : 'bg-[#1B4D3E] text-white hover:bg-[#143B2F]'
                  }`}
                >
                  {com.isMember ? 'Joined' : 'Join'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
