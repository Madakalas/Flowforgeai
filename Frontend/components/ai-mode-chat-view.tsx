'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FileText, Plus, Send, ChevronDown, User, Bot, Loader2,
  Copy, Trash2, Pencil, RotateCw, X, CheckCircle2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { toastError, toastFileAttached } from '@/lib/toast-helpers';
import {
  chatWithHistory,
  fullAnalysis,
  getDocumentText,
  getGreeting,
  getJdSummary,
  getResumeReview,
  optimizeResume,
  uploadDocument,
  getConversationMessages,
  updateConversation,
} from '@/lib/api';

// ── ATS mode ──────────────────────────────────────────────────────────────────
export const ATS_MODE_STORAGE = 'ats_mode_choice';
export type AtsModeType = 'HONEST' | 'KEYWORD' | 'AGGRESSIVE';

function loadAtsMode(): AtsModeType {
  if (typeof window === 'undefined') return 'HONEST';
  try {
    const v = localStorage.getItem(ATS_MODE_STORAGE) as string | null;
    if (v === 'GAMING') return 'AGGRESSIVE';
    return v === 'KEYWORD' || v === 'AGGRESSIVE' ? v : 'HONEST';
  } catch { return 'HONEST'; }
}
function saveAtsMode(mode: AtsModeType) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(ATS_MODE_STORAGE, mode); } catch { /* ignore */ }
}
const ATS_MODE_SHORT: Record<AtsModeType, string> = {
  HONEST: 'Honest', KEYWORD: 'Keyword', AGGRESSIVE: 'Aggressive',
};

export type AnalysisMode = 'EMPTY' | 'JD_ONLY' | 'RESUME_ONLY' | 'BOTH';
export function getAnalysisMode(resumeText: string, jdText: string): AnalysisMode {
  const hasR = (resumeText || '').trim().length > 0;
  const hasJ = (jdText || '').trim().length > 0;
  if (hasR && hasJ) return 'BOTH';
  if (hasJ) return 'JD_ONLY';
  if (hasR) return 'RESUME_ONLY';
  return 'EMPTY';
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: { name: string; size: string }[];
  isMarkdown?: boolean;
}

interface PendingResumeRequest { resumeText: string; jdText: string; }

interface AIModeChatViewProps {
  threadId?: string;
  onThreadUpdated?: (threadId: string, updates: { title?: string; preview?: string }) => void;
}

export type AttachedFileKind = 'job_description' | 'resume';
export interface AttachedFile {
  id: string;
  kind: AttachedFileKind;
  name: string;
  size: string;
  charCount: number;
  text: string;
}

const STORAGE_KEY_PREFIX = 'aimode_thread_';
const MAX_UPLOAD_BYTES = 1024 * 1024;
const MAX_ATTACHED_FILES = 3;

function looksLikeJdText(text: string): boolean {
  if (text.length < 200) return false;
  return /job\s*description|key\s*responsibilities|required\s*skills|minimum\s*qualifications|basic\s*qualifications|preferred\s*qualifications|we\s*are\s*looking|what\s*you.ll\s*do|about\s*the\s*role/i.test(text);
}

function looksLikeResumeText(text: string): boolean {
  if (text.length < 200) return false;
  const signals = ['experience', 'education', 'skills', 'projects', 'summary', 'b.tech', 'bachelor', 'university', 'college', 'linkedin', 'github', 'objective'];
  return signals.filter((s) => text.toLowerCase().includes(s)).length >= 3;
}

function isConversationalMessage(text: string): boolean {
  const t = text.trim();
  if (t.length < 150) return true;
  if (!looksLikeJdText(text) && !looksLikeResumeText(text)) return true;
  return false;
}

function parseCandidateNameFromResume(text: string): string {
  const t = (text || '').trim();
  if (!t) return '';
  const firstLine = t.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
  const m = firstLine.match(/^Personal:\s*([^|\n]+?)(\s{2,}|\s\||$)/i);
  const candidate = (m?.[1] || firstLine)
    .replace(/\b(Summary|Skills|Experience|Projects|Education)\b:.*/i, '').trim();
  const words = candidate.split(/\s+/).filter(Boolean);
  return (words.length >= 2 && words.length <= 6 && candidate.length <= 60) ? candidate : '';
}

function loadStoredMessages(threadId: string): Message[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + threadId);
    if (!raw) return null;
    const data = JSON.parse(raw) as {
      messages: Array<{ id: string; role: string; content: string; timestamp: string; isMarkdown?: boolean }>;
    };
    return (data.messages || []).map((m) => ({
      id: m.id, role: m.role as 'user' | 'assistant',
      content: m.content, timestamp: new Date(m.timestamp), isMarkdown: m.isMarkdown,
    }));
  } catch { return null; }
}

function saveStoredMessages(threadId: string, messages: Message[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + threadId, JSON.stringify({
      messages: messages.map((m) => ({
        id: m.id, role: m.role, content: m.content,
        timestamp: m.timestamp.toISOString(), isMarkdown: m.isMarkdown,
      })),
    }));
  } catch { /* ignore */ }
}

// ─── Persist active artifacts per thread across page reloads ─────────────────
const ARTIFACT_KEY_PREFIX = 'aimode_artifacts_';

interface PersistedArtifacts {
  resumeText: string;
  resumeName: string;
  jdText: string;
  jdName: string;
}

function loadPersistedArtifacts(tid: string): PersistedArtifacts {
  if (typeof window === 'undefined') return { resumeText: '', resumeName: '', jdText: '', jdName: '' };
  try {
    const raw = localStorage.getItem(ARTIFACT_KEY_PREFIX + tid);
    if (!raw) return { resumeText: '', resumeName: '', jdText: '', jdName: '' };
    return JSON.parse(raw) as PersistedArtifacts;
  } catch { return { resumeText: '', resumeName: '', jdText: '', jdName: '' }; }
}

function savePersistedArtifacts(tid: string, artifacts: PersistedArtifacts) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(ARTIFACT_KEY_PREFIX + tid, JSON.stringify(artifacts)); } catch { /* ignore */ }
}

export function AIModeChatView({ threadId, onThreadUpdated }: AIModeChatViewProps) {
  const tid = threadId || '1';

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [atsMode, setAtsMode] = useState<AtsModeType>(() => loadAtsMode());
  const [showModeDropdown, setShowModeDropdown] = useState(false);
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const [pendingResume, setPendingResume] = useState<PendingResumeRequest | null>(null);

  // ── PERSISTENT ARTIFACT STATE ─────────────────────────────────────────────
  // These persist for the lifetime of the thread (across sends, across page reloads).
  // Cleared only when user explicitly removes them or starts a new thread.
  // THIS is the fix: not using attachedFiles for resume text — those clear on send.
  const [activeResumeText, setActiveResumeText] = useState('');
  const [activeResumeFileName, setActiveResumeFileName] = useState('');
  const [activeJdText, setActiveJdText] = useState('');
  const [activeJdFileName, setActiveJdFileName] = useState('');

  // Staging area: files attached to the CURRENT unsent message (displayed as pills)
  // These are added to activeResume/activeJd on send, then cleared from staging
  const [stagedFiles, setStagedFiles] = useState<AttachedFile[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const resumeFileInputRef = useRef<HTMLInputElement>(null);
  const uploadMenuRef = useRef<HTMLDivElement>(null);
  const modeDropdownRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingUploadTypeRef = useRef<'resume' | 'job_description'>('job_description');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── Auto-scroll ────────────────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // ── Load persisted artifacts when thread changes ───────────────────────────
  useEffect(() => {
    const a = loadPersistedArtifacts(tid);
    setActiveResumeText(a.resumeText);
    setActiveResumeFileName(a.resumeName);
    setActiveJdText(a.jdText);
    setActiveJdFileName(a.jdName);
    setStagedFiles([]);
    setInput('');
    setPendingResume(null);
  }, [tid]);

  // ── Save artifacts whenever they change ───────────────────────────────────
  useEffect(() => {
    savePersistedArtifacts(tid, {
      resumeText: activeResumeText,
      resumeName: activeResumeFileName,
      jdText: activeJdText,
      jdName: activeJdFileName,
    });
  }, [tid, activeResumeText, activeResumeFileName, activeJdText, activeJdFileName]);

  // ── Textarea resize ───────────────────────────────────────────────────────
  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 44), 280)}px`;
  };
  useEffect(() => { resizeTextarea(); }, [input]);

  // ── Load session messages ──────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const dbMsgs = await getConversationMessages(tid);
        if (!cancelled && dbMsgs?.length > 0) {
          setMessages(dbMsgs.map((m) => ({
            id: m.id, role: m.role as 'user' | 'assistant',
            content: m.content, timestamp: new Date(m.created_at * 1000),
            isMarkdown: m.role === 'assistant',
          })));
          return;
        }
      } catch { /* fall through */ }

      const stored = loadStoredMessages(tid);
      if (stored?.length) { if (!cancelled) setMessages(stored); return; }

      // Fresh thread: show greeting
      getGreeting()
        .then(({ reply }) => {
          if (!cancelled) setMessages([{
            id: '1', role: 'assistant', content: reply,
            timestamp: new Date(), isMarkdown: true,
          }]);
        })
        .catch(() => {
          if (!cancelled) setMessages([{
            id: '1', role: 'assistant',
            content: "👋 Hi! I'm **RAGA** — your Resume ATS Guidance Assistant.\n\nI can help you:\n• 📊 **ATS Score** — evaluate your resume vs a job description\n• ✏️ **Build Resume** — create one from scratch step by step\n• 🔧 **Optimize** — improve your existing resume\n• 🧠 **Interview Prep** — tailored questions and answers\n\n**To start:**\n• Upload your resume using **＋** → Resume\n• Upload a JD using **＋** → Job Description\n• Or paste resume / JD text directly in the chat\n• Say **\"I am a fresher\"** to build from scratch\n\nOnce you share documents, I'll analyze them automatically — no commands needed! 😊",
            timestamp: new Date(), isMarkdown: true,
          }]);
        });
    };
    load();
    return () => { cancelled = true; };
  }, [tid]);

  // ── Persist messages + update thread title ────────────────────────────────
  useEffect(() => {
    if (!messages.length) return;
    saveStoredMessages(tid, messages);
    const firstUser = messages.find((m) => m.role === 'user');
    if (firstUser && onThreadUpdated) {
      const title = firstUser.content.slice(0, 60) || 'New chat';
      onThreadUpdated(tid, { title, preview: firstUser.content.slice(0, 120) });
      updateConversation(tid, { title, preview: firstUser.content.slice(0, 120) }).catch(() => {});
    }
  }, [tid, messages]);

  // ── Close menus on outside click ──────────────────────────────────────────
  useEffect(() => {
    if (!showUploadMenu) return;
    const close = (e: MouseEvent) => {
      if (uploadMenuRef.current && !uploadMenuRef.current.contains(e.target as Node))
        setShowUploadMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [showUploadMenu]);

  useEffect(() => {
    if (!showModeDropdown) return;
    const close = (e: MouseEvent) => {
      if (modeDropdownRef.current && !modeDropdownRef.current.contains(e.target as Node))
        setShowModeDropdown(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [showModeDropdown]);

  const addMsg = (msg: Omit<Message, 'id' | 'timestamp'>) =>
    setMessages((prev) => [...prev, {
      ...msg, id: (Date.now() + Math.random()).toString(), timestamp: new Date(),
    }]);

  const handleCopyMessage = (content: string) => {
    if (navigator?.clipboard) navigator.clipboard.writeText(content);
  };

  const handleDeleteMessage = (messageId: string) => {
    setMessages((prev) => {
      const next = prev.filter((m) => m.id !== messageId);
      if (next.length) saveStoredMessages(tid, next);
      return next;
    });
  };

  const handleEditResend = (content: string) => {
    setInput(content);
    textareaRef.current?.focus();
  };

  const handleResend = (content: string) => {
    if (!content.trim() || isLoading) return;
    handleSendMessage(content.trim());
  };

  // ── MAIN SEND HANDLER ─────────────────────────────────────────────────────
  const handleSendMessage = async (contentOverride?: string) => {
    // Guard: contentOverride must be a string (never a MouseEvent)
    const rawContent = typeof contentOverride === 'string' ? contentOverride : undefined;

    // Promote staged files to active artifacts BEFORE computing effective texts
    // This is the key fix: staged files become persistent state immediately
    let currentResumeText = activeResumeText;
    let currentResumeFileName = activeResumeFileName;
    let currentJdText = activeJdText;
    let currentJdFileName = activeJdFileName;

    for (const f of stagedFiles) {
      if (f.kind === 'resume') {
        currentResumeText = f.text;
        currentResumeFileName = f.name;
      } else {
        currentJdText = f.text;
        currentJdFileName = f.name;
      }
    }

    // Now update state (will persist across future messages)
    if (currentResumeText !== activeResumeText) {
      setActiveResumeText(currentResumeText);
      setActiveResumeFileName(currentResumeFileName);
    }
    if (currentJdText !== activeJdText) {
      setActiveJdText(currentJdText);
      setActiveJdFileName(currentJdFileName);
    }

    const hasArtifacts = (currentResumeText || currentJdText).trim().length > 0;
    const userContent = (rawContent ?? input.trim()) || (hasArtifacts ? 'Analyze my documents.' : '');
    if ((!userContent && !hasArtifacts) || isLoading) return;

    // Build user message with attachment metadata
    const attachmentMeta = stagedFiles.map((f) => ({ name: f.name, size: f.size }));
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: userContent,
      timestamp: new Date(),
      attachments: attachmentMeta.length ? attachmentMeta : undefined,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    if (rawContent === undefined) setInput('');
    setStagedFiles([]); // clear staging pills — content is already in active state

    const candidateName = parseCandidateNameFromResume(currentResumeText) || undefined;

    // ── Pending resume: user confirmed "yes generate full resume" ─────────
    if (pendingResume &&
        (userContent.length < 120 ||
         /^\s*(yes|yeah|yep|ok|sure|generate|rewrite|do it|please)\s*$/i.test(userContent.trim()))) {
      const { resumeText: rText, jdText: jText } = pendingResume;
      setPendingResume(null);
      setIsLoading(true);
      try {
        const optimized = await optimizeResume(rText, jText);
        const sections = Array.isArray(optimized?.sections) ? optimized.sections : [];
        const lines: string[] = ['——— Your optimized resume ———', ''];
        sections.forEach((s: { section_name?: string; optimized_content?: string }) => {
          lines.push(`【 ${s.section_name || 'Section'} 】`);
          if (s.optimized_content) lines.push(s.optimized_content);
          lines.push('');
        });
        lines.push('Copy this into your resume editor or ask for changes.');
        addMsg({ role: 'assistant', content: lines.join('\n') });
      } catch (e) {
        console.error(e); toastError('Failed to generate full resume. Try again.');
      } finally { setIsLoading(false); }
      return;
    }

    // ── Detect what the user actually sent ───────────────────────────────
    const msgIsJd = looksLikeJdText(userContent);
    const msgIsResume = looksLikeResumeText(userContent) && !msgIsJd;

    // If user PASTED content, add it to active artifacts
    if (msgIsJd) {
      currentJdText = userContent;
      setActiveJdText(userContent);
      setActiveJdFileName('pasted JD');
    }
    if (msgIsResume && !currentResumeText) {
      currentResumeText = userContent;
      setActiveResumeText(userContent);
      setActiveResumeFileName('pasted resume');
    }

    const resumeForReq = currentResumeText.trim();
    const jdForReq = currentJdText.trim();
    const isConversational = isConversationalMessage(userContent);

    // ── ROUTE: Conversational → RAGA backend (with artifact context) ──────
    // Always pass resume + JD even for conversational messages so backend
    // has full context (user says "analyze it" with resume loaded = works)
    if (isConversational) {
      setIsLoading(true);
      try {
        const chatMsgs = newMessages.map((m) => ({ role: m.role, content: m.content }));
        const { answer } = await chatWithHistory(chatMsgs, tid, resumeForReq || undefined, jdForReq || undefined);
        addMsg({ role: 'assistant', content: answer, isMarkdown: true });
      } catch (e) {
        console.error(e); toastError('Failed to get reply. Try again.');
      } finally { setIsLoading(false); }
      return;
    }

    // ── ROUTE: Full analysis when both present ────────────────────────────
    const mode = getAnalysisMode(resumeForReq, jdForReq);

    if (mode === 'BOTH') {
      setIsLoading(true);
      try {
        const result = await fullAnalysis(resumeForReq, jdForReq, 'middle', candidateName, tid);
        addMsg({ role: 'assistant', content: result.markdown, isMarkdown: true });
        setPendingResume({ resumeText: resumeForReq, jdText: jdForReq });
      } catch (e) {
        console.error(e); toastError('Failed to analyze. Try again.');
      } finally { setIsLoading(false); }
      return;
    }

    // ── ROUTE: JD only → show summary + prompt for resume ────────────────
    if (mode === 'JD_ONLY' && jdForReq) {
      setIsLoading(true);
      try {
        const s = await getJdSummary(jdForReq);
        const parts = [
          "JD received ✅ Upload or paste your **resume** to get the full ATS score.\n\n",
          `**${s.role_title || 'Role'}**${s.company ? ` at ${s.company}` : ''}`,
          s.summary ? `\n\n${s.summary}` : '',
          s.responsibilities.length ? '\n\n**Responsibilities:**\n' + s.responsibilities.slice(0, 8).map((r) => '• ' + r).join('\n') : '',
          s.must_have_skills.length ? '\n\n**Must-have:** ' + s.must_have_skills.join(', ') : '',
          s.nice_to_have_skills.length ? '\n\n**Nice-to-have:** ' + s.nice_to_have_skills.join(', ') : '',
          s.keywords.length ? '\n\n**ATS Keywords:** ' + s.keywords.join(', ') : '',
          s.interview_questions.length ? '\n\n**Likely questions:**\n' + s.interview_questions.slice(0, 5).map((q, i) => `${i + 1}. ${q}`).join('\n') : '',
        ];
        addMsg({ role: 'assistant', content: parts.join(''), isMarkdown: true });
      } catch (e) {
        console.error(e); toastError('Failed to get JD summary. Try again.');
      } finally { setIsLoading(false); }
      return;
    }

    // ── ROUTE: Resume only → quick review + prompt for JD ────────────────
    if (mode === 'RESUME_ONLY' && resumeForReq) {
      setIsLoading(true);
      try {
        const review = await getResumeReview(resumeForReq);
        const intro = "Resume received ✅ Paste or upload a **job description** to get the full ATS score.\n\n";
        const bullets = [
          ...review.strengths.map((s) => '✔ ' + s),
          ...review.gaps.map((g) => '⚠ ' + g),
          review.top_fixes.length ? '**Top fixes:** ' + review.top_fixes.join('; ') : '',
          ...review.rewrites.slice(0, 3).map((r) => `**Before:** ${r.before}\n**After:** ${r.after}`),
        ].filter(Boolean);
        addMsg({ role: 'assistant', content: intro + bullets.join('\n\n'), isMarkdown: true });
      } catch (e) {
        console.error(e); toastError('Failed to get resume review. Try again.');
      } finally { setIsLoading(false); }
      return;
    }

    // ── FALLBACK: route through RAGA backend with context ─────────────────
    setIsLoading(true);
    try {
      const chatMsgs = newMessages.map((m) => ({ role: m.role, content: m.content }));
      const { answer } = await chatWithHistory(chatMsgs, tid, resumeForReq || undefined, jdForReq || undefined);
      addMsg({ role: 'assistant', content: answer, isMarkdown: true });
    } catch (e) {
      console.error(e); toastError('Failed to get reply. Try again.');
    } finally { setIsLoading(false); }
  };

  // ── FILE UPLOAD ───────────────────────────────────────────────────────────
  const addStagedFile = (entry: AttachedFile) => {
    setStagedFiles((prev) => {
      if (prev.length >= MAX_ATTACHED_FILES) {
        toastError(`Max ${MAX_ATTACHED_FILES} files at a time.`);
        return prev;
      }
      return [...prev, entry];
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      toastError(`File must be ≤ 1 MB. Yours is ${(file.size / (1024 * 1024)).toFixed(2)} MB.`);
      e.target.value = '';
      return;
    }
    const kind = pendingUploadTypeRef.current === 'resume' ? 'resume' : 'job_description';
    setShowUploadMenu(false);
    const sizeStr = `${(file.size / 1024).toFixed(1)} KB`;
    const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;

    const clearInputEl = () => {
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (resumeFileInputRef.current) resumeFileInputRef.current.value = '';
    };

    try {
      const result = await uploadDocument(file, kind);
      const text = result.extracted_text_preview || result.text || '';
      if (typeof text === 'string' && text.trim()) {
        addStagedFile({ id, kind, name: file.name, size: sizeStr, charCount: text.trim().length, text: text.trim() });
        toastFileAttached(`${kind === 'resume' ? 'Resume' : 'JD'}: ${file.name} — ready to send`);
      } else if (result.document_id) {
        const { text: t } = await getDocumentText(result.document_id);
        if (t?.trim()) {
          addStagedFile({ id, kind, name: file.name, size: sizeStr, charCount: t.trim().length, text: t.trim() });
          toastFileAttached(`${kind === 'resume' ? 'Resume' : 'JD'}: ${file.name} — ready to send`);
        } else {
          toastError('File uploaded but no text could be extracted. Try a different format.');
        }
      } else {
        toastError('File uploaded but text extraction failed. Try PDF or TXT.');
      }
    } catch (err) {
      console.error(err);
      toastError('Could not read text from the uploaded file.');
    } finally { clearInputEl(); }
  };

  const removeStagedFile = (id: string) => setStagedFiles((prev) => prev.filter((f) => f.id !== id));

  const clearActiveResume = () => {
    setActiveResumeText('');
    setActiveResumeFileName('');
    addMsg({ role: 'assistant', content: "Resume cleared. Upload or paste a new resume whenever you're ready.", isMarkdown: true });
  };

  const clearActiveJd = () => {
    setActiveJdText('');
    setActiveJdFileName('');
    addMsg({ role: 'assistant', content: "Job description cleared. Paste or upload a new JD whenever you're ready.", isMarkdown: true });
  };

  // ── UI ─────────────────────────────────────────────────────────────────────
  const hasActiveResume = activeResumeText.trim().length > 0;
  const hasActiveJd = activeJdText.trim().length > 0;

  return (
    <div className="flex flex-col h-full bg-background">

      {/* Active artifacts banner — shows what the backend currently knows about */}
      {(hasActiveResume || hasActiveJd) && (
        <div className="border-b border-border bg-muted/30 px-4 py-2 flex flex-wrap gap-2 items-center">
          <span className="text-xs text-muted-foreground font-medium mr-1">Active context:</span>
          {hasActiveResume && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 border border-green-500/30 text-green-700 dark:text-green-400 text-xs px-3 py-1">
              <CheckCircle2 className="w-3 h-3" />
              Resume: {activeResumeFileName || 'uploaded'}
              <button
                type="button"
                onClick={clearActiveResume}
                className="ml-1 hover:text-destructive"
                title="Remove resume"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {hasActiveJd && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-700 dark:text-blue-400 text-xs px-3 py-1">
              <CheckCircle2 className="w-3 h-3" />
              JD: {activeJdFileName || 'uploaded'}
              <button
                type="button"
                onClick={clearActiveJd}
                className="ml-1 hover:text-destructive"
                title="Remove JD"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`group/msg flex gap-3 ${message.role === 'user' ? 'justify-end flex-row-reverse' : 'justify-start'}`}
            >
              <div className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-muted border border-border/50">
                {message.role === 'user'
                  ? <User className="w-4 h-4 text-muted-foreground" />
                  : <Bot className="w-4 h-4 text-primary" />}
              </div>
              <div className={`flex flex-col gap-0.5 min-w-0 ${message.role === 'user' ? 'max-w-[85%]' : 'max-w-full'}`}>
                <div className={`px-4 py-3 rounded-2xl break-words ${
                  message.role === 'user'
                    ? 'bg-primary text-primary-foreground rounded-br-md rounded-tl-md'
                    : 'bg-muted/80 text-foreground rounded-bl-md rounded-tr-md border border-border/50 w-full'
                }`}>
                  {message.isMarkdown ? (
                    <div className="text-sm break-words [&_h2]:font-semibold [&_h2]:mt-3 [&_h2]:mb-1 [&_h3]:font-medium [&_h3]:mt-2 [&_h3]:mb-1 [&_p]:my-1 [&_ul]:my-2 [&_li]:my-0.5 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_strong]:font-semibold [&_pre]:overflow-x-auto [&_code]:break-all">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-sm whitespace-pre-line break-words">{message.content}</p>
                  )}
                  {message.attachments && (
                    <div className="mt-2 pt-2 border-t border-current/20 space-y-1">
                      {message.attachments.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs">
                          <FileText className="w-3 h-3" />
                          <span>{f.name}</span>
                          <span className="opacity-60">({f.size})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {/* Action buttons */}
                <div className={`flex items-center gap-1 px-1 opacity-0 group-hover/msg:opacity-100 transition-opacity ${message.role === 'user' ? 'justify-end flex-row-reverse' : 'justify-start'}`}>
                  {message.role === 'assistant' && <>
                    <button type="button" onClick={() => handleCopyMessage(message.content)}
                      className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Copy">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => handleDeleteMessage(message.id)}
                      className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>}
                  {message.role === 'user' && <>
                    <button type="button" onClick={() => handleEditResend(message.content)}
                      className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => handleResend(message.content)}
                      className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Resend">
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </>}
                </div>
                <p className="text-xs text-muted-foreground px-1" suppressHydrationWarning>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-muted border border-border/50">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="px-4 py-3 rounded-2xl rounded-bl-md rounded-tr-md bg-muted/80 border border-border/50 flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span className="text-sm">Thinking…</span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="max-w-3xl mx-auto p-4">

          {/* Staged file pills (unsent) */}
          {stagedFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {stagedFiles.map((f) => (
                <div key={f.id} className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-sm">
                  <FileText className="w-4 h-4 shrink-0 text-muted-foreground" />
                  <span className="font-medium truncate max-w-[14rem]">
                    {f.kind === 'resume' ? '📄 Resume' : '📋 JD'}: {f.name}
                  </span>
                  <span className="text-xs text-muted-foreground">({f.charCount.toLocaleString()} chars)</span>
                  <button type="button" onClick={() => removeStagedFile(f.id)}
                    className="ml-0.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" title="Remove">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-0 bg-background border border-input rounded-[1.75rem] shadow-sm focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent min-h-[52px] relative">
            <input type="file" ref={fileInputRef} onChange={handleFileSelect}
              accept=".pdf,.doc,.docx,.txt" className="hidden" />
            <input type="file" ref={resumeFileInputRef} onChange={handleFileSelect}
              accept=".pdf,.doc,.docx,.txt" className="hidden" />

            {/* Upload button */}
            <div className="relative" ref={uploadMenuRef}>
              <button type="button" onClick={() => setShowUploadMenu((v) => !v)}
                className="flex items-center justify-center w-12 h-12 shrink-0 text-muted-foreground hover:text-foreground rounded-l-[1.75rem] transition-colors"
                title="Upload file">
                <Plus className="w-5 h-5" strokeWidth={2} />
              </button>
              {showUploadMenu && (
                <div className="absolute bottom-full left-0 mb-1 z-50 w-56 rounded-xl border border-border bg-card shadow-xl p-2 space-y-1">
                  <button type="button"
                    onClick={() => { pendingUploadTypeRef.current = 'job_description'; setShowUploadMenu(false); fileInputRef.current?.click(); }}
                    className="w-full rounded-lg border border-border bg-muted/50 hover:bg-muted px-3 py-2 text-sm flex items-center gap-2 font-medium">
                    <FileText className="w-4 h-4 shrink-0" />
                    Upload Job Description
                  </button>
                  <button type="button"
                    onClick={() => { pendingUploadTypeRef.current = 'resume'; setShowUploadMenu(false); resumeFileInputRef.current?.click(); }}
                    className="w-full rounded-lg border border-border bg-muted/50 hover:bg-muted px-3 py-2 text-sm flex items-center gap-2 font-medium">
                    <FileText className="w-4 h-4 shrink-0" />
                    Upload Resume
                  </button>
                </div>
              )}
            </div>

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); resizeTextarea(); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); }
              }}
              placeholder={
                hasActiveResume && hasActiveJd
                  ? 'Ask about your resume and JD, or type a question…'
                  : hasActiveResume
                  ? 'Resume loaded ✅ — paste or upload a JD to get ATS score, or ask anything…'
                  : hasActiveJd
                  ? 'JD loaded ✅ — paste or upload your resume to get ATS score, or ask anything…'
                  : 'Type a message, or paste / upload your resume and job description…'
              }
              className="flex-1 min-h-[44px] max-h-[280px] py-3 px-2 border-0 bg-transparent resize-none focus:outline-none text-base placeholder:text-muted-foreground overflow-hidden"
              rows={1}
              style={{ height: 44 }}
            />

            {/* Mode dropdown */}
            <div className="relative shrink-0 mr-1 mb-1.5" ref={modeDropdownRef}>
              <button type="button" onClick={() => setShowModeDropdown((v) => !v)}
                className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium bg-muted/60 hover:bg-muted text-foreground border border-border/50 min-w-[5rem]"
                title="ATS Mode">
                <span>{ATS_MODE_SHORT[atsMode]}</span>
                <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
              </button>
              {showModeDropdown && (
                <>
                  <div className="fixed inset-0 z-40" aria-hidden onClick={() => setShowModeDropdown(false)} />
                  <div className="absolute right-0 bottom-full mb-1 z-50 min-w-[8rem] rounded-xl border border-border bg-card shadow-xl py-1">
                    {(['HONEST', 'KEYWORD', 'AGGRESSIVE'] as const).map((m) => (
                      <button key={m} type="button"
                        onClick={() => { saveAtsMode(m); setAtsMode(m); setShowModeDropdown(false); }}
                        className={`w-full text-left px-3 py-2 text-sm ${atsMode === m ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-muted/60 text-foreground'}`}>
                        {ATS_MODE_SHORT[m]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Send — always uses arrow function, never passes event */}
            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={(!input.trim() && !stagedFiles.length && !hasActiveResume && !hasActiveJd) || isLoading}
              className="flex items-center justify-center w-10 h-10 shrink-0 mr-2 mb-1.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-colors"
              title="Send"
            >
              <Send className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
