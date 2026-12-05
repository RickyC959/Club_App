'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { PerkIcon } from '@/components/perk-badge';
import { PERKS, expandWeeklyDates, getRecurrenceSlots, formatDateOnly } from '@clubhub/shared';
import {
  UploadCloud,
  FileText,
  Sparkles,
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  Users2,
  Check,
  ArrowLeft,
  Eye,
} from 'lucide-react';

export default function NewEventEditorPage() {
  const params = useParams();
  const router = useRouter();
  const clubSlug = params?.clubSlug as string;

  const [club, setClub] = useState<any>(null);
  const [hub, setHub] = useState<any>(null);
  const [allClubs, setAllClubs] = useState<any[]>([]);

  // Flyer Upload & Parse State
  const [flyerUrl, setFlyerUrl] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [lowConfidenceFields, setLowConfidenceFields] = useState<string[]>([]);
  const [suggestedCohosts, setSuggestedCohosts] = useState<any[]>([]);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('19:00');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [perks, setPerks] = useState<string[]>([]);
  const [maxCapacity, setMaxCapacity] = useState<number | ''>('');
  const [visibility, setVisibility] = useState<'hub_only' | 'public'>('hub_only');

  // Co-Hosts
  const [selectedCohostIds, setSelectedCohostIds] = useState<string[]>([]);

  // Recurrence
  const [isRecurring, setIsRecurring] = useState(false);
  const [occurrencesCount, setOccurrencesCount] = useState(4);
  const [excludedDates, setExcludedDates] = useState<string[]>([]);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Dropzone ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load club & hub data
  useEffect(() => {
    async function loadInitial() {
      try {
        const cRes = await apiClient.GET('/clubs/{slug}', {
          params: { path: { slug: clubSlug } },
        });
        const cData = cRes.data as any;
        if (cData) {
          setClub(cData);
          setHub(cData.hub);

          // Default start date to tomorrow
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          const tomorrowStr = tomorrow.toISOString().split('T')[0];
          setStartDate(tomorrowStr);
          setEndDate(tomorrowStr);

          // Load other clubs in the same Hub for co-host picker
          const listRes = await apiClient.GET('/clubs', {
            params: { query: { hub_id: cData.hub.id } },
          });
          const list = (listRes.data as any[]) || [];
          setAllClubs(list.filter((c: any) => c.slug !== clubSlug));
        }
      } catch (err) {
        console.error('Initial load err:', err);
      }
    }
    if (clubSlug) {
      loadInitial();
    }
  }, [clubSlug]);

  // Global Cmd+V paste handler for flyers
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            uploadAndParseFlyer(file);
            break;
          }
        } else if (items[i].type === 'text/plain') {
          items[i].getAsString((text) => {
            if (text.length > 30 && !flyerUrl) {
              setRawText(text);
              triggerParse(undefined, text);
            }
          });
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [hub]);

  const uploadAndParseFlyer = async (file: File) => {
    setIsParsing(true);
    setErrorMsg('');

    try {
      // 1. Get presigned R2 URL
      const presign = await apiClient.POST('/flyers/presign', {
        body: { filename: file.name, content_type: file.type },
      });

      const uploadUrl = presign.data?.upload_url;
      const publicUrl = presign.data?.public_url || URL.createObjectURL(file);
      setFlyerUrl(publicUrl);

      // Attempt actual upload if real presigned url
      if (uploadUrl && !uploadUrl.includes('mock-upload')) {
        try {
          await fetch(uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': file.type },
            body: file,
          });
        } catch {
          // fallback
        }
      }

      // 2. Trigger Gemini Parse
      await triggerParse(publicUrl);
    } catch (err) {
      console.error('Upload / Parse failed:', err);
      setIsParsing(false);
    }
  };

  const triggerParse = async (imageUrl?: string, text?: string) => {
    setIsParsing(true);
    setErrorMsg('');
    try {
      const res = await apiClient.POST('/flyers/parse', {
        body: {
          flyer_image_url: imageUrl || flyerUrl || undefined,
          raw_text: text || rawText || undefined,
          hub_id: hub?.id,
        },
      });

      if (res.data) {
        const data = res.data;
        if (data.title) setTitle(data.title);
        if (data.description) setDescription(data.description);
        if (data.perks) setPerks(data.perks);
        if (data.low_confidence_fields) setLowConfidenceFields(data.low_confidence_fields);

        if (data.start_time_iso) {
          const s = new Date(data.start_time_iso);
          setStartDate(s.toISOString().split('T')[0]);
          setStartTime(s.toTimeString().slice(0, 5));
        }

        if (data.end_time_iso) {
          const e = new Date(data.end_time_iso);
          setEndDate(e.toISOString().split('T')[0]);
          setEndTime(e.toTimeString().slice(0, 5));
        }

        if (data.matched_building || data.location_raw) {
          setLocationName(data.matched_building || data.location_raw || '');
        }

        if (data.suggested_cohosts && data.suggested_cohosts.length > 0) {
          setSuggestedCohosts(data.suggested_cohosts);
        }
      }
    } catch (err) {
      console.error('Parse err:', err);
    } finally {
      setIsParsing(false);
    }
  };

  const togglePerk = (p: string) => {
    setPerks((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const toggleCohost = (id: string) => {
    setSelectedCohostIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleExcludedDate = (dateKey: string) => {
    setExcludedDates((prev) =>
      prev.includes(dateKey) ? prev.filter((x) => x !== dateKey) : [...prev, dateKey]
    );
  };

  const isLowConfidence = (fieldName: string) => lowConfidenceFields.includes(fieldName);

  const handleSubmit = async (targetStatus: 'draft' | 'published') => {
    if (!title) {
      setErrorMsg('Event title is required');
      return;
    }
    if (!locationName) {
      setErrorMsg('Location name is required');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const startDateTime = new Date(`${startDate}T${startTime}:00Z`).toISOString();
      const endDateTime = new Date(`${endDate || startDate}T${endTime}:00Z`).toISOString();

      if (isRecurring) {
        // Bulk Recurring
        const res = await apiClient.POST('/events/bulk-recurring', {
          body: {
            title,
            description,
            start_time: startDateTime,
            end_time: endDateTime,
            location_name: locationName,
            location_address: locationAddress,
            flyer_image_url: flyerUrl || null,
            perks: perks as any,
            status: targetStatus,
            visibility,
            max_capacity: maxCapacity ? Number(maxCapacity) : null,
            primary_club_id: club.id,
            co_host_club_ids: selectedCohostIds,
            frequency: 'weekly',
            occurrences_count: occurrencesCount,
            excluded_dates: excludedDates,
          },
        });
        if (res.data) {
          router.push(`/studio/${clubSlug}/events`);
        }
      } else {
        // Single Event
        const res = await apiClient.POST('/events', {
          body: {
            title,
            description,
            start_time: startDateTime,
            end_time: endDateTime,
            location_name: locationName,
            location_address: locationAddress,
            flyer_image_url: flyerUrl || null,
            perks: perks as any,
            status: targetStatus,
            visibility,
            max_capacity: maxCapacity ? Number(maxCapacity) : null,
            primary_club_id: club.id,
            co_host_club_ids: selectedCohostIds,
          },
        });
        if (res.data) {
          router.push(`/studio/${clubSlug}/events`);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create event');
    } finally {
      setSubmitting(false);
    }
  };

  // Recurrence slots for visual mini-calendar
  const recurrenceSlots = startDate
    ? getRecurrenceSlots(new Date(`${startDate}T${startTime}:00`), occurrencesCount, excludedDates)
    : [];

  return (
    <div className="h-screen flex flex-col bg-app overflow-hidden">
      {/* Top Header */}
      <div className="h-14 border-b border-hairline bg-surface px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href={`/studio/${clubSlug}/events`}
            className="p-1.5 rounded-lg hover:bg-elevated text-ink-secondary hover:text-ink-primary transition"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <span className="font-semibold text-sm text-ink-primary">Create New Event</span>
          <span className="text-xs text-ink-secondary font-mono">({club?.name || clubSlug})</span>
        </div>

        {lowConfidenceFields.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-status-warning-tint border border-hairline text-status-warning text-xs font-medium tabular-nums">
            <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>AI Parser flagged {lowConfidenceFields.length} field(s) for your review</span>
          </div>
        )}
      </div>

      {/* 3-Pane Main Container */}
      <div className="flex-1 min-h-0 flex divide-x divide-hairline">
        {/* PANE 1: Left Pane (30%) - AI Flyer Upload & Paste */}
        <div className="w-[30%] min-w-[280px] p-6 overflow-y-auto bg-surface space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink-primary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
              <span>AI Flyer-to-Event</span>
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-accent-soft text-accent-primary border border-hairline">
              Gemini 3.5
            </span>
          </div>
          <p className="text-xs text-ink-secondary leading-[1.5]">
            Drag & drop an event flyer, paste with <kbd className="px-1.5 py-0.5 rounded bg-elevated border border-hairline text-ink-primary font-mono text-[10px]">Cmd+V</kbd>, or paste Discord/IG text to autofill in 30 seconds.
          </p>

          {/* Drag & Drop Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files?.[0]) {
                uploadAndParseFlyer(e.dataTransfer.files[0]);
              }
            }}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[220px] relative overflow-hidden ${
              flyerUrl
                ? 'border-accent-primary bg-elevated'
                : 'border-hairline hover:border-accent-primary bg-app'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  uploadAndParseFlyer(e.target.files[0]);
                }
              }}
            />

            {flyerUrl ? (
              <div className="w-full relative group">
                <img src={flyerUrl} alt="Flyer preview" className="w-full max-h-48 object-contain rounded-lg" />
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                  <span className="text-xs font-semibold text-white">Click or drop to replace</span>
                </div>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-accent-soft text-accent-primary flex items-center justify-center mb-3">
                  <UploadCloud className="w-6 h-6" strokeWidth={1.5} />
                </div>
                <p className="text-xs font-semibold text-ink-primary mb-1">Upload Event Flyer</p>
                <p className="text-[11px] text-ink-secondary">PNG, JPG, or WEBP up to 10MB</p>
              </>
            )}

            {isParsing && (
              <div className="absolute inset-0 bg-surface/95 flex flex-col items-center justify-center gap-3">
                <div className="w-7 h-7 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-accent-primary">Extracting with Gemini...</p>
              </div>
            )}
          </div>

          {/* Alternative: Raw text input */}
          <div className="pt-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Or Paste Raw Text / Social Post</span>
            </label>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste Instagram caption or Discord announcement text here..."
              className="w-full p-3 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary transition"
            />
            {rawText && (
              <button
                type="button"
                onClick={() => triggerParse(undefined, rawText)}
                disabled={isParsing}
                className="mt-2 w-full py-1.5 rounded-lg bg-accent-soft hover:bg-accent-primary text-accent-primary hover:text-accent-on-primary text-xs font-semibold border border-hairline transition disabled:opacity-50"
              >
                {isParsing ? 'Parsing...' : 'Reparse from Text'}
              </button>
            )}
          </div>
        </div>

        {/* PANE 2: Center Pane (45%) - Zod-Validated Form & Recurrence */}
        <div className="w-[45%] p-6 overflow-y-auto space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">Event Details & Schedule</h2>
            <p className="text-xs text-ink-secondary mt-0.5">Review and finalize extracted event details before publishing.</p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-status-destructive-tint border border-hairline text-status-destructive text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">
              Event Title <span className="text-status-destructive">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Hackathon Kickoff: UI/UX Meets Full-Stack"
              className={`w-full px-3.5 py-2 rounded-lg border text-sm text-ink-primary placeholder-ink-muted outline-none transition ${
                isLowConfidence('title')
                  ? 'border-status-warning focus:border-status-warning bg-status-warning-tint'
                  : 'bg-surface border-hairline focus:border-accent-primary'
              }`}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What should attendees expect? Mention agenda, prerequisites, etc."
              className="w-full px-3.5 py-2 rounded-lg bg-surface border border-hairline text-sm text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary transition"
            />
          </div>

          {/* Date & Time Fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} /> Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-xs text-ink-primary outline-none tabular-nums ${
                  isLowConfidence('start_time_iso')
                    ? 'border-status-warning bg-status-warning-tint'
                    : 'bg-surface border-hairline focus:border-accent-primary'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} /> Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary outline-none focus:border-accent-primary tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} /> End Date
              </label>
              <input
                type="date"
                value={endDate || startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary outline-none focus:border-accent-primary tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} /> End Time
                </span>
                {isLowConfidence('end_time_iso') && (
                  <span className="text-[10px] text-status-warning font-medium">Defaulted +1 hr</span>
                )}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`w-full px-3 py-2 rounded-lg border text-xs text-ink-primary outline-none tabular-nums ${
                  isLowConfidence('end_time_iso')
                    ? 'border-status-warning bg-status-warning-tint'
                    : 'bg-surface border-hairline focus:border-accent-primary'
                }`}
              />
            </div>
          </div>

          {/* Location & Hub Building Autocomplete */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center justify-between">
              <span>Location / Venue <span className="text-status-destructive">*</span></span>
              {hub?.known_locations?.length > 0 && (
                <span className="text-[10px] text-ink-muted">Campus buildings available below</span>
              )}
            </label>
            <input
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g. Center for Computing & Data Sciences (CDS)"
              className={`w-full px-3.5 py-2 rounded-lg border text-xs text-ink-primary placeholder-ink-muted outline-none transition ${
                isLowConfidence('location_raw')
                  ? 'border-status-warning bg-status-warning-tint'
                  : 'bg-surface border-hairline focus:border-accent-primary'
              }`}
            />

            {/* Hub known location pills */}
            {hub?.known_locations && hub.known_locations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {hub.known_locations.slice(0, 5).map((loc: any) => (
                  <button
                    key={loc.name}
                    type="button"
                    onClick={() => {
                      setLocationName(loc.name);
                      if (loc.address) setLocationAddress(loc.address);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-elevated hover:bg-surface text-[11px] text-ink-secondary hover:text-ink-primary border border-hairline transition"
                  >
                    + {loc.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Location Address / Room Details */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Room / Address</label>
            <input
              type="text"
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              placeholder="Room 1101, 11th Floor"
              className="w-full px-3.5 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary placeholder-ink-muted outline-none focus:border-accent-primary"
            />
          </div>

          {/* Perks */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-2">Event Perks</label>
            <div className="flex flex-wrap gap-2">
              {Object.values(PERKS).map((p) => {
                const active = perks.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePerk(p.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition border ${
                      active
                        ? 'bg-accent-primary border-accent-primary text-accent-on-primary'
                        : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    <PerkIcon perkId={p.id} className="w-3.5 h-3.5" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Co-Host Picker with AI Suggestions */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Users2 className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.5} />
                <span>Invite Co-Host Clubs</span>
              </span>
              <span className="text-[10px] text-ink-muted">Single event deduplicated across both clubs</span>
            </label>

            {/* AI Suggested Chips */}
            {suggestedCohosts.length > 0 && (
              <div className="p-2.5 rounded-xl bg-accent-soft border border-hairline mb-2">
                <p className="text-[11px] font-semibold text-accent-primary mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" strokeWidth={1.5} /> AI Detected Collaborators:
                </p>
                <div className="flex flex-wrap gap-2">
                  {suggestedCohosts.map((c) => {
                    const isSelected = selectedCohostIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCohost(c.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition ${
                          isSelected
                            ? 'bg-accent-primary border-accent-primary text-accent-on-primary'
                            : 'bg-surface border-hairline text-ink-primary hover:border-accent-primary'
                        }`}
                      >
                        <span>+ {c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Multi-select club options */}
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-1">
              {allClubs.map((c) => {
                const selected = selectedCohostIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCohost(c.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      selected
                        ? 'bg-accent-primary border-accent-primary text-accent-on-primary'
                        : 'bg-surface border-hairline text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3" strokeWidth={2} />}
                    <span>{selected ? c.name : `+ ${c.name}`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Recurrence Toggle & Mini-Calendar */}
          <div className="p-4 rounded-xl border border-hairline bg-surface space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-ink-primary">Weekly Recurring Series</p>
                <p className="text-[11px] text-ink-secondary">Generate weekly meetings with click-to-skip holiday dates</p>
              </div>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 accent-accent-primary cursor-pointer rounded"
              />
            </div>

            {isRecurring && (
              <div className="pt-2 border-t border-hairline space-y-3">
                <div className="flex items-center gap-3">
                  <label className="text-xs text-ink-secondary">Number of occurrences:</label>
                  <select
                    value={occurrencesCount}
                    onChange={(e) => setOccurrencesCount(Number(e.target.value))}
                    className="px-2.5 py-1 rounded-lg bg-elevated border border-hairline text-xs text-ink-primary"
                  >
                    {[2, 4, 6, 8, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} weeks
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-ink-secondary mb-1.5">
                    Click to exclude specific dates (e.g. Spring Break, Thanksgiving):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {recurrenceSlots.map((slot) => {
                      const isSkipped = excludedDates.includes(slot.dateKey);
                      return (
                        <button
                          key={slot.dateKey}
                          type="button"
                          onClick={() => toggleExcludedDate(slot.dateKey)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition tabular-nums ${
                            isSkipped
                              ? 'bg-status-destructive-tint border-hairline text-status-destructive line-through'
                              : 'bg-status-success-tint border-hairline text-status-success'
                          }`}
                        >
                          {slot.startDate.toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Capacity */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Max Capacity (Optional)</label>
              <input
                type="number"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value ? Number(e.target.value) : '')}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary outline-none focus:border-accent-primary tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-surface border border-hairline text-xs text-ink-primary outline-none focus:border-accent-primary"
              >
                <option value="hub_only">Campus / Hub Only</option>
                <option value="public">Public (Web Discoverable)</option>
              </select>
            </div>
          </div>
        </div>

        {/* PANE 3: Right Pane (25%) - Live Mobile EventCard Preview & Submit */}
        <div className="w-[25%] min-w-[260px] p-6 overflow-y-auto bg-surface flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-4">
              <Eye className="w-4 h-4 text-accent-primary" strokeWidth={1.5} />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Live Mobile Preview
              </h2>
            </div>

            {/* Mock Mobile Card */}
            <div className="rounded-xl border border-hairline bg-app overflow-hidden">
              {/* Event Flyer / Top banner */}
              <div className="aspect-[4/3] bg-elevated relative overflow-hidden border-b border-hairline">
                {flyerUrl ? (
                  <img src={flyerUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-ink-muted p-4">
                    <Calendar className="w-8 h-8 mb-1" strokeWidth={1.5} />
                    <span className="text-[10px]">Flyer Preview</span>
                  </div>
                )}
                {perks.length > 0 && (
                  <div className="absolute top-2 left-2 flex gap-1">
                    {perks.slice(0, 2).map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface border border-hairline text-[10px] text-ink-primary"
                      >
                        <PerkIcon perkId={p} className="w-3 h-3 text-accent-primary" />
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-4 space-y-2">
                <p className="text-[10px] font-semibold text-accent-primary uppercase tracking-wide tabular-nums">
                  {startDate || 'Tomorrow'} • {startTime}
                </p>
                <h3 className="font-semibold text-sm text-ink-primary leading-tight">
                  {title || 'Untitled Event'}
                </h3>
                <p className="text-[11px] text-ink-secondary truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-ink-muted shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{locationName || 'Location TBD'}</span>
                </p>

                {/* Co-Host Pill */}
                {selectedCohostIds.length > 0 && (
                  <p className="text-[10px] text-accent-secondary font-medium flex items-center gap-1">
                    <Users2 className="w-3 h-3" strokeWidth={1.5} />
                    <span>With {selectedCohostIds.length} co-hosting club(s)</span>
                  </p>
                )}

                {/* RSVP Mock */}
                <div className="pt-2 border-t border-hairline flex items-center justify-between">
                  <span className="text-[10px] text-ink-muted tabular-nums">0 going</span>
                  <div className="px-2.5 py-1 rounded-full bg-accent-primary text-accent-on-primary text-[10px] font-semibold">
                    RSVP
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Actions Footer */}
          <div className="pt-6 border-t border-hairline space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('published')}
              className="w-full py-2.5 rounded-lg bg-accent-primary hover:bg-accent-hover font-semibold text-accent-on-primary text-xs transition disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Event'}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="w-full py-2 rounded-lg bg-elevated hover:bg-app font-semibold text-ink-primary text-xs border border-hairline transition disabled:opacity-50"
            >
              Save as Draft
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
