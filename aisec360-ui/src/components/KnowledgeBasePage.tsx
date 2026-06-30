"use client";
import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe, Search, Wrench, FileText, BookOpen, ChevronRight,
  ChevronDown, File, Folder, Plus, X, Edit2, Trash2, Loader2, Code, ChevronLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  getSkills, getSkillDetail, getSkillTree, getSkillFile,
  createSkill, updateSkill, deleteSkill,
  type SkillSummary, type SkillDetail, type FileNode
} from "@/lib/api";

const CAT_LABEL: Record<string, string> = {
  web: "Web Vulnerabilities",
  recon: "Reconnaissance",
  tool: "Tools & Techniques",
  report: "Reporting",
};

const CAT_ICON: Record<string, React.ElementType> = {
  web: Globe,
  recon: Search,
  tool: Wrench,
  report: FileText,
};

const DISPLAY: Record<string, string> = {
  "web-xss": "XSS Attacks",
  "web-sqli": "SQL Injection",
  "web-ssrf": "SSRF",
  "web-ssti": "SSTI",
  "web-auth": "Authentication Bypass",
  "web-csrf": "CSRF",
  "web-jwt": "JWT Attacks",
  "web-xxe": "XXE",
  "web-cors-misconfig": "CORS Misconfiguration",
  "web-access-control": "Access Control",
  "web-command-injection": "Command Injection",
  "web-path-traversal": "Path Traversal",
  "web-file-upload": "File Upload",
  "web-graphql": "GraphQL",
  "web-business-logic": "Business Logic",
  "web-index": "Vuln Index",
  "recon-web-discovery": "Web Discovery",
  "recon-subdomains": "Subdomains",
  "recon-cloud": "Cloud Recon",
  "recon-js-analysis": "JS Analysis",
  "recon-ports-services": "Ports & Services",
  "tool-burp": "Burp Suite",
  "tool-ffuf": "FFUF",
  "tool-sqlmap": "SQLMap",
  "tool-nuclei": "Nuclei",
  "tool-interactsh": "Interactsh",
  "tool-auth-session": "Auth & Sessions",
  "tool-deserialization": "Deserialization",
  "op-stealth-and-rate": "Stealth & Rate Limiting",
  "report-writeup": "Report Writeup",
  "report-severity-cvss": "Severity & CVSS",
};

function displayName(skill_dir: string): string {
  return DISPLAY[skill_dir] || skill_dir.replace(/^(web|recon|tool|report|op)-/, "").replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

interface FileTreeNodeProps {
  node: FileNode;
  depth: number;
  selectedPath: string | null;
  onSelect: (node: FileNode) => void;
}

function FileTreeNode({ node, depth, selectedPath, onSelect }: FileTreeNodeProps) {
  const [expanded, setExpanded] = useState(false);
  const isDir = node.type === "dir";
  const isSelected = selectedPath === node.path;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDir) {
      setExpanded(!expanded);
    }
    onSelect(node);
  };

  const getFileIcon = () => {
    if (isDir) return <Folder className="w-3.5 h-3.5 text-brand-400/80 fill-brand-400/10" />;
    if (node.ext === "md") return <FileText className="w-3.5 h-3.5 text-brand-400" />;
    if (node.ext === "txt") return <Code className="w-3.5 h-3.5 text-neon-amber" />;
    return <File className="w-3.5 h-3.5 text-[#555]" />;
  };

  return (
    <div className="flex flex-col select-none">
      <div
        onClick={handleClick}
        style={{ paddingLeft: `${depth * 12 + 6}px` }}
        className={cn(
          "flex items-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors duration-150 pr-2",
          isSelected
            ? "bg-brand-500/10 text-brand-400 border border-brand-500/20"
            : "text-[#888] hover:text-[#ccc] hover:bg-white/[0.02] border border-transparent"
        )}
      >
        {isDir ? (
          <ChevronRight
            className={cn("w-3 h-3 text-[#555] transition-transform duration-200", expanded && "rotate-90")}
          />
        ) : (
          <span className="w-3 h-3" />
        )}
        {getFileIcon()}
        <span className="truncate">{node.name}</span>
      </div>

      {isDir && expanded && node.children && (
        <div className="flex flex-col mt-0.5">
          {node.children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedPath={selectedPath}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function KnowledgeBasePage() {
  const [skills, setSkills]             = useState<SkillSummary[]>([]);
  const [loading, setLoading]           = useState(true);
  const [selectedCat, setSelectedCat]   = useState<string>("all");
  const [search, setSearch]             = useState("");
  const [activeSkill, setActiveSkill]   = useState<SkillSummary | null>(null);
  const [detail, setDetail]             = useState<SkillDetail | null>(null);
  const [tree, setTree]                 = useState<FileNode[]>([]);
  const [detailLoading, setDetailLoad]  = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    path: string; name: string; ext: string;
  } | null>(null);
  const [fileContent, setFileContent]   = useState<string>("");
  const [fileLoading, setFileLoading]   = useState(false);
  const [showModal, setShowModal]       = useState(false);
  const [editingSkill, setEditing]      = useState<SkillSummary | null>(null);
  const [deleteConfirm, setDelConfirm]  = useState(false);

  // Layout resizing & collapse states
  const [kbNavWidth, setKbNavWidth]         = useState(220);
  const [kbNavMinimized, setKbNavMinimized] = useState(false);

  const [kbDetailWidth, setKbDetailWidth]         = useState(500);
  const [kbDetailMinimized, setKbDetailMinimized] = useState(false);

  const [activeResizer, setActiveResizer] = useState<"kbNav" | "kbDetail" | null>(null);

  // Modal form states
  const [formCategory, setFormCategory] = useState("web");
  const [formName, setFormName]         = useState("");
  const [formSkillDir, setFormSkillDir] = useState("");
  const [formDesc, setFormDesc]         = useState("");
  const [formContent, setFormContent]   = useState("");

  const fetchSkills = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getSkills();
      setSkills(data || []);
    } catch (e) {
      console.error("Failed to load skills", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // Auto-slugify dir name on creating
  useEffect(() => {
    if (!editingSkill) {
      const slug = formName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      setFormSkillDir(slug ? `${formCategory}-${slug}` : "");
    }
  }, [formName, formCategory, editingSkill]);

  const handleSkillClick = async (skill: SkillSummary) => {
    setActiveSkill(skill);
    setSelectedFile(null);
    setDetailLoad(true);
    setDelConfirm(false);
    setKbDetailMinimized(false); // Make sure details pane opens up
    try {
      const [det, tr] = await Promise.all([
        getSkillDetail(skill.category, skill.skill_dir),
        skill.has_references
          ? getSkillTree(skill.category, skill.skill_dir)
          : Promise.resolve([])
      ]);
      setDetail(det);
      setTree(tr || []);
      setFileContent(det.content);
    } catch (e) {
      console.error("Failed to load skill details", e);
    } finally {
      setDetailLoad(false);
    }
  };

  const handleFileSelect = async (node: FileNode) => {
    if (node.type === "dir" || !activeSkill) return;
    setSelectedFile({ path: node.path, name: node.name, ext: node.ext });
    setFileLoading(true);
    try {
      const result = await getSkillFile(activeSkill.category, activeSkill.skill_dir, node.path);
      setFileContent(result.content);
    } catch (e) {
      console.error("Failed to load file content", e);
      setFileContent("Error loading file content.");
    } finally {
      setFileLoading(false);
    }
  };

  const handleSelectSkillMd = () => {
    setSelectedFile(null);
    if (detail) {
      setFileContent(detail.content);
    }
  };

  const handleOpenAddModal = () => {
    setEditing(null);
    setFormCategory("web");
    setFormName("");
    setFormSkillDir("");
    setFormDesc("");
    setFormContent("");
    setShowModal(true);
  };

  const handleOpenEditModal = () => {
    if (!detail) return;
    setEditing(activeSkill);
    setFormCategory(detail.category);
    setFormName(displayName(detail.skill_dir));
    setFormSkillDir(detail.skill_dir);
    setFormDesc(detail.description);
    setFormContent(detail.content);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingSkill) {
        await updateSkill(editingSkill.category, editingSkill.skill_dir, {
          name: formName,
          description: formDesc,
          content: formContent,
        });
      } else {
        await createSkill({
          category: formCategory,
          skill_dir: formSkillDir,
          name: formName,
          description: formDesc,
          content: formContent,
        });
      }
      setShowModal(false);
      await fetchSkills();
      const activeDir = formSkillDir;
      const activeCat = formCategory;
      const match = skills.find(s => s.skill_dir === activeDir && s.category === activeCat);
      if (match) {
        handleSkillClick(match);
      } else {
        const updatedData = await getSkills();
        const freshMatch = (updatedData || []).find(s => s.skill_dir === activeDir && s.category === activeCat);
        if (freshMatch) {
          handleSkillClick(freshMatch);
        }
      }
    } catch (e) {
      console.error("Failed to save skill", e);
    }
  };

  const handleDelete = async () => {
    if (!activeSkill) return;
    try {
      await deleteSkill(activeSkill.category, activeSkill.skill_dir);
      setActiveSkill(null);
      setDetail(null);
      setTree([]);
      setDelConfirm(false);
      await fetchSkills();
    } catch (e) {
      console.error("Failed to delete skill", e);
    }
  };

  // Layout resizing logic
  const startResizing = useCallback((e: React.MouseEvent, type: "kbNav" | "kbDetail") => {
    e.preventDefault();
    setActiveResizer(type);
    const startX = e.clientX;
    const startWidth = type === "kbNav" ? kbNavWidth : kbDetailWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      if (type === "kbNav") {
        const newWidth = Math.max(160, Math.min(300, startWidth + deltaX));
        setKbNavWidth(newWidth);
      } else if (type === "kbDetail") {
        const newWidth = Math.max(380, Math.min(700, startWidth - deltaX));
        setKbDetailWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setActiveResizer(null);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, [kbNavWidth, kbDetailWidth]);

  // Derive categories
  const categories = Array.from(new Set(skills.map((s) => s.category)));

  // Filter skills
  const filteredSkills = skills.filter((s) => {
    const matchCat = selectedCat === "all" || s.category === selectedCat;
    const matchSearch =
      !search ||
      displayName(s.skill_dir).toLowerCase().includes(search.toLowerCase()) ||
      s.skill_dir.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="flex-1 flex overflow-hidden relative">
      {/* Category Sidebar */}
      <div
        style={{ width: kbNavMinimized ? 0 : kbNavWidth }}
        className={cn(
          "flex-none h-full overflow-hidden relative flex flex-col border-r border-white/[0.05] bg-abyss",
          activeResizer ? "" : "transition-[width] duration-300 ease-in-out"
        )}
      >
        <div className="p-3 w-56 flex flex-col gap-0.5 flex-1 overflow-y-auto no-scrollbar">
          <button
            onClick={() => {
              setSelectedCat("all");
              setSearch("");
            }}
            className={cn(
              "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all border",
              selectedCat === "all"
                ? "bg-brand-500/10 text-brand-400 border-brand-500/25"
                : "text-[#666] hover:text-[#999] hover:bg-white/[0.03] border-transparent"
            )}
          >
            <div className="flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5" />
              <span>All Entries</span>
            </div>
            <span className={cn(
              "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
              selectedCat === "all" ? "bg-brand-500/20 text-brand-400" : "bg-white/[0.06] text-[#555]"
            )}>
              {skills.length}
            </span>
          </button>

          <div className="h-px bg-white/[0.05] my-2" />

          {categories.map((cat) => {
            const count = skills.filter((s) => s.category === cat).length;
            const Icon = CAT_ICON[cat] || BookOpen;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCat(cat);
                  setSearch("");
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all border",
                  selectedCat === cat
                    ? "bg-brand-500/10 text-brand-400 border-brand-500/25"
                    : "text-[#666] hover:text-[#999] hover:bg-white/[0.03] border-transparent"
                )}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5" />
                  <span>{CAT_LABEL[cat] || cat}</span>
                </div>
                <span className={cn(
                  "text-[10px] font-bold px-1.5 py-0.5 rounded-full",
                  selectedCat === cat ? "bg-brand-500/20 text-brand-400" : "bg-white/[0.06] text-[#555]"
                )}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Sidebar Resize Handle & Collapse Trigger */}
      {!kbNavMinimized && (
        <div
          onMouseDown={(e) => startResizing(e, "kbNav")}
          className="group relative w-[3px] hover:w-1.5 bg-white/[0.04] hover:bg-brand-500/50 cursor-col-resize flex-none z-30 transition-all duration-150"
        >
          <button
            onClick={() => setKbNavMinimized(true)}
            className="absolute top-1/2 -translate-y-1/2 -right-3 w-6 h-6 rounded-full border border-white/[0.08] bg-[#1a1a1a] hover:bg-[#252525] hover:border-brand-500/30 flex items-center justify-center text-[#777] hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg z-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsed Category Sidebar restore strip */}
      {kbNavMinimized && (
        <button
          onClick={() => setKbNavMinimized(false)}
          className="w-12 h-full flex-none bg-[#0c0c0c] hover:bg-[#121212] border-r border-white/[0.05] flex flex-col items-center py-5 gap-5 transition-colors z-20 cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-brand-500/10 flex items-center justify-center">
            <BookOpen className="w-3.5 h-3.5 text-brand-400" />
          </div>
          <div className="h-px w-6 bg-white/[0.05]" />
          <ChevronRight className="w-4 h-4 text-brand-400" />
        </button>
      )}

      {/* Main Content Area (Skills List) */}
      <div className="flex-1 p-6 overflow-y-auto no-scrollbar flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-5 flex-none">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Knowledge Base</h1>
            <p className="text-xs text-[#555] mt-0.5">Security testing methodologies and payloads</p>
          </div>
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400 text-xs font-semibold hover:bg-brand-500/20 transition-all shadow-glow-sm"
          >
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-5 flex-none">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#444]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search skills by name, ID or description..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#131313] border border-white/[0.07] text-xs text-[#ccc]
              placeholder:text-[#444] focus:outline-none focus:border-brand-500/40 focus:bg-white/[0.03] transition-all"
          />
        </div>

        {/* List of Skills (Rectangular Tabs) */}
        <div className="flex-1 overflow-y-auto no-scrollbar pr-1">
          {loading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-[#161616] border border-white/[0.06] shimmer-bg" />
              ))}
            </div>
          ) : filteredSkills.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <BookOpen className="w-10 h-10 text-[#333] mb-3" />
              <p className="text-sm font-medium text-[#444] mb-1">No skills found</p>
              <p className="text-xs text-[#333]">Try a different category or search term</p>
            </div>
          ) : (
            <motion.div
              layout
              className="flex flex-col gap-2"
              variants={{
                show: { transition: { staggerChildren: 0.04 } }
              }}
              initial="hidden"
              animate="show"
            >
              {filteredSkills.map((s) => {
                const isActive = activeSkill?.id === s.id;
                const Icon = CAT_ICON[s.category] || BookOpen;
                return (
                  <motion.div
                    key={s.id}
                    variants={{
                      hidden: { opacity: 0, y: 8 },
                      show: { opacity: 1, y: 0 }
                    }}
                    onClick={() => handleSkillClick(s)}
                    className={cn(
                      "w-full px-4 py-3 rounded-xl bg-[#161616] border transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 group",
                      isActive
                        ? "border-brand-500/40 bg-brand-500/5 shadow-glow-sm"
                        : "border-white/[0.07] hover:border-white/[0.12] hover:bg-[#1a1a1a]"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.04] flex-none",
                        isActive && "bg-brand-500/10 text-brand-400"
                      )}>
                        <Icon className="w-4 h-4 text-[#666] group-hover:text-brand-400 transition-colors" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-white group-hover:text-brand-400 transition-colors">
                            {displayName(s.skill_dir)}
                          </h3>
                          <span className="text-[10px] text-[#444] font-mono">({s.skill_dir})</span>
                        </div>
                        <p className="text-[11px] text-[#555] leading-relaxed truncate mt-0.5">
                          {s.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-none">
                      {s.has_references && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                          📁 refs
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.07] text-[#555] uppercase">
                        {s.category}
                      </span>
                      <span className="text-[9px] text-[#444] hidden sm:inline">
                        {s.updated_at ? new Date(s.updated_at).toLocaleDateString() : "—"}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </div>
      </div>

      {/* Details Side Panel (Resizable & Minimizable) */}
      <AnimatePresence>
        {activeSkill && !kbDetailMinimized && (
          <>
            {/* Detail Resize Handle & Collapse Trigger */}
            <div
              onMouseDown={(e) => startResizing(e, "kbDetail")}
              className="group relative w-[3px] hover:w-1.5 bg-white/[0.04] hover:bg-brand-500/50 cursor-col-resize flex-none z-30 transition-all duration-150"
            >
              <button
                onClick={() => setKbDetailMinimized(true)}
                className="absolute top-1/2 -translate-y-1/2 -left-3 w-6 h-6 rounded-full border border-white/[0.08] bg-[#1a1a1a] hover:bg-[#252525] hover:border-brand-500/30 flex items-center justify-center text-[#777] hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg z-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: kbDetailWidth, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={activeResizer ? { duration: 0 } : { type: "spring", damping: 26, stiffness: 300 }}
              className={cn(
                "flex-none h-full bg-[#111] border-l border-white/[0.07] flex flex-col relative z-20 overflow-hidden shadow-2xl",
                activeResizer ? "" : "transition-[width] duration-300 ease-in-out"
              )}
            >
              {/* Drawer Header */}
              <div className="px-5 py-4 border-b border-white/[0.06] flex-none flex items-center justify-between gap-4">
                <div className="min-w-0">
                  {deleteConfirm ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-neon-red">
                        Delete &apos;{displayName(activeSkill.skill_dir)}&apos;?
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 uppercase">
                          {activeSkill.category}
                        </span>
                        <h2 className="text-sm font-bold text-white truncate">
                          {displayName(activeSkill.skill_dir)}
                        </h2>
                      </div>
                      <p className="text-[10px] text-[#444] font-mono">
                        {activeSkill.category}/{activeSkill.skill_dir} &bull; Updated{" "}
                        {activeSkill.updated_at ? new Date(activeSkill.updated_at).toLocaleDateString() : "—"}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-none">
                  {deleteConfirm ? (
                    <>
                      <button
                        onClick={() => setDelConfirm(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#888] bg-white/[0.04] hover:bg-white/[0.08] transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleDelete}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-neon-red/80 hover:bg-neon-red transition-all"
                      >
                        Confirm Delete
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={handleOpenEditModal}
                        disabled={detailLoading}
                        className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
                        title="Edit Skill"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDelConfirm(true)}
                        disabled={detailLoading}
                        className="p-1.5 rounded-lg text-[#555] hover:text-neon-red hover:bg-neon-red/10 transition-all"
                        title="Delete Skill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-px h-4 bg-white/[0.1] mx-1" />
                      <button
                        onClick={() => {
                          setActiveSkill(null);
                          setDetail(null);
                          setTree([]);
                        }}
                        className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Drawer Body */}
              {detailLoading ? (
                <div className="flex-1 flex flex-col justify-center items-center">
                  <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
                  <span className="text-xs text-[#555] mt-2">Loading details...</span>
                </div>
              ) : (
                <div className="flex-1 flex overflow-hidden min-h-0">
                  {/* File Tree (only if has references) */}
                  {tree.length > 0 && (
                    <div className="w-[180px] flex-none border-r border-white/[0.07] overflow-y-auto no-scrollbar flex flex-col py-3 px-2 gap-1.5">
                      <span className="text-[9px] font-bold text-[#444] px-1.5 uppercase tracking-wider mb-1">
                        File Explorer
                      </span>
                      {/* SKILL.md Virtual Root */}
                      <div
                        onClick={handleSelectSkillMd}
                        className={cn(
                          "flex items-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors duration-150 border",
                          selectedFile === null
                            ? "bg-brand-500/10 text-brand-400 border-brand-500/20"
                            : "text-[#888] hover:text-[#ccc] hover:bg-white/[0.02] border-transparent"
                        )}
                      >
                        <span className="w-3 h-3" />
                        <FileText className="w-3.5 h-3.5 text-brand-400" />
                        <span className="truncate">SKILL.md</span>
                      </div>

                      <div className="h-px bg-white/[0.05] my-1" />

                      {tree.map((node) => (
                        <FileTreeNode
                          key={node.path}
                          node={node}
                          depth={0}
                          selectedPath={selectedFile?.path ?? null}
                          onSelect={handleFileSelect}
                        />
                      ))}
                    </div>
                  )}

                  {/* Content Viewer */}
                  <div className="flex-1 flex flex-col overflow-hidden p-5">
                    {/* Breadcrumb */}
                    <div className="flex items-center gap-1.5 text-[10px] text-[#555] font-mono mb-4 flex-none border-b border-white/[0.03] pb-2">
                      <span className="text-[#333]">skill</span>
                      <span>/</span>
                      <span>{selectedFile ? `references / ${selectedFile.path.replace("references/", "")}` : "SKILL.md"}</span>
                    </div>

                    {/* Viewer screen */}
                    {fileLoading ? (
                      <div className="flex-1 flex flex-col justify-center items-center">
                        <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
                        <span className="text-xs text-[#555] mt-2">Loading content...</span>
                      </div>
                    ) : selectedFile && selectedFile.ext !== "md" ? (
                      <pre className="flex-1 font-mono text-[11px] text-[#888] bg-black/40 border border-white/[0.06] rounded-xl p-4 overflow-auto whitespace-pre-wrap">
                        {fileContent}
                      </pre>
                    ) : (
                      <div className="prose-dark pr-2 flex-1 text-sm text-[#ccc] font-sans leading-relaxed overflow-y-auto no-scrollbar">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{fileContent || " "}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Collapsed Detail restore strip */}
      {activeSkill && kbDetailMinimized && (
        <button
          onClick={() => setKbDetailMinimized(false)}
          className="w-12 h-full flex-none bg-[#0c0c0c] hover:bg-[#121212] border-l border-white/[0.05] flex flex-col items-center py-6 gap-2 transition-colors z-20 cursor-pointer"
        >
          <div className="w-7 h-7 rounded bg-brand-500/10 flex items-center justify-center text-brand-400">
            <FileText className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold text-[#555] uppercase tracking-wider [writing-mode:vertical-lr] my-2 select-none">
            Skill Detail
          </span>
          <ChevronLeft className="w-4 h-4 text-brand-400 mt-auto" />
        </button>
      )}

      {/* Add/Edit Modal Dialog */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.93, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.93, opacity: 0 }}
              className="w-full max-w-2xl rounded-2xl bg-depth border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between flex-none">
                <h3 className="text-sm font-bold text-white">
                  {editingSkill ? "Edit Skill" : "New Skill"}
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6 flex flex-col gap-4 overflow-y-auto max-h-[80vh]">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-[#555] uppercase tracking-wider mb-1.5">
                      Category
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      disabled={!!editingSkill}
                      className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.07] text-xs text-[#ccc] focus:outline-none focus:border-brand-500/40"
                    >
                      <option value="web">web</option>
                      <option value="recon">recon</option>
                      <option value="tool">tool</option>
                      <option value="report">report</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#555] uppercase tracking-wider mb-1.5">
                      Skill ID
                    </label>
                    <input
                      type="text"
                      value={formSkillDir}
                      readOnly
                      placeholder="auto-slugified"
                      className="w-full px-3 py-2 rounded-lg bg-[#141414] border border-white/[0.07] text-xs text-[#555] cursor-not-allowed outline-none font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#555] uppercase tracking-wider mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                    placeholder="e.g. XSS Attacks"
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.07] text-xs text-white placeholder:text-[#444] focus:outline-none focus:border-brand-500/40"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#555] uppercase tracking-wider mb-1.5">
                    Description (used by AI agent for skill retrieval)
                  </label>
                  <textarea
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    required
                    rows={2}
                    placeholder="Provide a detailed description of what this skill checks and when it is used..."
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.07] text-xs text-white placeholder:text-[#444] focus:outline-none focus:border-brand-500/40"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#555] uppercase tracking-wider mb-1.5">
                    Content (Markdown)
                  </label>
                  <textarea
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    required
                    rows={8}
                    placeholder="# Skill Name&#10;&#10;Describe testing methodology, checklists, and manual execution steps..."
                    className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.07] text-xs text-white placeholder:text-[#444] focus:outline-none focus:border-brand-500/40 font-mono min-h-[200px]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/[0.06] mt-2 flex-none">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#888] hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400 text-xs font-semibold hover:bg-brand-500/20 hover:border-brand-500/40 transition-all shadow-glow-sm"
                  >
                    {editingSkill ? "Save Changes" : "Save Skill"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
