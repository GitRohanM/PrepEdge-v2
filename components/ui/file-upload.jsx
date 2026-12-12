"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import {
  UploadCloud,
  File as FileIcon,
  Trash2,
  Loader,
  CheckCircle,
} from "lucide-react";

/**
 * FileUpload — Premium drag-and-drop file uploader with animated progress.
 *
 * Props:
 *   accept   — file accept string (default: ".pdf,.txt")
 *   multiple — allow multiple files (default: false)
 *   onFileSelect(file)  — callback when a single valid file is selected
 *   onFilesChange(files) — callback with all current files array
 *   maxFiles — max files allowed (default: 1)
 *   label    — drop zone heading text
 *   sublabel — drop zone subtitle text
 */
export default function FileUpload({
  accept = ".pdf,.txt",
  multiple = false,
  onFileSelect,
  onFilesChange,
  maxFiles = 1,
  label,
  sublabel,
}) {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = (fileList) => {
    const incoming = Array.from(fileList);
    const newFiles = incoming.slice(0, maxFiles - files.length).map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      preview: URL.createObjectURL(file),
      progress: 0,
      name: file.name,
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
      file,
    }));

    if (!newFiles.length) return;

    const updated = multiple ? [...files, ...newFiles] : newFiles;
    setFiles(updated);
    newFiles.forEach((f) => simulateUpload(f.id, updated));

    // Fire the single-file callback for backward compat with the resume page
    if (onFileSelect && newFiles[0]) {
      onFileSelect(newFiles[0].file);
    }
  };

  const simulateUpload = (id, currentFiles) => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 20 + 5;
      setFiles((prev) => {
        const next = prev.map((f) =>
          f.id === id ? { ...f, progress: Math.min(progress, 100) } : f,
        );
        if (onFilesChange) onFilesChange(next);
        return next;
      });
      if (progress >= 100) {
        clearInterval(interval);
        if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(50);
      }
    }, 250);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onSelect = (e) => {
    if (e.target.files) handleFiles(e.target.files);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (onFilesChange) onFilesChange(next);
      if (next.length === 0 && onFileSelect) onFileSelect(null);
      return next;
    });
  };

  const clearAll = () => {
    setFiles([]);
    if (onFilesChange) onFilesChange([]);
    if (onFileSelect) onFileSelect(null);
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  return (
    <div className="w-full">
      {/* Drop zone */}
      <motion.div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        initial={false}
        animate={{
          scale: isDragging ? 1.02 : 1,
        }}
        whileHover={{ scale: 1.005 }}
        transition={{ duration: 0.2 }}
        className={clsx(
          "relative rounded-2xl p-8 md:p-10 text-center cursor-pointer border-2 border-dashed backdrop-blur group transition-all duration-300",
          isDragging
            ? "ring-4 ring-blue-400/30 border-blue-500 bg-blue-50/60 dark:bg-blue-500/10"
            : "border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] hover:border-blue-400/50 hover:bg-blue-50/30 dark:hover:bg-blue-500/5",
        )}
      >
        <div className="flex flex-col items-center gap-4">
          <motion.div
            animate={{ y: isDragging ? [-5, 0, -5] : 0 }}
            transition={{
              duration: 1.5,
              repeat: isDragging ? Infinity : 0,
              ease: "easeInOut",
            }}
            className="relative"
          >
            {isDragging && (
              <motion.div
                animate={{
                  opacity: [0.5, 1, 0.5],
                  scale: [0.95, 1.05, 0.95],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute -inset-4 bg-blue-400/10 rounded-full blur-md"
              />
            )}
            <UploadCloud
              className={clsx(
                "w-14 h-14 md:w-16 md:h-16 drop-shadow-sm transition-colors duration-300",
                isDragging
                  ? "text-blue-500"
                  : "text-slate-400 dark:text-slate-500 group-hover:text-blue-500",
              )}
            />
          </motion.div>

          <div className="space-y-1.5">
            <h3 className="text-lg md:text-xl font-bold text-slate-800 dark:text-slate-100">
              {isDragging
                ? "Drop files here"
                : files.length
                  ? "Replace file"
                  : label || "Upload your resume"}
            </h3>
            <p className="text-slate-500 dark:text-slate-400 md:text-base max-w-md mx-auto">
              {isDragging ? (
                <span className="font-medium text-blue-500">
                  Release to upload
                </span>
              ) : (
                <>
                  Drag & drop files here, or{" "}
                  <span className="text-blue-500 font-semibold">browse</span>
                </>
              )}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {sublabel || "PDF or TXT files only"}
            </p>
          </div>

          <input
            ref={inputRef}
            type="file"
            multiple={multiple}
            hidden
            onChange={onSelect}
            accept={accept}
          />
        </div>
      </motion.div>

      {/* Uploaded files list */}
      <div className="mt-5">
        <AnimatePresence>
          {files.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-between items-center mb-3 px-1"
            >
              <h4 className="font-semibold text-sm text-slate-700 dark:text-slate-300">
                Uploaded files ({files.length})
              </h4>
              {files.length > 1 && (
                <button
                  onClick={(e) => { e.stopPropagation(); clearAll(); }}
                  className="text-xs font-medium px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-lg text-slate-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 transition-colors duration-200"
                >
                  Clear all
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div
          className={clsx(
            "flex flex-col gap-3 overflow-y-auto pr-1",
            files.length > 3 && "max-h-80",
          )}
        >
          <AnimatePresence>
            {files.map((file) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, y: 20, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                className="px-4 py-3.5 flex items-start gap-4 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-100 dark:border-white/[0.06] shadow-sm hover:shadow-md transition-all duration-200"
              >
                {/* Icon */}
                <div className="relative flex-shrink-0">
                  {file.type.startsWith("image/") ? (
                    <img
                      src={file.preview}
                      alt={file.name}
                      className="w-14 h-14 rounded-lg object-cover border dark:border-white/10 shadow-sm"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center border border-blue-100 dark:border-blue-500/20">
                      <FileIcon className="w-7 h-7 text-blue-500" />
                    </div>
                  )}
                  {file.progress >= 100 && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="absolute -right-1.5 -bottom-1.5 bg-white dark:bg-slate-900 rounded-full shadow-sm"
                    >
                      <CheckCircle className="w-5 h-5 text-emerald-500" />
                    </motion.div>
                  )}
                </div>

                {/* File info & progress */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col gap-1 w-full">
                    {/* Filename */}
                    <div className="flex items-center gap-2 min-w-0">
                      <FileIcon className="w-4 h-4 flex-shrink-0 text-blue-500" />
                      <h4
                        className="font-semibold text-sm truncate text-slate-800 dark:text-slate-200"
                        title={file.name}
                      >
                        {file.name}
                      </h4>
                    </div>

                    {/* Details & remove/loading */}
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-400 dark:text-slate-500">
                      <span>{formatFileSize(file.size)}</span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-medium text-slate-500 dark:text-slate-400">
                          {Math.round(file.progress)}%
                        </span>
                        {file.progress < 100 ? (
                          <Loader className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        ) : (
                          <Trash2
                            className="w-3.5 h-3.5 cursor-pointer text-slate-400 hover:text-red-500 dark:text-slate-500 dark:hover:text-red-400 transition-colors duration-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFile(file.id);
                            }}
                            aria-label="Remove file"
                          />
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden mt-2.5">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${file.progress}%` }}
                      transition={{
                        duration: 0.4,
                        type: "spring",
                        stiffness: 100,
                        ease: "easeOut",
                      }}
                      className={clsx(
                        "h-full rounded-full",
                        file.progress < 100 ? "bg-blue-500" : "bg-emerald-500",
                      )}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
