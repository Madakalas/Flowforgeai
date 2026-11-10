'use client';

import { useState } from 'react';
import Sidebar from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BackButton } from '@/components/back-button';
import { CheckCircle } from 'lucide-react';
import { useStore } from '@/lib/store';
import { ResumePreview } from '@/components/resume-preview';
import { toastSettingsUpdated } from '@/lib/toast-helpers';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface Template {
  id: string;
  name: string;
  description: string;
  tags: string[];
  pros: string[];
  cons: string[];
  atsScore: number;
}

const templates: Template[] = [
  {
    id: 'ATS Clean',
    name: 'ATS Clean',
    description: 'Optimized for maximum ATS parsing. Single column, minimal formatting.',
    tags: ['ATS', 'Minimal'],
    atsScore: 99,
    pros: ['99% ATS pass rate', 'Single column', 'Perfect for corporate'],
    cons: ['Less visual appeal'],
  },
  {
    id: 'Minimal Modern',
    name: 'Minimal Modern',
    description: 'Clean and contemporary with subtle design elements.',
    tags: ['Modern', 'Balanced'],
    atsScore: 95,
    pros: ['95% ATS pass rate', 'Balanced design', 'Great for tech'],
    cons: ['Some ATS may skip colors'],
  },
];

export default function TemplatesPage() {
  const store = useStore();
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');

  const selectedResume = selectedResumeId ? store.resumes.find((r) => r.id === selectedResumeId) : null;
  const versions = selectedResumeId ? store.getResumeVersions(selectedResumeId) : [];
  const selectedVersion = selectedVersionId ? versions.find((v) => v.id === selectedVersionId) : null;

  const handleUseTemplate = (template: Template) => {
    setSelectedTemplate(template);
    setShowApplyModal(true);
  };

  const handleApplyTemplate = () => {
    if (selectedVersion && selectedTemplate) {
      store.updateSettings(selectedVersion.id, { template: selectedTemplate.id as 'ATS Clean' | 'Minimal Modern' });
      toastSettingsUpdated();
      setShowApplyModal(false);
      setSelectedTemplate(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <div className="w-64 border-r border-border bg-sidebar hidden md:block">
        <Sidebar />
      </div>
      <div className="flex-1 flex flex-col overflow-auto">
        <div className="bg-primary/10 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
              <p className="text-sm font-medium text-foreground">
                All templates are optimized for ATS readability.
              </p>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <BackButton breadcrumb="Dashboard" />
            
            <div className="mb-12 mt-6">
              <h1 className="text-4xl font-bold text-foreground mb-3">Choose Your Resume Template</h1>
              <p className="text-lg text-muted-foreground">
                Select from professionally designed templates optimized for ATS systems.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {templates.map((template) => (
                <div key={template.id} className="border rounded-lg p-6 hover:shadow-md transition">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-lg">{template.name}</h3>
                      <p className="text-sm text-muted-foreground">{template.description}</p>
                    </div>
                    <Badge variant="secondary" className="whitespace-nowrap">
                      {template.atsScore}% ATS
                    </Badge>
                  </div>

                  <div className="flex gap-3 mb-4">
                    {template.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>

                  <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-green-600 dark:text-green-400 mb-1">Pros</p>
                      <ul className="space-y-1">
                        {template.pros.map((pro, i) => (
                          <li key={i} className="text-muted-foreground">
                            • {pro}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-600 dark:text-amber-400 mb-1">Cons</p>
                      <ul className="space-y-1">
                        {template.cons.map((con, i) => (
                          <li key={i} className="text-muted-foreground">
                            • {con}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <Button onClick={() => handleUseTemplate(template)} className="w-full">
                    Use This Template
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Dialog open={showApplyModal} onOpenChange={setShowApplyModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Apply {selectedTemplate?.name} Template</DialogTitle>
            <DialogDescription>
              Select the resume and version to apply this template.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label className="text-sm mb-2 block">Select Resume</Label>
              <Select value={selectedResumeId} onValueChange={setSelectedResumeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a resume..." />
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

            {selectedResumeId && versions.length > 0 && (
              <div>
                <Label className="text-sm mb-2 block">Select Version</Label>
                <Select value={selectedVersionId} onValueChange={setSelectedVersionId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a version..." />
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
            )}

            {selectedVersion && (
              <div className="border rounded p-4 max-h-64 overflow-auto bg-muted/30">
                <ResumePreview version={selectedVersion} />
              </div>
            )}

            <Button
              onClick={handleApplyTemplate}
              disabled={!selectedVersion}
              className="w-full"
              size="lg"
            >
              Apply Template
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
