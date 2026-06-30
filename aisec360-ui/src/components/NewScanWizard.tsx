"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Target, Cpu, Settings2, Brain, ChevronRight, ChevronLeft,
  Loader2, Shield, Zap, CheckCircle2, Globe, ScanSearch
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onClose: () => void;
  onSubmit: (payload: {
    prompt: string;
    target: string;
    model: string;
    load_memory: boolean;
  }) => Promise<void>;
}

const MODEL_CATALOG: Record<string, { id: string; label: string; free?: boolean }[]> = {
  openrouter: [
    { id: "google/gemma-3-27b-it:free",             label: "Gemma 3 27B", free: true },
    { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B", free: true },
    { id: "deepseek/deepseek-r1:free",              label: "DeepSeek R1", free: true },
    { id: "qwen/qwen3-235b-a22b:free",              label: "Qwen3 235B", free: true },
    { id: "anthropic/claude-sonnet-4-5",            label: "Claude Sonnet 4.5" },
    { id: "openai/gpt-4o",                          label: "GPT-4o" },
  ],
  groq: [
    { id: "llama-3.3-70b-versatile",      label: "Llama 3.3 70B" },
    { id: "deepseek-r1-distill-llama-70b",label: "DeepSeek R1 Distill" },
    { id: "mixtral-8x7b-32768",            label: "Mixtral 8x7B" },
  ],
  openai: [
    { id: "gpt-4o",      label: "GPT-4o" },
    { id: "gpt-4o-mini", label: "GPT-4o Mini" },
    { id: "o3-mini",     label: "o3-mini" },
  ],
  anthropic: [
    { id: "claude-sonnet-4-6",         label: "Claude Sonnet 4.6" },
    { id: "claude-opus-4-8",           label: "Claude Opus 4.8" },
    { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5" },
  ],
  mimo: [
    { id: "mimo-v2.5-pro", label: "MiMo V2.5 Pro" },
    { id: "mimo-v2.5",     label: "MiMo V2.5 Omni" },
  ],
};

const STEPS = [
  { id: 1, label: "Target",   icon: Target  },
  { id: 2, label: "Settings", icon: Settings2 },
  { id: 3, label: "Launch",   icon: Zap     },
];

const PROMPT_TEMPLATES = [
  { label: "Full Web Pentest",      value: "Perform a comprehensive web application security assessment covering OWASP Top 10 vulnerabilities, authentication flaws, and business logic issues." },
  { label: "API Security Scan",     value: "Conduct an API security assessment focusing on authentication, authorization, injection vulnerabilities, and data exposure." },
  { label: "Recon Only",            value: "Perform passive and active reconnaissance to map the attack surface of the target." },
  { label: "Custom",                value: "" },
];

export function NewScanWizard({ onClose, onSubmit }: Props) {
  const [step, setStep]               = useState(1);
  const [target, setTarget]           = useState("");
  const [prompt, setPrompt]           = useState(PROMPT_TEMPLATES[0].value);
  const [selectedTemplate, setTmpl]  = useState(0);
  const [provider, setProvider]       = useState("openrouter");
  const [model, setModel]             = useState("google/gemma-3-27b-it:free");
  const [loadMemory, setLoadMemory]   = useState(true);
  const [showAdvanced, setAdvanced]   = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [error, setError]             = useState("");

  const handleProviderChange = (p: string) => {
    setProvider(p);
    const models = MODEL_CATALOG[p] || [];
    if (models.length) setModel(`${p}:${models[0].id}`);
  };

  const fullModel = model.includes(":") ? model : `${provider}:${model}`;

  const handleSubmit = async () => {
    if (!target.trim()) { setError("Please enter a target URL or IP"); return; }
    if (!prompt.trim()) { setError("Please enter a mission prompt"); return; }
    setError("");
    setSubmitting(true);
    try {
      await onSubmit({ prompt, target: target.trim(), model: fullModel, load_memory: loadMemory });
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to start scan");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="w-full max-w-xl bg-[#111] border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-500/15 border border-brand-500/25 flex items-center justify-center">
                <ScanSearch className="w-4 h-4 text-brand-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">New Security Scan</h2>
                <p className="text-[11px] text-[#555]">Configure and launch an AI-powered penetration test</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-[#555] hover:text-white hover:bg-white/[0.06] transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="flex items-center px-6 py-4 border-b border-white/[0.04]">
            {STEPS.map((s, idx) => {
              const done    = step > s.id;
              const current = step === s.id;
              const Icon    = s.icon;
              return (
                <div key={s.id} className="flex items-center">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center border text-xs font-bold transition-all",
                      done    ? "bg-brand-500/20 border-brand-500/40 text-brand-400" :
                      current ? "bg-brand-500 border-brand-500 text-black" :
                                "bg-white/[0.04] border-white/[0.1] text-[#444]"
                    )}>
                      {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                    </div>
                    <span className={cn(
                      "text-xs font-medium",
                      current ? "text-white" : done ? "text-brand-400" : "text-[#444]"
                    )}>
                      {s.label}
                    </span>
                  </div>
                  {idx < STEPS.length - 1 && (
                    <div className={cn(
                      "flex-1 h-px mx-4 min-w-[40px]",
                      step > s.id ? "bg-brand-500/30" : "bg-white/[0.06]"
                    )} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Body */}
          <div className="px-6 py-5 min-h-[280px]">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#888] mb-2 uppercase tracking-wider">
                      Target URL / IP Address
                    </label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#444]" />
                      <input
                        autoFocus
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                        placeholder="https://target.example.com"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface border border-white/[0.08] text-sm text-white
                          placeholder:text-[#3a3a3a] focus:outline-none focus:border-brand-500/50 focus:bg-white/[0.03] transition-all font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#888] mb-2 uppercase tracking-wider">
                      Mission Type
                    </label>
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {PROMPT_TEMPLATES.map((t, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            setTmpl(i);
                            if (t.value) setPrompt(t.value);
                            else setPrompt("");
                          }}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-medium border text-left transition-all",
                            selectedTemplate === i
                              ? "bg-brand-500/10 border-brand-500/40 text-brand-400"
                              : "border-white/[0.07] text-[#555] hover:text-[#888] hover:border-white/[0.12]"
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={4}
                      placeholder="Describe what the AI should test..."
                      className="w-full px-3 py-2.5 rounded-xl bg-surface border border-white/[0.08] text-sm text-[#ccc]
                        placeholder:text-[#3a3a3a] focus:outline-none focus:border-brand-500/50 resize-none transition-all"
                    />
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-5"
                >
                  {/* Memory toggle */}
                  <div className="flex items-center justify-between p-4 rounded-xl bg-surface border border-white/[0.07]">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-brand-500/10 flex items-center justify-center">
                        <Brain className="w-4 h-4 text-brand-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">Load Agent Memory</p>
                        <p className="text-xs text-[#555] mt-0.5">Use AGENTS.md knowledge base</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setLoadMemory(!loadMemory)}
                      className={cn(
                        "w-11 h-6 rounded-full border transition-all duration-200 relative",
                        loadMemory
                          ? "bg-brand-500 border-brand-500"
                          : "bg-white/[0.06] border-white/[0.12]"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-200",
                        loadMemory ? "left-5" : "left-0.5"
                      )} />
                    </button>
                  </div>

                  {/* Advanced settings */}
                  <div>
                    <button
                      onClick={() => setAdvanced(!showAdvanced)}
                      className="flex items-center gap-2 text-xs font-medium text-[#555] hover:text-[#888] transition-colors mb-3"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Advanced Settings
                      <motion.div animate={{ rotate: showAdvanced ? 90 : 0 }}>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </motion.div>
                    </button>

                    <AnimatePresence>
                      {showAdvanced && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden space-y-3"
                        >
                          <div>
                            <label className="block text-xs text-[#555] mb-1.5">AI Provider</label>
                            <select
                              value={provider}
                              onChange={(e) => handleProviderChange(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.08] text-sm text-[#ccc]
                                focus:outline-none focus:border-brand-500/50 appearance-none"
                            >
                              {Object.keys(MODEL_CATALOG).map((p) => (
                                <option key={p} value={p} className="bg-[#111]">
                                  {p.charAt(0).toUpperCase() + p.slice(1)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-[#555] mb-1.5">Model</label>
                            <select
                              value={model}
                              onChange={(e) => setModel(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-surface border border-white/[0.08] text-sm text-[#ccc]
                                focus:outline-none focus:border-brand-500/50 appearance-none"
                            >
                              {(MODEL_CATALOG[provider] || []).map((m) => (
                                <option key={m.id} value={m.id} className="bg-[#111]">
                                  {m.label}{m.free ? " (free)" : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-xl bg-brand-500/5 border border-brand-500/20">
                    <div className="flex items-center gap-2 mb-3">
                      <Shield className="w-4 h-4 text-brand-400" />
                      <span className="text-sm font-semibold text-brand-400">Scan Summary</span>
                    </div>
                    <div className="space-y-2.5">
                      {[
                        { label: "Target",   value: target },
                        { label: "Model",    value: fullModel.split(":").pop() },
                        { label: "Memory",   value: loadMemory ? "Enabled" : "Disabled" },
                      ].map(({ label, value }) => (
                        <div key={label} className="flex items-start gap-3 text-xs">
                          <span className="text-[#555] w-16 flex-none">{label}</span>
                          <span className="text-[#aaa] font-mono break-all">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-surface border border-white/[0.07]">
                    <p className="text-xs text-[#666] leading-relaxed line-clamp-4">{prompt}</p>
                  </div>

                  {error && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-xs text-neon-red"
                    >
                      ⚠ {error}
                    </motion.p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-white/[0.06]">
            <button
              onClick={() => step > 1 ? setStep(s => s - 1) : onClose()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm text-[#555] hover:text-white hover:bg-white/[0.04] transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              {step === 1 ? "Cancel" : "Back"}
            </button>

            {step < 3 ? (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  if (step === 1 && !target.trim()) { setError("Please enter a target URL"); return; }
                  setError("");
                  setStep(s => s + 1);
                }}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-500 text-black text-sm font-semibold
                  hover:bg-brand-400 transition-all shadow-glow-sm"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-500 text-black text-sm font-bold
                  hover:bg-brand-400 transition-all shadow-glow-sm disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {submitting ? "Launching…" : "Launch Scan"}
              </motion.button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
