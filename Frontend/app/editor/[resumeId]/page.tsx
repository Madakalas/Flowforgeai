'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { useEscapeBack } from '@/hooks/use-escape-back';
import { Button } from '@/components/ui/button';
import { Download, Copy, ChevronLeft, LayoutGrid, Pen, Sliders } from 'lucide-react';
import ResumePreview from '@/components/resume-preview';
import DesignTab from '@/components/editor-tabs/design-tab';
import ContentTab from '@/components/editor-tabs/content-tab';
import SectionsTab from '@/components/editor-tabs/sections-tab';

type Tab = 'content' | 'customization' | 'sections';

export default function EditorPage(props: { params: Promise<{ resumeId: string }> }) {
  const router = useRouter();
  const store = useStore();
  const { resumeId } = use(props.params);

  const [activeTab, setActiveTab] = useState<Tab>('content');
  const [previewWidth, setPreviewWidth] = useState(55);
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);

  const resume = store.resumes.find(r => r.id === resumeId);
  const versions = resume ? store.getResumeVersions(resume.id) : [];
  const version = versions[0];

  useEffect(() => {
    if (!mounted && resumeId && resume) {
      store.selectResume(resumeId);
      if (versions.length > 0) store.selectVersion(versions[0].id);
      setMounted(true);
    }
  }, [resumeId, mounted]);

  useEscapeBack(() => router.back());

  useEffect(() => {
    if (!isDragging) return;
    const handleMouseMove = (e: MouseEvent) => {
      const r = Math.min(Math.max((window.innerWidth - e.clientX) / window.innerWidth * 100, 25), 72);
      setPreviewWidth(r);
    };
    const handleMouseUp = () => setIsDragging(false);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => { document.removeEventListener('mousemove', handleMouseMove); document.removeEventListener('mouseup', handleMouseUp); };
  }, [isDragging]);

  if (!resume || !version) return <div className="p-8 text-gray-500">Loading...</div>;

  const atsSafe = version.settings.atsSafeMode;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'content', label: 'Content', icon: <Pen className="w-4 h-4" /> },
    { id: 'customization', label: 'Customization', icon: <Sliders className="w-4 h-4" /> },
    { id: 'sections', label: 'Sections', icon: <LayoutGrid className="w-4 h-4" /> },
  ];

  return (
    <div className="h-screen flex flex-col bg-[#f0ede8] overflow-hidden">
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-5 py-3 bg-white border-b shadow-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="flex items-center gap-1 text-gray-500 hover:text-gray-800 transition-colors text-sm">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          <span className="text-gray-300">|</span>
          <h2 className="font-semibold text-gray-900">{resume.name}</h2>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{version.name}</span>
        </div>
        <div className="flex gap-2 items-center">
          <button
            onClick={() => store.toggleAtsSafeMode(version.id)}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all border ${atsSafe ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-emerald-50 border-emerald-300 text-emerald-700'}`}
          >
            {atsSafe ? '🔒 ATS Safe ON' : '🎨 Design ON'}
          </button>
          <Button variant="outline" size="sm" onClick={() => store.duplicateVersion(resumeId, version.id)}>
            <Copy className="w-3.5 h-3.5 mr-1" /> Duplicate
          </Button>
          <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-white" onClick={() => store.addExportRecord(resumeId, version.id, 'pdf', `${resume.name}.pdf`)}>
            <Download className="w-3.5 h-3.5 mr-1" /> Export PDF
          </Button>
        </div>
      </div>

      {/* ── Main area ────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* ── Left panel ─────────────────────────────────────────────── */}
        <div style={{ width: `${100 - previewWidth}%` }} className="flex flex-col overflow-hidden bg-[#f0ede8]">
          {/* Tab switcher */}
          <div className="flex gap-0 px-4 pt-4 pb-0 flex-shrink-0">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-all border-b-2 ${
                  activeTab === tab.id
                    ? 'bg-white text-violet-700 border-violet-600 shadow-sm'
                    : 'bg-white/50 text-gray-500 border-transparent hover:bg-white/80 hover:text-gray-700'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto bg-white rounded-b-none border-t border-gray-100 shadow-sm">
            <div className="p-5">
              {activeTab === 'content' && <ContentTab versionId={version.id} />}
              {activeTab === 'customization' && <DesignTab versionId={version.id} />}
              {activeTab === 'sections' && <SectionsTab versionId={version.id} />}
            </div>
          </div>
        </div>

        {/* ── Resize handle ───────────────────────────────────────────── */}
        <div
          onMouseDown={() => setIsDragging(true)}
          className="w-1.5 bg-gray-200 hover:bg-violet-400 cursor-col-resize transition-colors flex-shrink-0 active:bg-violet-500"
          title="Drag to resize"
        />

        {/* ── Right preview panel ──────────────────────────────────────── */}
        <div style={{ width: `${previewWidth}%` }} className="flex flex-col overflow-hidden bg-[#e8e5e0]">
          {/* Preview header */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#e0ddd8] border-b border-[#ccc9c4] flex-shrink-0">
            <span className="text-sm font-medium text-gray-600">
              {version.settings.paperSize} Preview
            </span>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>📄</span>
              <span>{version.settings.fontSize}pt · Line {version.settings.lineHeight}</span>
            </div>
          </div>

          {/* Paper view */}
          <div className="flex-1 overflow-auto p-6 flex flex-col items-center">
            <div style={{ transform: 'scale(0.78)', transformOrigin: 'top center', marginBottom: -100 }}>
              <ResumePreview version={version} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
