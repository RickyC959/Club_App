'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api';
import {
  Settings,
  Shield,
  Link as LinkIcon,
  Copy,
  Check,
  MessageSquare,
  Globe,
  Save,
  Users,
} from 'lucide-react';
import { InstagramIcon } from '@/components/icons';

export default function StudioSettingsPage() {
  const params = useParams();
  const clubSlug = params?.clubSlug as string;

  const [club, setClub] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Form states
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [instagram, setInstagram] = useState('');
  const [discord, setDiscord] = useState('');
  const [website, setWebsite] = useState('');

  // Invite Generator
  const [inviteRole, setInviteRole] = useState<'officer' | 'owner'>('officer');
  const [generatedInvite, setGeneratedInvite] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadClub() {
      setLoading(true);
      try {
        const res = await apiClient.GET('/clubs/{slug}', {
          params: { path: { slug: clubSlug } },
        });
        const data = res.data as any;
        if (data) {
          setClub(data);
          setDescription(data.description || '');
          setAvatarUrl(data.avatar_url || '');
          setTagsStr((data.tags || []).join(', '));
          setInstagram(data.social_links?.instagram || '');
          setDiscord(data.social_links?.discord || '');
          setWebsite(data.social_links?.website || '');
        }
      } catch (err) {
        console.error('Settings load err:', err);
      } finally {
        setLoading(false);
      }
    }

    if (clubSlug) {
      loadClub();
    }
  }, [clubSlug]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      const tags = tagsStr
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await apiClient.PATCH('/clubs/{slug}', {
        params: { path: { slug: clubSlug } },
        body: {
          description,
          avatar_url: avatarUrl || null,
          tags,
          social_links: {
            instagram: instagram || undefined,
            discord: discord || undefined,
            website: website || undefined,
          },
        },
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed saving club settings:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInvite = async () => {
    try {
      if (!club?.id) return;
      const res = await apiClient.POST('/clubs/{club_id}/invites', {
        params: { path: { club_id: club.id } },
        body: { role: inviteRole },
      });
      if (res.data) {
        setGeneratedInvite(res.data as any);
      }
    } catch (err) {
      console.error('Failed generating invite:', err);
    }
  };

  const handleCopyInvite = () => {
    if (generatedInvite?.invite_url) {
      navigator.clipboard.writeText(generatedInvite.invite_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading || !club) {
    return (
      <div className="p-12 flex justify-center">
        <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink-primary flex items-center gap-2">
          <Settings className="w-6 h-6 text-accent-primary" strokeWidth={1.5} />
          <span>Club Settings & Officer Management</span>
        </h1>
        <p className="text-xs text-ink-secondary mt-1">
          Manage your club profile, social connections, and E-Board access tokens.
        </p>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-status-success-tint border border-hairline text-status-success text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4" strokeWidth={1.5} />
          <span>Club settings updated successfully!</span>
        </div>
      )}

      {/* Form: Profile & Socials */}
      <form onSubmit={handleSaveProfile} className="p-6 rounded-xl bg-surface border border-hairline space-y-5">
        <h2 className="text-base font-semibold text-ink-primary">Public Profile</h2>

        <div>
          <label className="block text-xs font-semibold text-ink-secondary mb-1">Club Description / Bio</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 rounded-lg bg-elevated border border-hairline text-sm text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-secondary mb-1">Avatar / Logo Image URL</label>
          <input
            type="url"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3.5 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-secondary mb-1">Tags (Comma-separated)</label>
          <input
            type="text"
            value={tagsStr}
            onChange={(e) => setTagsStr(e.target.value)}
            placeholder="Tech & Coding, Design & Creative, Hackathons"
            className="w-full px-3.5 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
          />
        </div>

        <div className="pt-2 border-t border-hairline">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary mb-3">Social Connections</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1 flex items-center gap-1.5">
                <InstagramIcon className="w-3.5 h-3.5" /> Instagram
              </label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full px-3 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} /> Discord
              </label>
              <input
                type="text"
                value={discord}
                onChange={(e) => setDiscord(e.target.value)}
                placeholder="https://discord.gg/..."
                className="w-full px-3 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" strokeWidth={1.5} /> Website
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-xs flex items-center gap-2 transition disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* 48-Hour E-Board Single-Use Invite Link Generator */}
      <div className="p-6 rounded-xl bg-surface border border-hairline space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-accent-primary" strokeWidth={1.5} />
          <h2 className="text-base font-semibold text-ink-primary">48-Hour E-Board Invite Generator</h2>
        </div>
        <p className="text-xs text-ink-secondary leading-[1.5]">
          Create a secure, single-use invitation link for annual officer transitions and E-Board onboarding. Links expire automatically after 48 hours.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as any)}
            className="w-full sm:w-48 px-3 py-2 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary outline-none focus:border-accent-primary font-medium"
          >
            <option value="officer">Role: Officer</option>
            <option value="owner">Role: Owner / President</option>
          </select>

          <button
            type="button"
            onClick={handleGenerateInvite}
            className="w-full sm:w-auto px-5 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary text-xs font-semibold transition flex items-center justify-center gap-2"
          >
            <LinkIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Generate Single-Use Link</span>
          </button>
        </div>

        {generatedInvite && (
          <div className="p-4 rounded-xl bg-elevated border border-hairline mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-status-success">
                <Check className="w-3.5 h-3.5" strokeWidth={2} /> Invite Active ({generatedInvite.role})
              </span>
              <span className="text-[11px] text-ink-secondary font-mono">Expires in 48 hours</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={generatedInvite.invite_url}
                className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline text-xs text-accent-primary font-mono outline-none"
              />
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-3.5 py-2 rounded-lg bg-accent-primary hover:bg-accent-hover text-accent-on-primary text-xs font-semibold transition shrink-0 flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
