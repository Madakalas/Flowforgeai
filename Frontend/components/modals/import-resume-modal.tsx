'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, FileUp, FileText } from 'lucide-react';

interface ImportResumeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ImportResumeModal({ open, onOpenChange }: ImportResumeModalProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        setSelectedFile(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      setSelectedFile(files[0]);
    }
  };

  const handleImport = () => {
    if (selectedFile) {
      console.log('Importing file:', selectedFile.name);
      setSelectedFile(null);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import Resume</DialogTitle>
          <DialogDescription>
            Upload a PDF or DOCX file to import your existing resume. We'll parse
            it and help you edit it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Drag and Drop Area */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragActive
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50'
            }`}
          >
            {selectedFile ? (
              <div className="space-y-2">
                <FileText className="w-8 h-8 text-primary mx-auto" />
                <p className="text-sm font-medium text-foreground">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedFile(null)}
                  className="text-xs"
                >
                  Choose different file
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <FileUp className="w-8 h-8 text-muted-foreground mx-auto" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Drag and drop your resume here
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    or click to select a file
                  </p>
                </div>
              </div>
            )}
            <input
              type="file"
              accept=".pdf,.docx,.doc"
              onChange={handleFileChange}
              className="hidden"
              id="file-input"
            />
            <label htmlFor="file-input" className="cursor-pointer block">
              {!selectedFile && (
                <div className="absolute inset-0" />
              )}
            </label>
          </div>

          {/* File Input Button */}
          {!selectedFile && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => document.getElementById('file-input')?.click()}
            >
              <Upload className="w-4 h-4 mr-2" />
              Choose File
            </Button>
          )}

          {/* Supported Formats */}
          <p className="text-xs text-muted-foreground">
            Supported formats: PDF, DOCX, DOC (Phase 2: Parsing will extract your
            content)
          </p>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedFile(null);
                onOpenChange(false);
              }}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              disabled={!selectedFile}
              className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Import Resume
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
