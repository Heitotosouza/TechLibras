"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import CameraIA from "../components/CameraIA";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shuffle,
  List,
  ArrowLeft,
  BrainCircuit,
  Activity,
  CheckCircle2,
  Trophy,
} from "lucide-react";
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

  const [acertouAgora, setAcertouAgora] = useState(false);
  const [ultimoAcertoSinal, setUltimoAcertoSinal] = useState<string>("");
  const [acertosSessao, setAcertosSessao] = useState(0);

  const trainingBuffer = useRef<any[]>([]);
  const isTransitioning = useRef(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const sinalAlvoRef = useRef("");
  const modoTreinoRef = useRef<"menu" | "sorteado" | "escolhido">("menu");
  const requestSeqRef = useRef(0);

  const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  useEffect(() => {
    sinalAlvoRef.current = sinalAlvo;
  }, [sinalAlvo]);

  useEffect(() => {
    modoTreinoRef.current = modoTreino;
  }, [modoTreino]);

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
      requestSeqRef.current += 1;
      const basePool = sinalAtual
        ? listaSinais.filter((s) => s !== sinalAtual)
        : listaSinais;
      const pool = basePool.length > 0 ? basePool : listaSinais;
      const sorteado = pool[Math.floor(Math.random() * pool.length)];

      sinalAlvoRef.current = sorteado;
      setSinalAlvo(sorteado);
      setSinalDetectado("---");
      setConfianca(0);
      setAcertouAgora(false);
      trainingBuffer.current = [];
      isTransitioning.current = false;
      setStatus(`Faça o sinal "${sorteado}"`);
    },
    [listaSinais],
  );

  const validarSinal = async (landmarks: any) => {
    if (isTransitioning.current) return;

    const modoAtual = modoTreinoRef.current;
    const alvoAtual = String(sinalAlvoRef.current || "").trim();

    if (modoAtual === "menu") return;
    if (modoAtual === "escolhido" && !alvoAtual) {
      setStatus("Selecione um sinal para treinar.");
      return;
    }

    trainingBuffer.current.push(landmarks);

    if (trainingBuffer.current.length >= 20) {
      const sequenciaAtual = trainingBuffer.current.slice(-20);
      trainingBuffer.current.splice(0, 10);
      const reqId = ++requestSeqRef.current;

      try {
        const res = await fetch(`${baseUrl}/prever`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sequencia: sequenciaAtual }),
        });

        const data = await res.json();

        // Ignora respostas atrasadas se o sinal alvo ou o modo mudou no meio tempo
        if (
          reqId !== requestSeqRef.current ||
          isTransitioning.current ||
          modoTreinoRef.current !== modoAtual
        ) {
          return;
        }

        const alvoAtivo = String(sinalAlvoRef.current || "").trim();
        if (!alvoAtivo) return;

        setDebugData(data.debug || null);

        const confiancaObtida = Number(data.confianca) || 0;
        const previsto = String(data.sinal || "").trim();

        setConfianca(confiancaObtida);
        setSinalDetectado(previsto || "---");

        const acertou =
          previsto.toUpperCase() === alvoAtivo.toUpperCase() &&
          confiancaObtida >= 0.8;

        if (acertou) {
          requestSeqRef.current += 1;
          isTransitioning.current = true;
          trainingBuffer.current = [];
          setAcertouAgora(true);
          setUltimoAcertoSinal(alvoAtivo.toUpperCase());
          setAcertosSessao((prev) => prev + 1);
          setStatus(`✅ SINAL "${alvoAtivo.toUpperCase()}" VALIDADO!`);

          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          timeoutRef.current = setTimeout(() => {
            setAcertouAgora(false);
            if (modoTreinoRef.current === "sorteado") {
              sortearSinal(alvoAtivo);
            } else {
              isTransitioning.current = false;
              setStatus(
                `Mandou bem! Repita o sinal "${alvoAtivo.toUpperCase()}".`,
              );
            }
          }, 2200);
        } else {
          setAcertouAgora(false);
          if (
            previsto &&
            previsto !== "Analisando..." &&
            previsto.toUpperCase() !== alvoAtivo.toUpperCase() &&
            confiancaObtida >= 0.5
          ) {
            setStatus(
              `Ajuste para "${alvoAtivo.toUpperCase()}" (lendo "${previsto.toUpperCase()}")`,
            );
          } else {
            setStatus(
              confiancaObtida >= 0.5
                ? `Quase lá no "${alvoAtivo.toUpperCase()}"...`
                : `Executando "${alvoAtivo.toUpperCase()}"...`,
            );
          }
        }
      } catch (e) {
        console.error("Erro no treino:", e);
      }
    }
  };

  const voltarParaMenu = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    requestSeqRef.current += 1;
    isTransitioning.current = false;
    sinalAlvoRef.current = "";
    setSinalAlvo("");
    setAcertouAgora(false);
    trainingBuffer.current = [];
    setModoTreino("menu");
  };

  return (
    <main className="min-h-screen bg-[#020617] text-white p-4 font-sans overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* HEADER */}
        <div className="flex justify-between items-center mb-8">
          <button
            onClick={() =>
              modoTreino === "menu" ? router.push("/") : voltarParaMenu()
            }
            className="flex items-center gap-2 text-slate-500 hover:text-emerald-400 transition-all uppercase text-[10px] font-black tracking-[0.2em]"
          >
            <ArrowLeft size={16} /> Voltar
          </button>

          <div className="flex items-center gap-3">
            {modoTreino !== "menu" && (
              <div className="flex items-center gap-2 px-3 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Trophy size={14} />
                <span className="text-[10px] font-black uppercase tracking-wider">
                  Acertos: {acertosSessao}
                </span>
              </div>
            )}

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
                  setAcertosSessao(0);
                  modoTreinoRef.current = "sorteado";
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
                  requestSeqRef.current += 1;
                  setAcertosSessao(0);
                  sinalAlvoRef.current = "";
                  setSinalAlvo("");
                  setAcertouAgora(false);
                  setStatus("Selecione um sinal para começar.");
                  modoTreinoRef.current = "escolhido";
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
                <div
                  className={`p-8 rounded-[2.5rem] border relative overflow-hidden transition-all duration-300 ${
                    acertouAgora
                      ? "bg-emerald-950/50 border-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.25)]"
                      : "bg-slate-900/60 border-white/5"
                  }`}
                >
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BrainCircuit size={80} />
                  </div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">
                      Treinando sinal (Alvo):
                    </p>
                    {acertouAgora && (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500 text-slate-950">
                        Validado
                      </span>
                    )}
                  </div>

                  {modoTreino === "escolhido" ? (
                    <select
                      value={sinalAlvo}
                      onChange={(e) => {
                        const novoAlvo = e.target.value;
                        requestSeqRef.current += 1;
                        sinalAlvoRef.current = novoAlvo;
                        setSinalAlvo(novoAlvo);
                        setSinalDetectado("---");
                        setAcertouAgora(false);
                        trainingBuffer.current = [];
                        isTransitioning.current = false;
                        setStatus(
                          novoAlvo
                            ? `Faça o sinal "${novoAlvo}"`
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
              <div
                className={`lg:col-span-8 bg-black rounded-[3rem] border relative overflow-hidden group transition-all duration-300 ${
                  acertouAgora
                    ? "border-emerald-400 shadow-[0_0_60px_rgba(16,185,129,0.35)]"
                    : "border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)]"
                }`}
              >
                <CameraIA modo="ESTUDO" onLandmarksUpdate={validarSinal} />

                {/* Banner de Acerto em Destaque */}
                <AnimatePresence>
                  {acertouAgora && (
                    <motion.div
                      initial={{ opacity: 0, y: -20, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -15, scale: 0.95 }}
                      className="absolute top-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-6 py-3 rounded-full bg-emerald-500 text-slate-950 font-black uppercase tracking-wider text-xs shadow-[0_0_30px_rgba(16,185,129,0.7)]"
                    >
                      <CheckCircle2 size={18} />
                      <span>
                        Sinal {ultimoAcertoSinal} Validado!{" "}
                        {modoTreino === "sorteado"
                          ? "Sorteando próximo..."
                          : "Mandou bem!"}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="absolute bottom-8 left-8 right-8 flex justify-between items-end z-10 gap-4">
                  <div
                    className={`backdrop-blur-md px-6 py-4 rounded-2xl border transition-all duration-300 ${
                      acertouAgora
                        ? "bg-emerald-950/90 border-emerald-400"
                        : "bg-black/80 border-white/10"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <p className="text-[10px] font-black text-slate-400 uppercase">
                        Status do Treino
                      </p>
                      <span className="text-[10px] font-mono text-cyan-400/90 uppercase">
                        • IA lendo:{" "}
                        <strong className="text-white">{sinalDetectado}</strong>
                      </span>
                    </div>
                    <h3
                      className={`text-xl font-black italic uppercase ${
                        acertouAgora ? "text-emerald-300" : "text-white"
                      }`}
                    >
                      {status}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-0.5">
                      Certeza da IA
                    </p>
                    <p
                      className={`text-6xl font-black italic transition-colors ${
                        acertouAgora
                          ? "text-emerald-400"
                          : "text-emerald-500/30"
                      }`}
                    >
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
