'use client';

import { useState } from 'react';
import Sidebar from '@/components/sidebar';
import { BackButton } from '@/components/back-button';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Download, Eye, Trash2, RotateCcw } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import ResumePreview from '@/components/resume-preview';
import { toastSectionAdded } from '@/lib/toast-helpers';

interface ExportRecord {
  id: string;
  resumeName: string;
  versionName: string;
  timestamp: Date;
  format: string;
}

export default function ExportPage() {
  const store = useStore();
  const [selectedResumeId, setSelectedResumeId] = useState(store.resumes[0]?.id || '');
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [atsSafeMode, setAtsSafeMode] = useState(false);
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);

  const selectedResume = store.resumes.find((r) => r.id === selectedResumeId);
  const versions = selectedResumeId ? store.getResumeVersions(selectedResumeId) : [];
  const selectedVersion = selectedVersionId ? versions.find((v) => v.id === selectedVersionId) : null;

  if (!selectedVersionId && versions.length > 0) {
    setSelectedVersionId(versions[0].id);
  }

  const handleExport = async (format: 'pdf' | 'docx' = 'pdf') => {
    if (!selectedVersion || !selectedResumeId) return;
    setIsExporting(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsExporting(false);

    // Add to store export history
    const fileName = `${selectedResume?.name}-${format.toUpperCase()}.${format === 'pdf' ? 'pdf' : 'docx'}`;
    store.addExportRecord(selectedResumeId, selectedVersionId, format, fileName);
    
    toastSectionAdded('Resume exported successfully');
  };

  const handleDeleteExport = (id: string) => {
    setExportHistory(exportHistory.filter((item) => item.id !== id));
  };

  return (
    <div className="flex h-screen bg-background">
      <div className="w-64 border-r border-border bg-sidebar">
        <Sidebar />
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-border bg-card">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-6">
            <BackButton breadcrumb="Dashboard" />
            <h1 className="text-3xl font-bold text-foreground">Export Center</h1>
            <p className="text-sm text-muted-foreground mt-1">Generate PDF exports with ATS optimization</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 overflow-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-8">
            <div className="border rounded-lg p-6 space-y-4">
              <h2 className="text-lg font-semibold">Export Settings</h2>

              <div>
                <Label className="text-sm mb-2 block">Select Resume</Label>
                <Select value={selectedResumeId} onValueChange={setSelectedResumeId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {store.resumes.map((resume) => (
                      <SelectItem key={resume.id} value={resume.id}>
                        {resume.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm mb-2 block">Select Version</Label>
                <Select value={selectedVersionId} onValueChange={setSelectedVersionId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {versions.map((version) => (
                      <SelectItem key={version.id} value={version.id}>
                        {version.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-3 bg-muted rounded">
                <Label htmlFor="ats-safe" className="text-sm cursor-pointer">
                  ATS Safe Mode
                </Label>
                <Switch
                  id="ats-safe"
                  checked={atsSafeMode}
                  onCheckedChange={setAtsSafeMode}
                />
              </div>

              <Button
                onClick={() => handleExport()}
                disabled={!selectedVersion || isExporting}
                className="w-full"
                size="lg"
              >
                <Download className="w-4 h-4 mr-2" />
                {isExporting ? 'Exporting...' : 'Export as PDF'}
              </Button>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <div className="bg-muted p-4 border-b">
                <h3 className="font-semibold text-sm">Export History</h3>
              </div>
              {exportHistory.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  No exports yet. Export your resume above to see history.
                </div>
              ) : (
                <div className="divide-y">
                  {exportHistory.map((record) => (
                    <div key={record.id} className="p-4 flex items-center justify-between hover:bg-muted/50">
                      <div>
                        <p className="font-medium text-sm">{record.resumeName}</p>
                        <p className="text-xs text-muted-foreground">{record.versionName}</p>
                        <p className="text-xs text-muted-foreground">
                          {record.timestamp.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" disabled>
                          <RotateCcw className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteExport(record.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 border rounded-lg p-4 h-fit">
            {selectedVersion ? (
              <div className="overflow-hidden">
                <ResumePreview version={selectedVersion} />
              </div>
            ) : (
              <div className="text-center text-muted-foreground text-sm py-8">
                Select a version to see preview
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
