"use client";
import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Target, Cpu, TrendingUp, BarChart3, Zap } from "lucide-react";

interface NeuralData {
  probabilidades: Record<string, number>;
  ativacoes: number[];
  tempo_ms: number;
}

interface Props {
  data: NeuralData | null;
  mode: "BASICA" | "COMPLETA" | "TREINO" | "OFF";
}

export const NeuralMonitor: React.FC<Props> = ({ data, mode }) => {
  const [history, setHistory] = useState<any>(null);
  const [selectedEpoch, setSelectedEpoch] = useState<number | null>(null);
  const [sinalSelecionado, setSinalSelecionado] = useState("GERAL");

  useEffect(() => {
    if (mode === "TREINO") {
      const baseUrl =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

      fetch(`${baseUrl}/historico`)
        .then((res) => {
          if (!res.ok) throw new Error("Falha ao buscar histórico");
          return res.json();
        })
        .then((d) => setHistory(d))
        .catch(() => console.log("Histórico ainda não disponível"));
    }
  }, [mode]);

  const sortedProbabilities = useMemo(() => {
    return Object.entries(data?.probabilidades || {})
      .sort(([, a], [, b]) => Number(b) - Number(a))
      .slice(0, 4);
  }, [data?.probabilidades]);

  if (mode === "OFF" || (!data && mode !== "TREINO")) return null;

  const maxConfidence = Number(sortedProbabilities[0]?.[1] || 0);
  const accuracyList: number[] = Array.isArray(history?.accuracy)
    ? history.accuracy
    : [];
  const lossList: number[] = Array.isArray(history?.loss) ? history.loss : [];

  const handleEpochChange = (rawVal: string) => {
    if (rawVal.trim() === "") {
      setSelectedEpoch(null);
      return;
    }
    const num = Number(rawVal);
    if (Number.isNaN(num) || num < 1) {
      setSelectedEpoch(null);
      return;
    }
    const maxLen = accuracyList.length > 0 ? accuracyList.length : 120;
    const clamped = Math.min(num, maxLen);
    setSelectedEpoch(clamped - 1);
  };

  const precisaoAtual =
    sinalSelecionado === "GERAL"
      ? ((accuracyList[selectedEpoch ?? 0] ?? 0) * 100).toFixed(1)
      : (
          (history?.detalhes_sinais?.[sinalSelecionado]?.precision ?? 0) * 100
        ).toFixed(1);

  return (
    <motion.div
      initial={{ opacity: 0, x: 30, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 30 }}
      className="w-full max-w-[420px] bg-slate-950/95 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] p-6 text-white shadow-[0_0_50px_-12px_rgba(59,130,246,0.45)] overflow-hidden relative"
    >
      <div
        className={`absolute -top-24 -right-24 w-48 h-48 blur-[100px] rounded-full transition-colors duration-700 pointer-events-none ${
          mode === "TREINO"
            ? "bg-emerald-500/20"
            : maxConfidence > 0.8
              ? "bg-blue-500/20"
              : "bg-red-500/10"
        }`}
      />

      <div className="flex justify-between items-center mb-6 relative z-10">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div
              className={`w-3 h-3 rounded-full animate-ping absolute ${
                maxConfidence > 0.8 ? "bg-emerald-500" : "bg-blue-500"
              }`}
            />
            <div
              className={`w-3 h-3 rounded-full relative ${
                maxConfidence > 0.8 ? "bg-emerald-500" : "bg-blue-500"
              }`}
            />
          </div>
          <div>
            <h3 className="text-[10px] font-black tracking-[0.35em] text-blue-400 uppercase italic leading-none">
              LSTM Thought Engine
            </h3>
            <span className="text-[8px] text-slate-500 font-mono uppercase tracking-widest">
              v2.0 Neural-Link
            </span>
          </div>
        </div>
        <div className="bg-white/5 px-3 py-1 rounded-full border border-white/10 backdrop-blur-md">
          <span className="text-[10px] font-mono text-blue-300 font-bold">
            {data?.tempo_ms ?? 0}ms
          </span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {mode === "BASICA" && (
          <motion.div
            key="basica"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-3 relative z-10"
          >
            <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-3 flex items-center gap-2">
              <Target size={12} className="text-blue-500" /> Decifrando Gesto:
            </p>
            {sortedProbabilities.length === 0 ? (
              <p className="text-[11px] text-slate-500 font-mono py-4 text-center">
                Aguardando probabilidades...
              </p>
            ) : (
              sortedProbabilities.map(([sinal, valor], i) => {
                const pct = Math.min(100, Math.max(0, Number(valor) * 100));
                return (
                  <div
                    key={sinal}
                    className={`p-3.5 rounded-2xl border transition-all duration-300 ${
                      i === 0
                        ? "bg-blue-600/10 border-blue-500/50"
                        : "bg-white/5 border-white/5"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1.5">
                      <span
                        className={`text-xs font-black uppercase italic ${
                          i === 0 ? "text-blue-400" : "text-slate-400"
                        }`}
                      >
                        {sinal}
                      </span>
                      <span className="font-mono text-[10px] text-white">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                      <motion.div
                        initial={false}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.2 }}
                        className={`h-full ${
                          i === 0
                            ? "bg-gradient-to-r from-blue-600 to-cyan-400"
                            : "bg-slate-700"
                        }`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </motion.div>
        )}

        {mode === "COMPLETA" && (
          <motion.div
            key="avancada"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10"
          >
            <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest mb-3 flex items-center gap-2">
              <Cpu size={12} className="text-blue-400" /> Fluxo de Memória (128
              Neurônios):
            </p>
            <div
              style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}
              className="grid gap-1.5 mb-5 bg-black/30 p-3.5 rounded-3xl border border-white/5"
            >
              {Array.from({ length: 128 }).map((_, i) => {
                const nivel = Number(data?.ativacoes?.[i] ?? 0);
                return (
                  <motion.div
                    key={i}
                    animate={{
                      backgroundColor:
                        nivel > 0.6
                          ? "#10b981"
                          : nivel > 0.3
                            ? "#3b82f6"
                            : nivel > 0.1
                              ? "#1e293b"
                              : "#0f172a",
                      scale: nivel > 0.5 ? 1.15 : 1,
                    }}
                    transition={{ duration: 0.15 }}
                    className="aspect-square w-full rounded-[2px]"
                  />
                );
              })}
            </div>
            <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-3.5 flex gap-3 items-start">
              <Zap size={16} className="text-blue-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-slate-400 leading-relaxed italic">
                Pulso representa padrão validado. Brilho indica memória
                temporal.
              </p>
            </div>
          </motion.div>
        )}

        {mode === "TREINO" && (
          <motion.div
            key="treino"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative z-10"
          >
            <div className="flex flex-col gap-3 mb-4">
              <div className="flex justify-between items-center gap-2">
                <p className="text-[9px] text-emerald-400 uppercase font-bold tracking-widest flex items-center gap-2">
                  <TrendingUp size={12} /> Telemetria de Treino
                </p>
                <select
                  value={sinalSelecionado}
                  onChange={(e) => setSinalSelecionado(e.target.value)}
                  className="bg-slate-900 border border-white/10 text-[9px] text-emerald-400 rounded-md px-2 py-1 outline-none"
                >
                  <option value="GERAL">TODOS OS SINAIS</option>
                  {(history?.classes || []).map((s: string) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl border border-white/5">
                <span className="text-[8px] text-slate-500 uppercase font-bold ml-2">
                  Época:
                </span>
                <input
                  type="number"
                  min={1}
                  max={accuracyList.length || 120}
                  value={selectedEpoch !== null ? selectedEpoch + 1 : ""}
                  placeholder="-"
                  onChange={(e) => handleEpochChange(e.target.value)}
                  className="bg-transparent text-white font-mono text-xs w-14 outline-none border-b border-emerald-500/30 text-center"
                />
              </div>
            </div>

            <div className="h-28 flex items-end gap-[1.5px] border-b border-white/10 pb-2 mb-4">
              {accuracyList.map((acc: number, i: number) => (
                <div
                  key={i}
                  onClick={() => setSelectedEpoch(i)}
                  className={`flex-1 cursor-pointer transition-opacity ${
                    selectedEpoch === i
                      ? "bg-white shadow-[0_0_10px_#fff]"
                      : "bg-emerald-500/40 hover:bg-emerald-400/70"
                  }`}
                  style={{
                    height: `${Math.min(100, Math.max(2, Number(acc) * 100))}%`,
                  }}
                />
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-2xl">
                <span className="text-[8px] text-emerald-500/70 block uppercase">
                  Precisão {sinalSelecionado}
                </span>
                <span className="text-lg font-black text-white">
                  {precisaoAtual}%
                </span>
              </div>
              <div className="bg-blue-500/5 border border-blue-500/10 p-3 rounded-2xl text-right">
                <span className="text-[8px] text-blue-500/70 block uppercase">
                  Loss #{selectedEpoch !== null ? selectedEpoch + 1 : "?"}
                </span>
                <span className="text-lg font-mono text-white">
                  {selectedEpoch !== null &&
                  typeof lossList[selectedEpoch] === "number"
                    ? lossList[selectedEpoch].toFixed(4)
                    : "---"}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 flex justify-between items-center text-[8px] font-mono text-slate-600 border-t border-white/5 pt-4 relative z-10">
        <span className="flex items-center gap-2">
          <BarChart3 size={10} /> {mode} ANALYSIS
        </span>
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 tracking-widest uppercase">
          Stable
        </span>
      </div>
    </motion.div>
  );
};
