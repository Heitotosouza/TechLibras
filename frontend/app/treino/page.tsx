"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import CameraIA from "../components/CameraIA";
import { motion, AnimatePresence } from "framer-motion";
import { Shuffle, List, ArrowLeft, BrainCircuit, Activity } from "lucide-react";
import { useRouter } from "next/navigation";

export default function TreinoPage() {
  const router = useRouter();
  const [modoTreino, setModoTreino] = useState<
    "menu" | "sorteado" | "escolhido"
  >("menu");
  const [listaSinais, setListaSinais] = useState<string[]>([]);
  const [sinalAlvo, setSinalAlvo] = useState("");
  const [sinalDetectado, setSinalDetectado] = useState<string>("---");
  const [status, setStatus] = useState("Aguardando sinal...");
  const [confianca, setConfianca] = useState(0);
  const [showDebug, setShowDebug] = useState(false);
  const [debugData, setDebugData] = useState<any>(null);

  const trainingBuffer = useRef<any[]>([]);
  const isTransitioning = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  useEffect(() => {
    const fetchSinais = async () => {
      try {
        const res = await fetch(`${baseUrl}/contagem-sinais`);
        const data = await res.json();
        const nomesSinais = Object.keys(data || {});
        setListaSinais(nomesSinais);
      } catch (err) {
        console.error("Erro ao carregar sinais do DB:", err);
      }
    };
    fetchSinais();
  }, [baseUrl]);

  useEffect(() => {
    const handleKeys = (e: KeyboardEvent) => {
      if (e.key.toUpperCase() === "D") setShowDebug((prev) => !prev);
      if (e.key.toUpperCase() === "H") router.push("/");
    };
    window.addEventListener("keydown", handleKeys);
    return () => window.removeEventListener("keydown", handleKeys);
  }, [router]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const sortearSinal = useCallback(
    (sinalAtual?: string) => {
      if (listaSinais.length === 0) return;
      const basePool = sinalAtual
        ? listaSinais.filter((s) => s !== sinalAtual)
        : listaSinais;
      const pool = basePool.length > 0 ? basePool : listaSinais;
      const sorteado = pool[Math.floor(Math.random() * pool.length)];

      setSinalAlvo(sorteado);
      setSinalDetectado("---");
      setConfianca(0);
      trainingBuffer.current = [];
      isTransitioning.current = false;
      setStatus("Sinal sorteado! Pode começar.");
    },
    [listaSinais],
  );

  const validarSinal = async (landmarks: any) => {
    if (isTransitioning.current) return;
    if (modoTreino === "escolhido" && !sinalAlvo) {
      setStatus("Selecione um sinal para treinar.");
      return;
    }

    trainingBuffer.current.push(landmarks);

    if (trainingBuffer.current.length >= 20) {
      const sequenciaAtual = trainingBuffer.current.slice(-20);
      trainingBuffer.current.splice(0, 10);

      try {
        const res = await fetch(`${baseUrl}/prever`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sequencia: sequenciaAtual }),
        });

        const data = await res.json();
        setDebugData(data.debug || null);

        const confiancaObtida = Number(data.confianca) || 0;
        const previsto = String(data.sinal || "").trim();
        const alvo = String(sinalAlvo || "").trim();

        setConfianca(confiancaObtida);
        setSinalDetectado(previsto || "---");

        const acertou =
          alvo.length > 0 &&
          previsto.toUpperCase() === alvo.toUpperCase() &&
          confiancaObtida >= 0.8;

        if (acertou) {
          isTransitioning.current = true;
          trainingBuffer.current = [];
          setStatus("✅ EXCELENTE!");

          if (modoTreino === "sorteado") {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => {
              sortearSinal(alvo);
            }, 2000);
          } else {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => {
              isTransitioning.current = false;
              setStatus("Mandou bem! Repita o sinal.");
            }, 1500);
          }
        } else if (previsto && previsto !== alvo && confiancaObtida >= 0.5) {
          setStatus(`IA leu "${previsto}" (alvo: ${alvo})`);
        } else {
          setStatus(
            confiancaObtida >= 0.5
              ? "Quase lá..."
              : "Aguardando movimento...",
          );
        }
      } catch (e) {
        console.error("Erro no treino:", e);
      }
    }
  };

  const voltarParaMenu = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    isTransitioning.current = false;
    trainingBuffer.current = [];
    setModoTreino("menu");
  };

  return (
    <main className="min-h-screen bg-[#020617] text-white p-4 font-sans overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* HEADER */}
        <div className="flex justify-between items-center mb-8">
          <button
            onClick={() => (modoTreino === "menu" ? router.push("/") : voltarParaMenu())}
            className="flex items-center gap-2 text-slate-500 hover:text-emerald-400 transition-all uppercase text-[10px] font-black tracking-[0.2em]"
          >
            <ArrowLeft size={16} /> Voltar
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowDebug((prev) => !prev)}
              className={`flex items-center gap-2 px-3 py-1 rounded-md border transition-colors ${
                showDebug
                  ? "border-blue-500 bg-blue-500/10 text-blue-400"
                  : "border-slate-800 text-slate-600 hover:text-slate-400"
              }`}
            >
              <Activity size={14} />
              <span className="text-[10px] font-black italic">
                MODO DIAGNÓSTICO (D)
              </span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {modoTreino === "menu" ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-20"
            >
              <button
                onClick={() => {
                  setModoTreino("sorteado");
                  sortearSinal();
                }}
                className="p-10 rounded-[3rem] bg-slate-900/40 border border-white/5 hover:border-emerald-500/50 transition-all text-left group"
              >
                <Shuffle
                  className="text-emerald-500 mb-4 group-hover:rotate-180 transition-transform duration-500"
                  size={40}
                />
                <h2 className="text-3xl font-black italic uppercase tracking-tighter">
                  Sorteio IA
                </h2>
                <p className="text-slate-500 text-sm mt-2 font-medium">
                  A IA puxa sinais do banco de dados aleatoriamente.
                </p>
              </button>

              <button
                onClick={() => {
                  setSinalAlvo("");
                  setStatus("Selecione um sinal para começar.");
                  setModoTreino("escolhido");
                }}
                className="p-10 rounded-[3rem] bg-slate-900/40 border border-white/5 hover:border-blue-500/50 transition-all text-left group"
              >
                <List
                  className="text-blue-500 mb-4 group-hover:scale-110 transition-transform"
                  size={40}
                />
                <h2 className="text-3xl font-black italic uppercase tracking-tighter">
                  Escolha Manual
                </h2>
                <p className="text-slate-500 text-sm mt-2 font-medium">
                  Pratique um sinal específico da nossa base de dados.
                </p>
              </button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[70vh]">
              {/* Esquerda: Objetivo + Diagnóstico */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                <div className="bg-slate-900/60 p-8 rounded-[2.5rem] border border-white/5 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BrainCircuit size={80} />
                  </div>
                  <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2">
                    Treinando sinal:
                  </p>

                  {modoTreino === "escolhido" ? (
                    <select
                      value={sinalAlvo}
                      onChange={(e) => {
                        setSinalAlvo(e.target.value);
                        setSinalDetectado("---");
                        trainingBuffer.current = [];
                        isTransitioning.current = false;
                        setStatus(
                          e.target.value
                            ? "Sinal selecionado! Pode começar."
                            : "Selecione um sinal...",
                        );
                      }}
                      className="w-full bg-black/50 border border-white/10 rounded-xl p-4 text-2xl font-black uppercase italic outline-none text-emerald-400"
                    >
                      <option value="">SELECIONE...</option>
                      {listaSinais.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <h2 className="text-6xl font-black italic uppercase tracking-tighter text-white">
                      {sinalAlvo || "---"}
                    </h2>
                  )}
                </div>

                <div className="flex-1 bg-slate-900/40 rounded-[2.5rem] border border-white/5 p-6 relative overflow-y-auto">
                  {showDebug && debugData ? (
                    <div className="h-full flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-bold text-blue-400 mb-2 uppercase">
                          Leitura atual da IA
                        </p>
                        <div className="flex items-center justify-between text-xs bg-black/40 px-3 py-2 rounded-lg border border-white/5">
                          <span className="text-slate-400">Sinal previsto:</span>
                          <span className="font-black text-emerald-400">
                            {sinalDetectado}
                          </span>
                        </div>
                        {typeof debugData.dist_dedao_medio_raw === "number" && (
                          <div className="flex items-center justify-between text-xs bg-black/40 px-3 py-2 rounded-lg border border-white/5 mt-2">
                            <span className="text-slate-400">
                              Dist. dedão-médio:
                            </span>
                            <span className="font-mono text-blue-300">
                              {debugData.dist_dedao_medio_raw.toFixed(4)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-white/5 pt-4">
                        <p className="text-[10px] font-bold text-emerald-400 uppercase">
                          Distribuição de certeza
                        </p>
                        {Object.entries(debugData.probabilidades || {}).map(
                          ([label, prob]: any) => (
                            <div key={label} className="mt-2">
                              <div className="flex justify-between text-[10px] font-black uppercase">
                                <span>{label}</span>
                                <span>{(Number(prob) * 100).toFixed(0)}%</span>
                              </div>
                              <div className="h-1.5 bg-white/5 w-full mt-1 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{ width: `${Number(prob) * 100}%` }}
                                />
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-center">
                      <p className="text-slate-600 text-xs font-bold uppercase tracking-widest leading-loose">
                        Aperte [D] ou clique no topo
                        <br />
                        para ver o diagnóstico da IA
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Direita: Câmera */}
              <div className="lg:col-span-8 bg-black rounded-[3rem] border border-white/10 relative overflow-hidden group shadow-[0_0_50px_rgba(0,0,0,0.5)]">
                <CameraIA modo="ESTUDO" onLandmarksUpdate={validarSinal} />

                <div className="absolute bottom-8 left-8 right-8 flex justify-between items-end">
                  <div className="bg-black/80 backdrop-blur-md px-6 py-4 rounded-2xl border border-white/10">
                    <p className="text-[10px] font-black text-slate-500 uppercase mb-1">
                      Status do Processamento
                    </p>
                    <h3
                      className={`text-xl font-black italic uppercase ${
                        status.includes("✅") ? "text-emerald-400" : "text-white"
                      }`}
                    >
                      {status}
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-6xl font-black italic text-emerald-500/30">
                      {(confianca * 100).toFixed(0)}%
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
