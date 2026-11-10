'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/sidebar';
import { BackButton } from '@/components/back-button';
import { Button } from '@/components/ui/button';
import { LayoutGrid, LayoutList, Plus, Upload, MoreVertical, Edit2, Trash2, Copy } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useStore } from '@/lib/store';
import { toastSectionDeleted, toastSectionAdded } from '@/lib/toast-helpers';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CreateResumeModal } from '@/components/modals/create-resume-modal';

export default function MyResumesPage() {
  const router = useRouter();
  const store = useStore();
  const resumes = store.resumes;
  
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string }>({ open: false, id: '' });

  const handleOpen = (resumeId: string) => {
    router.push(`/editor/${resumeId}`);
  };

  const handleCreateResume = (data: { name: string; role: string }) => {
    const resumeId = store.createResume({ name: data.name, role: data.role });
    if (resumeId) {
      toastSectionAdded('Resume created');
      router.push(`/editor/${resumeId}`);
    }
  };

  const handleDuplicate = (resumeId: string) => {
    store.duplicateResume(resumeId);
    toastSectionAdded('Resume duplicated');
  };

  const handleDelete = (resumeId: string) => {
    store.deleteResume(resumeId);
    toastSectionDeleted('Resume deleted');
    setDeleteConfirm({ open: false, id: '' });
  };

  const handleCreateVersion = (resumeId: string) => {
    const versions = store.getResumeVersions(resumeId);
    if (versions.length > 0) {
      store.duplicateVersion(resumeId, versions[0].id);
      toastSectionAdded('Version created');
    }
  };

  return (
    <div className="flex h-screen bg-background">
      <div className="w-64 border-r border-border bg-sidebar">
        <Sidebar />
      </div>
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto p-4 md:p-8">
            <BackButton breadcrumb="Dashboard" />

            <div className="mb-8">
              <h1 className="text-3xl font-bold text-foreground mb-2">My Resumes</h1>
              <p className="text-muted-foreground">
                Manage your resumes, create new versions, and export to employers.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <Button
                onClick={() => setIsCreateOpen(true)}
                className="flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create New Resume
              </Button>
              <div className="ml-auto flex gap-2">
                <Button
                  variant={viewMode === 'table' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('table')}
                >
                  <LayoutList className="w-4 h-4" />
                </Button>
                <Button
                  variant={viewMode === 'grid' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {viewMode === 'table' ? (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-muted border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Role</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Versions</th>
                      <th className="px-4 py-3 text-left text-sm font-medium">Updated</th>
                      <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumes.map((resume) => {
                      const versionCount = store.getResumeVersions(resume.id).length;
                      return (
                        <tr key={resume.id} className="border-b hover:bg-muted/50">
                          <td className="px-4 py-3 text-sm font-medium">{resume.name}</td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">{resume.role}</td>
                          <td className="px-4 py-3 text-sm">
                            <button
                              onClick={() => router.push(`/versions/${resume.id}`)}
                              className="text-primary hover:underline"
                            >
                              {versionCount}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-sm text-muted-foreground">
                            {new Date(resume.updatedAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleOpen(resume.id)}>
                                  <span>Open</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDuplicate(resume.id)}>
                                  <Copy className="w-4 h-4 mr-2" />
                                  <span>Duplicate</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleCreateVersion(resume.id)}>
                                  <Plus className="w-4 h-4 mr-2" />
                                  <span>Create Version</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => setDeleteConfirm({ open: true, id: resume.id })}
                                  className="text-destructive"
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  <span>Delete</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {resumes.map((resume) => {
                  const versionCount = store.getResumeVersions(resume.id).length;
                  return (
                    <div key={resume.id} className="border rounded-lg p-4 hover:bg-muted/50 transition">
                      <h3 className="font-semibold mb-1">{resume.name}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{resume.role}</p>
                      <p className="text-xs text-muted-foreground mb-4">
                        {versionCount} version{versionCount !== 1 ? 's' : ''}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => handleOpen(resume.id)}
                        >
                          Open
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleDuplicate(resume.id)}>
                              <Copy className="w-4 h-4 mr-2" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleCreateVersion(resume.id)}>
                              <Plus className="w-4 h-4 mr-2" />
                              Create Version
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDeleteConfirm({ open: true, id: resume.id })}
                              className="text-destructive"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <AlertDialog open={deleteConfirm.open} onOpenChange={(open) => setDeleteConfirm({ ...deleteConfirm, open })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Resume</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the resume and all its versions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-2 justify-end">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleDelete(deleteConfirm.id)}>
              Delete
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <CreateResumeModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreateResume={handleCreateResume}
      />
    </div>
  );
}
