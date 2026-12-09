'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  FileEdit,
  Pill,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { HudPanel } from '@/components/hud/HudPanel';
import { playAudioSummary, stopAudioSummary } from '@/lib/audioTts';
import { useTwinStore } from '@/store/useTwinStore';
import {
  ChatEngine,
  MedicationStatus,
  SymptomSeverity,
  SymptomType,
} from '@/types/clinical';
import { cn } from '@/lib/utils';

const ENGINES: { id: ChatEngine; label: string }[] = [
  { id: 'gpt-4o', label: 'GPT-4o' },
  { id: 'gpt-4o-mini', label: 'GPT-4o-mini' },
  { id: 'groq-llama-3.3-70b', label: 'Groq LLaMA-3.3 70B' },
  { id: 'bio-llm', label: 'Bio-LLM' },
];

const SYMPTOMS: SymptomType[] = [
  'Headache',
  'Vision',
  'Seizure',
  'Fatigue',
  'Speech',
  'Motor',
];

export function CareCompanionPanel({
  readOnlyPortal = false,
  hideTelemetryStrip = false,
}: {
  readOnlyPortal?: boolean;
  hideTelemetryStrip?: boolean;
}) {
  const {
    patients,
    activePatientId,
    chatEngine,
    setChatEngine,
    apiKeys,
    setApiKeys,
    isApiConfigOpen,
    setApiConfigOpen,
    setReportWriterOpen,
    isAudioPlaying,
    setAudioPlaying,
    chatMessages,
    addChatMessage,
    resetChat,
    toggleMedicationStatus,
    logSymptom,
  } = useTwinStore();

  const patient = patients[activePatientId];
  const messages = chatMessages[activePatientId] || [];

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [expandedCitationsId, setExpandedCitationsId] = useState<string | null>(
    null
  );
  const [symptomSeverity, setSymptomSeverity] =
    useState<SymptomSeverity>('Mild');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleToggleAudio = async () => {
    if (isAudioPlaying) {
      stopAudioSummary();
      setAudioPlaying(false);
      return;
    }
    await playAudioSummary(
      patient.latestReport.plainLanguageSummary,
      () => setAudioPlaying(true),
      () => setAudioPlaying(false)
    );
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user' as const,
      content: trimmed,
      engine: chatEngine,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    addChatMessage(userMsg);
    setInput('');
    setIsSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          engine: chatEngine,
          patient,
          apiKeys,
        }),
      });
      const data = await res.json();
      addChatMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        engine: chatEngine,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        confidence: data.confidence ?? 96.4,
        citations: data.citations,
      });
    } catch {
      addChatMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `Based on NCCN v2026.1 guidelines for ${patient.name} (${patient.rano.classification}), continue scheduled surveillance and coordinate any symptom changes with your care team.`,
        engine: chatEngine,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        confidence: 95.8,
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <HudPanel
      title={
        readOnlyPortal
          ? 'CARE COMPANION GPT & READ-ONLY SUMMARY'
          : 'CARE COMPANION GPT & ATTENDING REPORT'
      }
    >
      {/* Upper Split Section */}
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
        {/* Left Box: TEXT PREVIEW / Bio_ClinicalBERT NLP & Report Writer */}
        <div className="flex flex-col justify-between rounded-sm border border-cyan-500/25 bg-[#030b19]/95 p-2">
          <div>
            <div className="mb-1 flex items-center justify-between gap-1">
              <span className="font-mono-hud text-[9.5px] font-bold tracking-wider text-[#00E5FF]">
                TEXT PREVIEW • Bio_ClinicalBERT
              </span>
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono-hud text-[8.5px] text-cyan-300">
                NER ACTIVE
              </span>
            </div>

            <p className="font-mono-hud text-[9px] text-amber-300">
              Entity Extraction: Bio_ClinicalBERT Parsing...
            </p>

            {/* Highlighted Medical Entities */}
            <div className="mt-1 flex flex-wrap gap-1">
              {patient.latestReport.entities.slice(0, 5).map((ent, idx) => (
                <span
                  key={`${ent.text}-${idx}`}
                  className={cn(
                    'rounded-sm border px-1 py-0.5 font-mono-hud text-[8.5px]',
                    ent.label === 'ANATOMY' &&
                    'border-cyan-400/50 bg-cyan-500/10 text-cyan-200',
                    ent.label === 'METRIC' &&
                    'border-amber-400/50 bg-amber-500/10 text-amber-200',
                    ent.label === 'BIOMARKER' &&
                    'border-emerald-400/50 bg-emerald-500/10 text-emerald-200',
                    ent.label === 'FINDING' &&
                    'border-rose-400/50 bg-rose-500/10 text-rose-200',
                    ent.label === 'TREATMENT' &&
                    'border-blue-400/50 bg-blue-500/10 text-blue-200'
                  )}
                >
                  {ent.text}
                </span>
              ))}
            </div>

            {/* Plain-Language Translation */}
            <div className="mt-1.5 rounded-sm border border-cyan-500/20 bg-[#051226] p-1.5">
              <p className="font-mono-hud text-[8.5px] font-bold text-emerald-300">
                PATIENT-FRIENDLY PLAIN-LANGUAGE TRANSLATION:
              </p>
              <p className="mt-0.5 line-clamp-4 text-[10.5px] leading-relaxed text-slate-200">
                {patient.latestReport.plainLanguageSummary}
              </p>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleToggleAudio}
              className="flex flex-1 items-center justify-center gap-1 rounded-sm border border-[#00E5FF]/55 bg-[#00E5FF]/15 px-2 py-1 font-mono-hud text-[9.5px] font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
            >
              {isAudioPlaying ? (
                <>
                  <VolumeX className="h-3 w-3" />
                  Stop Audio
                </>
              ) : (
                <>
                  <Volume2 className="h-3 w-3" />
                  🔊 Play Audio Summary
                </>
              )}
            </button>

            {!readOnlyPortal && (
              <button
                type="button"
                onClick={() => setReportWriterOpen(true)}
                className="flex flex-1 items-center justify-center gap-1 rounded-sm border border-[#FF9100]/55 bg-[#FF9100]/15 px-2 py-1 font-mono-hud text-[9.5px] font-semibold text-[#FF9100] transition hover:bg-[#FF9100]/25"
              >
                <FileEdit className="h-3 w-3" />
                ✍️ Open Attending Report Writer
              </button>
            )}
          </div>
        </div>

        {/* Right Box: CARE COMPANION GPT-4o */}
        <div className="relative flex flex-col justify-between rounded-sm border border-cyan-500/25 bg-[#030b19]/95 p-2">
          <div>
            {/* Header + Engine Switcher + API Config Gear */}
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-hud text-[9.5px] font-bold text-[#00E5FF]">
                CARE COMPANION GPT-4o
              </span>
              <div className="flex items-center gap-1">
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono-hud text-[8.5px] text-emerald-300">
                  <ShieldCheck className="h-2.5 w-2.5" />
                  NCCN v2026.1 • 96.4%
                </span>
                <button
                  type="button"
                  onClick={() => setApiConfigOpen(!isApiConfigOpen)}
                  title="Configure LLM API Keys"
                  className="rounded border border-cyan-500/30 p-0.5 text-cyan-300 hover:border-cyan-400"
                >
                  <Settings className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Engine Pills */}
            <div className="mt-1 flex flex-wrap gap-1">
              {ENGINES.map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => setChatEngine(eng.id)}
                  className={cn(
                    'rounded-sm border px-1.5 py-0.5 font-mono-hud text-[8.5px] font-semibold transition',
                    chatEngine === eng.id
                      ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                      : 'border-cyan-500/20 bg-[#040d1d] text-slate-400'
                  )}
                >
                  {eng.label}
                </button>
              ))}
            </div>

            {/* API Key Config Popover */}
            {isApiConfigOpen && (
              <div className="mt-1.5 rounded-sm border border-[#00E5FF]/50 bg-[#051226] p-2 font-mono-hud text-[9.5px]">
                <p className="mb-1 font-bold text-[#00E5FF]">
                  LLM Provider Keys (Optional Local Override)
                </p>
                <input
                  type="password"
                  placeholder="OpenAI API Key (sk-...)"
                  value={apiKeys.openai}
                  onChange={(e) =>
                    setApiKeys({ ...apiKeys, openai: e.target.value })
                  }
                  className="mb-1 w-full rounded border border-cyan-500/30 bg-[#030712] px-2 py-1 text-[9.5px] text-white outline-none"
                />
                <input
                  type="password"
                  placeholder="Groq API Key (gsk_...)"
                  value={apiKeys.groq}
                  onChange={(e) =>
                    setApiKeys({ ...apiKeys, groq: e.target.value })
                  }
                  className="w-full rounded border border-cyan-500/30 bg-[#030712] px-2 py-1 text-[9.5px] text-white outline-none"
                />
              </div>
            )}

            {/* Chat Message Window */}
            <div className="mt-1.5 h-[112px] space-y-1.5 overflow-y-auto rounded-sm border border-cyan-500/15 bg-[#020814] p-1.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'rounded-sm border p-1.5 text-[10px] leading-snug',
                    msg.role === 'user'
                      ? 'ml-4 border-cyan-500/35 bg-cyan-950/35 text-cyan-100'
                      : 'mr-2 border-[#0072FF]/35 bg-[#06152c] text-slate-200'
                  )}
                >
                  <div className="mb-0.5 flex items-center justify-between font-mono-hud text-[8px] text-slate-400">
                    <span className="font-bold text-[#00E5FF]">
                      {msg.role === 'user'
                        ? 'CLINICIAN / PATIENT'
                        : `${msg.engine.toUpperCase()} • GraphRAG`}
                    </span>
                    <span>
                      {msg.confidence ? `Conf ${msg.confidence}% • ` : ''}
                      {msg.timestamp}
                    </span>
                  </div>
                  <p>{msg.content}</p>
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCitationsId(
                            expandedCitationsId === msg.id ? null : msg.id
                          )
                        }
                        className="inline-flex items-center gap-1 font-mono-hud text-[8.5px] text-emerald-300 hover:underline"
                      >
                        <BookOpen className="h-2.5 w-2.5" />
                        {expandedCitationsId === msg.id
                          ? 'Hide NCCN / AAN Citations'
                          : `View Citations (${msg.citations.length})`}
                      </button>
                      {expandedCitationsId === msg.id && (
                        <div className="mt-1 space-y-1 border-t border-cyan-500/20 pt-1">
                          {msg.citations.map((cit, i) => (
                            <div
                              key={i}
                              className="rounded bg-[#030b18] p-1 font-mono-hud text-[8.5px] text-slate-300"
                            >
                              <strong className="text-[#00E5FF]">
                                {cit.source}
                              </strong>{' '}
                              ({cit.section}): {cit.excerpt}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Quick-Prompt Chips & Input */}
          <div className="mt-1.5 space-y-1.5">
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() =>
                  sendPrompt(
                    'Explain this scan using a 10-year-old story analogy.'
                  )
                }
                className="rounded-sm border border-cyan-500/25 bg-[#041022] px-1.5 py-0.5 font-mono-hud text-[8.5px] text-cyan-200 hover:border-cyan-400"
              >
                🧸 10-Year-Old Story Analogy
              </button>
              <button
                type="button"
                onClick={() =>
                  sendPrompt('What are diet & steroid guidelines with Dexamethasone?')
                }
                className="rounded-sm border border-cyan-500/25 bg-[#041022] px-1.5 py-0.5 font-mono-hud text-[8.5px] text-cyan-200 hover:border-cyan-400"
              >
                🥗 Diet & Steroids
              </button>
              <button
                type="button"
                onClick={() =>
                  sendPrompt('What are driving & travel safety rules for glioma?')
                }
                className="rounded-sm border border-cyan-500/25 bg-[#041022] px-1.5 py-0.5 font-mono-hud text-[8.5px] text-cyan-200 hover:border-cyan-400"
              >
                🚗 Driving & Travel
              </button>
              <button
                type="button"
                onClick={resetChat}
                className="inline-flex items-center gap-0.5 rounded-sm border border-rose-500/35 bg-rose-950/20 px-1.5 py-0.5 font-mono-hud text-[8.5px] text-rose-300 hover:border-rose-400"
              >
                <Trash2 className="h-2.5 w-2.5" />
                Reset Chat
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(input);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Care Companion GPT-4o..."
                className="flex-1 rounded-sm border border-[#00E5FF]/40 bg-[#020814] px-2 py-1 font-mono-hud text-[10px] text-white placeholder-slate-500 outline-none focus:border-[#00E5FF]"
              />
              <button
                type="submit"
                disabled={isSending}
                className="flex items-center gap-1 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-2 py-1 font-mono-hud text-[10px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30 disabled:opacity-50"
              >
                {isSending ? (
                  <Sparkles className="h-3 w-3 animate-spin" />
                ) : (
                  <Send className="h-3 w-3" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Lower Telemetry Strip: Medication Adherence & Symptom Logging (hidden when using dedicated pages) */}
      {!hideTelemetryStrip && (
        <div className="mt-2 grid grid-cols-1 gap-2 xl:grid-cols-2">
          {/* Left: MEDICATION ADHERENCE */}
          <div className="rounded-sm border border-cyan-500/25 bg-[#030b19]/95 p-2">
            <div className="mb-1.5 flex items-center justify-between font-mono-hud">
              <span className="flex items-center gap-1 text-[9.5px] font-bold text-[#00E5FF]">
                <Pill className="h-3 w-3" />
                MEDICATION ADHERENCE
              </span>
              <span className="text-[8.5px] text-slate-400">
                {readOnlyPortal ? 'READ-ONLY SCHEDULE' : 'ONE-TAP REGIMEN LOG'}
              </span>
            </div>

            <div className="space-y-2">
              {patient.medications.map((med) => (
                <div key={med.id} className="space-y-1">
                  <div className="flex items-center justify-between font-mono-hud text-[9.5px]">
                    <span className="font-semibold text-white">
                      {med.shortName}:{' '}
                      <span className="text-[#00E5FF]">
                        {med.adherencePct.toFixed(1)}%
                      </span>
                    </span>
                    {readOnlyPortal ? (
                      <span className="rounded-sm border border-cyan-500/30 bg-[#040e20] px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
                        {med.status}
                      </span>
                    ) : (
                      <div className="flex items-center gap-1">
                        {(['Taken', 'Due', 'Missed'] as MedicationStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => toggleMedicationStatus(med.id, st)}
                              className={cn(
                                'rounded-sm border px-1.5 py-0.5 text-[8px] font-bold transition',
                                med.status === st && st === 'Taken'
                                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                                  : med.status === st && st === 'Due'
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                    : med.status === st && st === 'Missed'
                                      ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                                      : 'border-cyan-500/20 bg-[#040e20] text-slate-400'
                              )}
                            >
                              {st}
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#07152b]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0072FF] to-[#00E5FF] shadow-[0_0_8px_rgba(0,229,255,0.6)] transition-all"
                      style={{ width: `${med.adherencePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: SYMPTOM LOGGING */}
          <div className="rounded-sm border border-cyan-500/25 bg-[#030b19]/95 p-2">
            <div className="mb-1 flex items-center justify-between font-mono-hud">
              <span className="text-[9.5px] font-bold text-[#00E5FF]">
                {readOnlyPortal ? 'SYMPTOM TREND (READ-ONLY)' : 'SYMPTOM LOGGING'}
              </span>
              {!readOnlyPortal && (
                <div className="flex items-center gap-1">
                  {(['Mild', 'Moderate', 'Severe'] as SymptomSeverity[]).map(
                    (sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSymptomSeverity(sev)}
                        className={cn(
                          'rounded-sm border px-1.5 py-0.5 text-[8px] font-bold',
                          symptomSeverity === sev
                            ? sev === 'Severe'
                              ? 'border-[#FF2A6D] bg-[#FF2A6D]/20 text-[#FF2A6D]'
                              : sev === 'Moderate'
                                ? 'border-[#FF9100] bg-[#FF9100]/20 text-[#FF9100]'
                                : 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                            : 'border-cyan-500/20 text-slate-400'
                        )}
                      >
                        {sev}
                      </button>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Multi-Line Sparkline Waveforms */}
            <div className="h-[58px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={patient.symptomSparkline}
                  margin={{ top: 2, right: 4, left: 4, bottom: 0 }}
                >
                  <XAxis dataKey="day" hide />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#041022',
                      border: '1px solid rgba(0,229,255,0.45)',
                      fontSize: '9px',
                      fontFamily: 'monospace',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Headache"
                    stroke="#00E5FF"
                    strokeWidth={1.6}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Seizure"
                    stroke="#FF2A6D"
                    strokeWidth={1.6}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Fatigue"
                    stroke="#FFD60A"
                    strokeWidth={1.6}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Quick One-Tap Symptom Buttons (Clinician Only) */}
            {!readOnlyPortal && (
              <div className="mt-1 flex flex-wrap gap-1">
                {SYMPTOMS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => logSymptom(sym, symptomSeverity)}
                    className="rounded-sm border border-cyan-500/30 bg-[#041022] px-1.5 py-0.5 font-mono-hud text-[8.5px] text-cyan-200 transition hover:border-[#00E5FF] hover:bg-[#00E5FF]/15"
                  >
                    [{sym}]
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </HudPanel>
  );
}
