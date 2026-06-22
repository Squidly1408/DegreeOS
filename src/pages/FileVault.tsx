import { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import {
  FolderOpen, Upload, Search, Grid, List, FileText, Image,
  Film, Code2, FileArchive, Download, Plus, Trash2, X
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCourses } from "@/hooks/useCourses";
import { useFiles } from "@/hooks/useFiles";
import { uploadFile, deleteFile } from "@/services/files.service";
import type { FileCategory, CourseFile } from "@/types";
import toast from "react-hot-toast";

const fadeUp = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

const categories: { id: FileCategory | "all"; label: string }[] = [
  { id: "all", label: "All Files" },
  { id: "weekly_slides", label: "Slides" },
  { id: "assignment", label: "Assignments" },
  { id: "feedback", label: "Feedback" },
  { id: "recording", label: "Recordings" },
  { id: "notes", label: "Notes" },
  { id: "lab", label: "Labs" },
  { id: "past_exam", label: "Past Exams" },
  { id: "misc", label: "Misc" },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const fileTypeIcon = (type: string) => {
  if (["jpg", "jpeg", "png", "gif", "webp"].includes(type)) return <Image size={16} />;
  if (["mp4", "mov", "avi", "mkv"].includes(type)) return <Film size={16} />;
  if (["js", "ts", "py", "java", "cpp", "c", "html", "css"].includes(type)) return <Code2 size={16} />;
  if (["zip", "tar", "gz", "rar"].includes(type)) return <FileArchive size={16} />;
  return <FileText size={16} />;
};

const fileTypeColor: Record<string, string> = {
  pdf: "#ec4899", docx: "#3b82f6", zip: "#f59e0b",
  mp4: "#8b5cf6", jpg: "#14b8a6", png: "#14b8a6",
  java: "#f97316", py: "#3b82f6", js: "#f59e0b", ts: "#3b82f6",
};

export function FileVaultPage() {
  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const { files, loading, refetch } = useFiles();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FileCategory | "all">("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<FileCategory>("misc");
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = files.filter(f => {
    const matchSearch = f.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === "all" || f.category === category;
    const matchCourse = courseFilter === "all" || f.courseId === courseFilter;
    return matchSearch && matchCat && matchCourse;
  });

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) { setPendingFile(file); setUploadModalOpen(true); }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) { setPendingFile(file); setUploadModalOpen(true); }
  }

  async function handleUpload() {
    if (!currentUser || !pendingFile) return;
    setUploading(true);
    setUploadProgress(0);
    try {
      await uploadFile(currentUser.uid, pendingFile, {
        courseId: uploadCourseId || undefined,
        category: uploadCategory,
      }, setUploadProgress);
      toast.success(`${pendingFile.name} uploaded!`);
      setUploadModalOpen(false);
      setPendingFile(null);
      await refetch();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }

  async function handleDelete(file: CourseFile & { storageUrl?: string }) {
    if (!currentUser || !confirm(`Delete ${file.name}?`)) return;
    try {
      await deleteFile(currentUser.uid, file.id, file.storageUrl || "");
      await refetch();
      toast.success("File deleted");
    } catch {
      toast.error("Failed to delete file");
    }
  }

  const totalSize = files.reduce((sum, f) => sum + (f.size || 0), 0);

  return (
    <div className="p-6 space-y-5 max-w-[1600px]">
      <motion.div {...fadeUp} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white/95">File Vault</h1>
          <p className="text-sm text-white/40 mt-0.5">{files.length} files · {formatFileSize(totalSize)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setViewMode("list")} className={cn("p-2 rounded-lg transition-colors", viewMode === "list" ? "bg-white/[0.08] text-white" : "text-white/40 hover:text-white/70")}>
            <List size={16} />
          </button>
          <button onClick={() => setViewMode("grid")} className={cn("p-2 rounded-lg transition-colors", viewMode === "grid" ? "bg-white/[0.08] text-white" : "text-white/40 hover:text-white/70")}>
            <Grid size={16} />
          </button>
          <Button size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload size={14} /> Upload
          </Button>
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div {...fadeUp} className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Input icon={<Search size={14} />} placeholder="Search files..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1 flex-wrap">
          {categories.map(c => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={cn("px-2.5 py-1 rounded-lg text-xs font-medium transition-colors", category === c.id ? "bg-indigo-500/20 text-indigo-300" : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]")}
            >
              {c.label}
            </button>
          ))}
        </div>
        {courses.length > 0 && (
          <select
            className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/60 text-xs focus:outline-none"
            value={courseFilter}
            onChange={e => setCourseFilter(e.target.value)}
          >
            <option value="all">All Courses</option>
            {courses.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
          </select>
        )}
      </motion.div>

      {/* Drop zone */}
      <motion.div {...fadeUp}>
        <div
          onDrop={handleDrop}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all",
            dragOver ? "border-indigo-500/60 bg-indigo-500/10" : "border-white/[0.08] hover:border-white/[0.14] hover:bg-white/[0.02]"
          )}
        >
          <Upload size={20} className="mx-auto text-white/20 mb-2" />
          <p className="text-sm text-white/40">Drop files here or click to upload</p>
          <p className="text-xs text-white/25 mt-1">PDF, images, code files, videos, archives</p>
        </div>
        <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
      </motion.div>

      {/* File list / grid */}
      {loading ? (
        <div className="text-center py-8"><div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <FolderOpen size={40} className="text-white/10 mx-auto mb-3" />
          <p className="text-white/40">{files.length === 0 ? "No files uploaded yet" : "No files match your search"}</p>
        </div>
      ) : viewMode === "list" ? (
        <motion.div {...fadeUp} className="space-y-1.5">
          {filtered.map(file => {
            const course = courses.find(c => c.id === file.courseId);
            const color = fileTypeColor[file.type] || "#6366f1";
            return (
              <div key={file.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.04] transition-colors group">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: color + "20", color }}>
                  {fileTypeIcon(file.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white/85 truncate">{file.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {course && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: course.color + "20", color: course.color }}>{course.code}</span>}
                    <span className="text-xs text-white/30">{formatFileSize(file.size)}</span>
                    <span className="text-xs text-white/30">{new Date(file.uploadedAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a href={file.url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg hover:bg-white/[0.08] text-white/40 hover:text-white/80 transition-colors" onClick={e => e.stopPropagation()}>
                    <Download size={14} />
                  </a>
                  <button onClick={() => handleDelete(file as any)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </motion.div>
      ) : (
        <motion.div {...fadeUp} className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {filtered.map(file => {
            const color = fileTypeColor[file.type] || "#6366f1";
            return (
              <Card key={file.id} className="p-3 group relative">
                <div className="w-10 h-10 rounded-xl mb-2 flex items-center justify-center" style={{ backgroundColor: color + "20", color }}>
                  {fileTypeIcon(file.type)}
                </div>
                <p className="text-xs font-medium text-white/85 truncate">{file.name}</p>
                <p className="text-[10px] text-white/35 mt-0.5">{formatFileSize(file.size)}</p>
                <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a href={file.url} target="_blank" rel="noreferrer" className="p-1 rounded hover:bg-white/[0.08] text-white/40 hover:text-white/80">
                    <Download size={12} />
                  </a>
                  <button onClick={() => handleDelete(file as any)} className="p-1 rounded hover:bg-red-500/10 text-white/30 hover:text-red-400">
                    <Trash2 size={12} />
                  </button>
                </div>
              </Card>
            );
          })}
        </motion.div>
      )}

      {/* Upload modal */}
      {uploadModalOpen && pendingFile && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass rounded-2xl p-6 w-full max-w-md border border-white/[0.08]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-white/90">Upload File</h3>
              <button onClick={() => { setUploadModalOpen(false); setPendingFile(null); }} className="text-white/30 hover:text-white/70"><X size={16} /></button>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] mb-4">
              <FileText size={18} className="text-indigo-400" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white/80 truncate">{pendingFile.name}</p>
                <p className="text-xs text-white/40">{formatFileSize(pendingFile.size)}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-white/50 mb-1 block">Category</label>
                <select
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                  value={uploadCategory}
                  onChange={e => setUploadCategory(e.target.value as FileCategory)}
                >
                  {categories.filter(c => c.id !== "all").map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-white/50 mb-1 block">Course (optional)</label>
                <select
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white/80 text-sm focus:outline-none"
                  value={uploadCourseId}
                  onChange={e => setUploadCourseId(e.target.value)}
                >
                  <option value="">No course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                </select>
              </div>
              {uploading && (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/50">Uploading...</span>
                    <span className="text-indigo-400">{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
              <Button className="w-full" onClick={handleUpload} disabled={uploading}>
                {uploading ? `Uploading ${uploadProgress}%...` : "Upload File"}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
