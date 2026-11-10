'use client';

import { MoreVertical, Copy, Trash2, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useState } from 'react';
import Link from 'next/link';

interface ResumeCardProps {
  id: string;
  name: string;
  role: string;
  lastUpdated: string;
  progress: { completed: number; total: number };
}

export default function ResumeCard({ id, name, role, lastUpdated, progress }: ResumeCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const progressPercent = (progress.completed / progress.total) * 100;

  return (
    <div
      className="group bg-card border border-border rounded-xl p-5 hover:shadow-lg transition-all duration-200 cursor-pointer"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Header with actions */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-base font-semibold text-foreground line-clamp-2">{name}</h3>
          <p className="text-xs text-muted-foreground mt-1">{lastUpdated}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="p-2 hover:bg-muted rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
              <MoreVertical className="w-4 h-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="cursor-pointer">
              <Edit2 className="w-4 h-4 mr-2" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer">
              <Copy className="w-4 h-4 mr-2" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer text-destructive">
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Role Tag */}
      <div className="mb-4">
        <span className="inline-block px-2.5 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full">
          {role}
        </span>
      </div>

      {/* Progress indicator */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-muted-foreground">Progress</p>
          <p className="text-xs font-semibold text-foreground">
            {progress.completed}/{progress.total}
          </p>
        </div>
        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Action button */}
      <Link href={`/editor/${id}`}>
        <Button
          className={`w-full h-10 transition-all duration-200 ${
            isHovered
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground hover:bg-muted'
          }`}
        >
          Open
        </Button>
      </Link>
    </div>
  );
}
