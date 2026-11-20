'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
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
  CheckCircle,
  X,
  ArrowLeft,
  Eye,
  Plus,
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
    <div className="h-screen flex flex-col bg-slate-950 overflow-hidden">
      {/* Top Header */}
      <div className="h-14 border-b border-slate-800 bg-slate-900/60 px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href={`/studio/${clubSlug}/events`}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="font-bold text-sm text-white">Create New Event</span>
          <span className="text-xs text-slate-500 font-mono">({club?.name || clubSlug})</span>
        </div>

        {lowConfidenceFields.length > 0 && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>AI Parser flagged {lowConfidenceFields.length} field(s) for your review (highlighted in amber)</span>
          </div>
        )}
      </div>

      {/* 3-Pane Main Container */}
      <div className="flex-1 min-h-0 flex divide-x divide-slate-800">
        {/* PANE 1: Left Pane (30%) - AI Flyer Upload & Paste */}
        <div className="w-[30%] min-w-[280px] p-6 overflow-y-auto bg-slate-900/30 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>AI Flyer-to-Event</span>
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
              Gemini 3.5
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Drag & drop an event flyer, paste with <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">Cmd+V</kbd>, or paste Discord/IG text to autofill in 30 seconds.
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
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[220px] relative overflow-hidden ${
              flyerUrl
                ? 'border-indigo-500/40 bg-slate-900/80'
                : 'border-slate-700 hover:border-indigo-500/60 bg-slate-900/40'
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
                <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                  <span className="text-xs font-semibold text-white">Click or drop to replace</span>
                </div>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-white mb-1">Upload Event Flyer</p>
                <p className="text-[11px] text-slate-500">PNG, JPG, or WEBP up to 10MB</p>
              </>
            )}

            {isParsing && (
              <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-bold text-indigo-300 animate-pulse">Extracting with Gemini...</p>
              </div>
            )}
          </div>

          {/* Alternative: Raw text input */}
          <div className="pt-2">
            <label className="block text-xs font-medium text-slate-400 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Or Paste Raw Text / Social Post</span>
            </label>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste Instagram caption or Discord announcement text here..."
              className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
            />
            {rawText && (
              <button
                type="button"
                onClick={() => triggerParse(undefined, rawText)}
                disabled={isParsing}
                className="mt-2 w-full py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white text-xs font-semibold border border-indigo-500/30 transition disabled:opacity-50"
              >
                {isParsing ? 'Parsing...' : 'Reparse from Text'}
              </button>
            )}
          </div>
        </div>

        {/* PANE 2: Center Pane (45%) - Zod-Validated Form & Recurrence */}
        <div className="w-[45%] p-6 overflow-y-auto space-y-5">
          <div>
            <h2 className="text-sm font-bold text-white">Event Details & Schedule</h2>
            <p className="text-xs text-slate-400 mt-0.5">Review and finalize extracted event details before publishing.</p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Event Title <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Hackathon Kickoff: UI/UX Meets Full-Stack"
              className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border text-sm text-white placeholder-slate-600 outline-none transition ${
                isLowConfidence('title')
                  ? 'border-amber-500 focus:border-amber-400 bg-amber-950/10'
                  : 'border-slate-800 focus:border-indigo-500'
              }`}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What should attendees expect? Mention agenda, prerequisites, etc."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder-slate-600 outline-none focus:border-indigo-500 transition"
            />
          </div>

          {/* Date & Time Fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl bg-slate-900 border text-xs text-white outline-none ${
                  isLowConfidence('start_time_iso')
                    ? 'border-amber-500 bg-amber-950/10'
                    : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" /> Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" /> End Date
              </label>
              <input
                type="date"
                value={endDate || startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> End Time
                </span>
                {isLowConfidence('end_time_iso') && (
                  <span className="text-[10px] text-amber-400 font-medium">Defaulted +1 hr</span>
                )}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl bg-slate-900 border text-xs text-white outline-none ${
                  isLowConfidence('end_time_iso')
                    ? 'border-amber-500 bg-amber-950/10'
                    : 'border-slate-800 focus:border-indigo-500'
                }`}
              />
            </div>
          </div>

          {/* Location & Hub Building Autocomplete */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span>Location / Venue <span className="text-rose-400">*</span></span>
              {hub?.known_locations?.length > 0 && (
                <span className="text-[10px] text-slate-500">Campus buildings available below</span>
              )}
            </label>
            <input
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g. Center for Computing & Data Sciences (CDS)"
              className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border text-xs text-white placeholder-slate-600 outline-none transition ${
                isLowConfidence('location_raw')
                  ? 'border-amber-500 bg-amber-950/10'
                  : 'border-slate-800 focus:border-indigo-500'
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
                    className="px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 text-[11px] text-slate-400 hover:text-white border border-slate-700/60 transition"
                  >
                    + {loc.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Location Address / Room Details */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Room / Address</label>
            <input
              type="text"
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              placeholder="Room 1101, 11th Floor"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-600 outline-none focus:border-indigo-500"
            />
          </div>

          {/* Perks */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">Event Perks</label>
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
                        ? 'bg-indigo-600/30 border-indigo-500 text-indigo-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span>{p.icon}</span>
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Co-Host Picker with AI Suggestions */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Users2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Invite Co-Host Clubs</span>
              </span>
              <span className="text-[10px] text-slate-500">Single event deduplicated across both clubs</span>
            </label>

            {/* AI Suggested Chips */}
            {suggestedCohosts.length > 0 && (
              <div className="p-2.5 rounded-xl bg-indigo-950/30 border border-indigo-800/40 mb-2">
                <p className="text-[11px] font-semibold text-indigo-300 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> AI Detected Collaborators:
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
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-800/90 border-slate-700 text-slate-300 hover:text-white'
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                      selected
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '} {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Weekly Recurrence Toggle & Mini-Calendar */}
          <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-white">Weekly Recurring Series</p>
                <p className="text-[11px] text-slate-400">Generate weekly meetings with click-to-skip holiday dates</p>
              </div>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
              />
            </div>

            {isRecurring && (
              <div className="pt-2 border-t border-slate-800/80 space-y-3">
                <div className="flex items-center gap-3">
                  <label className="text-xs text-slate-400">Number of occurrences:</label>
                  <select
                    value={occurrencesCount}
                    onChange={(e) => setOccurrencesCount(Number(e.target.value))}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-white"
                  >
                    {[2, 4, 6, 8, 12].map((n) => (
                      <option key={n} value={n}>
                        {n} weeks
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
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
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                            isSkipped
                              ? 'bg-rose-500/10 border-rose-500/40 text-rose-400 line-through'
                              : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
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
              <label className="block text-xs font-semibold text-slate-300 mb-1">Max Capacity (Optional)</label>
              <input
                type="number"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value ? Number(e.target.value) : '')}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="hub_only">Campus / Hub Only</option>
                <option value="public">Public (Web Discoverable)</option>
              </select>
            </div>
          </div>
        </div>

        {/* PANE 3: Right Pane (25%) - Live Mobile EventCard Preview & Submit */}
        <div className="w-[25%] min-w-[260px] p-6 overflow-y-auto bg-slate-900/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-1.5 mb-4">
              <Eye className="w-4 h-4 text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Mobile Preview
              </h2>
            </div>

            {/* Mock iPhone Card */}
            <div className="rounded-2xl border border-slate-700 bg-slate-900 overflow-hidden shadow-2xl">
              {/* Event Flyer / Top banner */}
              <div className="aspect-[4/3] bg-slate-800 relative overflow-hidden">
                {flyerUrl ? (
                  <img src={flyerUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 p-4">
                    <Calendar className="w-8 h-8 mb-1" />
                    <span className="text-[10px]">Flyer Preview</span>
                  </div>
                )}
                {perks.length > 0 && (
                  <div className="absolute top-2 left-2 flex gap-1">
                    {perks.slice(0, 2).map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded-full bg-slate-900/80 backdrop-blur text-[10px] text-white">
                        {PERKS[p as keyof typeof PERKS]?.icon || '✨'}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-4 space-y-2">
                <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wide">
                  {startDate || 'Tomorrow'} • {startTime}
                </p>
                <h3 className="font-extrabold text-sm text-white leading-tight">
                  {title || 'Untitled Event'}
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  📍 {locationName || 'Location TBD'}
                </p>

                {/* Co-Host Pill */}
                {selectedCohostIds.length > 0 && (
                  <p className="text-[10px] text-purple-300 font-medium">
                    🤝 With {selectedCohostIds.length} co-hosting club(s)
                  </p>
                )}

                {/* RSVP Mock */}
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">0 going</span>
                  <div className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                    RSVP
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Actions Footer */}
          <div className="pt-6 border-t border-slate-800 space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('published')}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white text-xs shadow-lg shadow-indigo-600/20 transition disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Event'}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-slate-300 text-xs border border-slate-700 transition disabled:opacity-50"
            >
              Save as Draft
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
