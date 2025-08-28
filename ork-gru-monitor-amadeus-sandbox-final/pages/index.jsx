import React, { useEffect, useRef, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

function fmtMoney(n, currency = "BRL") {
  if (n == null) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(n);
}

export default function Home() {
  const [departure, setDeparture] = useState("2026-04-17");
  const [returnDate, setReturnDate] = useState("2026-05-06");
  const [adults, setAdults] = useState(2);
  const [nonStop, setNonStop] = useState(false);

  const [targetPrice, setTargetPrice] = useState(() => (typeof window !== "undefined" && localStorage.getItem("target_price_brl")) || "");
  const [freqMin, setFreqMin] = useState(() => Number((typeof window !== "undefined" && localStorage.getItem("freq_min")) || 10));
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [resultados, setResultados] = useState([]);
  const [melhorPreco, setMelhorPreco] = useState(null);
  const [historico, setHistorico] = useState(() => {
    try { return (typeof window !== "undefined" && JSON.parse(localStorage.getItem("price_history_brl") || "[]")) || []; } catch { return []; }
  });
  const [countdown, setCountdown] = useState(0);
  const timerMonitor = useRef(null);
  const timerTick = useRef(null);

  useEffect(() => { if (typeof window !== "undefined") localStorage.setItem("target_price_brl", targetPrice || ""); }, [targetPrice]);
  useEffect(() => { if (typeof window !== "undefined") localStorage.setItem("freq_min", String(freqMin || 10)); }, [freqMin]);
  useEffect(() => { if (typeof window !== "undefined") localStorage.setItem("price_history_brl", JSON.stringify(historico || [])); }, [historico]);

  async function buscarPrecos() {
    setLoading(true); setErro("");
    try {
      const q = new URLSearchParams({
        departureDate: departure,
        returnDate,
        adults: String(adults),
        nonStop: String(nonStop),
      });
      const r = await fetch("/api/search?" + q.toString());
      if (!r.ok) throw new Error("Falha ao consultar voos");
      const json = await r.json();
      const offers = Array.isArray(json?.data?.data) ? json.data.data : [];
      const simpl = offers.map(o => ({ price: Number(o?.price?.grandTotal) })).filter(x => !Number.isNaN(x.price));
      simpl.sort((a,b)=>a.price-b.price);
      setResultados(simpl.slice(0,5));
      const best = simpl[0]?.price ?? null;
      setMelhorPreco(best);
      setHistorico((h)=>[...h,{ t: Date.now(), price: best }].slice(-500));
    } catch (e) { setErro(e.message || String(e)); }
    finally { setLoading(false); }
  }

  function iniciar() {
    if (timerMonitor.current) clearInterval(timerMonitor.current);
    if (timerTick.current) clearInterval(timerTick.current);
    setIsMonitoring(true);
    setCountdown(freqMin*60);
    timerMonitor.current = setInterval(() => { buscarPrecos(); setCountdown(freqMin*60); }, Math.max(1,freqMin)*60000);
    timerTick.current = setInterval(()=>setCountdown(c=>c>0?c-1:0), 1000);
    buscarPrecos();
  }
  function parar() {
    setIsMonitoring(false);
    if (timerMonitor.current) clearInterval(timerMonitor.current);
    if (timerTick.current) clearInterval(timerTick.current);
    timerMonitor.current = null; timerTick.current = null;
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <header>
          <h1 className="text-2xl font-extrabold">Monitor de Passagens (Amadeus — Sandbox)</h1>
          <p className="text-gray-600 mt-1">De ORK para GRU (moeda BRL)</p>
        </header>

        <div className="bg-white rounded-2xl shadow-sm border p-4">
          <div className="grid md:grid-cols-4 gap-3">
            <div>
              <label className="text-sm font-medium">Ida</label>
              <input type="date" value={departure} onChange={e=>setDeparture(e.target.value)} className="w-full rounded-xl border px-3 py-2"/>
            </div>
            <div>
              <label className="text-sm font-medium">Volta</label>
              <input type="date" value={returnDate} onChange={e=>setReturnDate(e.target.value)} className="w-full rounded-xl border px-3 py-2"/>
            </div>
            <div>
              <label className="text-sm font-medium">Adultos</label>
              <input type="number" min={1} value={adults} onChange={e=>setAdults(Number(e.target.value)||1)} className="w-full rounded-xl border px-3 py-2"/>
            </div>
            <div className="flex items-end gap-2">
              <label className="text-sm font-medium flex items-center gap-2">
                <input type="checkbox" checked={nonStop} onChange={e=>setNonStop(e.target.checked)} />
                Só voos sem escala
              </label>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-4">
            <div>
              <label className="text-sm font-medium">Preço-alvo (BRL)</label>
              <input type="number" value={targetPrice} onChange={(e)=>setTargetPrice(e.target.value)} className="w-full rounded-xl border px-3 py-2"/>
            </div>
            <div>
              <label className="text-sm font-medium">Checar a cada (min)</label>
              <input type="number" value={freqMin} onChange={(e)=>setFreqMin(Number(e.target.value)||10)} className="w-full rounded-xl border px-3 py-2"/>
            </div>
            <button onClick={buscarPrecos} className="rounded-xl bg-gray-900 text-white px-4 py-2 mt-6">{loading? "Carregando…" : "Buscar agora"}</button>
          </div>

          <div className="mt-4 flex items-center gap-3">
            {!isMonitoring ? (
              <button onClick={iniciar} className="rounded-xl bg-emerald-600 text-white px-4 py-2">Iniciar monitoramento</button>
            ) : (
              <button onClick={parar} className="rounded-xl bg-rose-600 text-white px-4 py-2">Parar</button>
            )}
            <span className="text-sm text-gray-600">{isMonitoring ? `Próxima busca em ${Math.floor(countdown/60)}m ${countdown%60}s` : "Monitoramento parado"}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-4">
          <h2 className="font-semibold mb-3">Melhores tarifas</h2>
          {erro && <div className="text-red-600 text-sm mb-3">{erro}</div>}
          <table className="min-w-full text-sm">
            <thead><tr className="text-left text-gray-600"><th>Preço</th></tr></thead>
            <tbody>
              {resultados.length===0 ? <tr><td colSpan={1}>Nenhum resultado ainda</td></tr> : resultados.map((r,i)=>(
                <tr key={i} className="border-t">
                  <td className="font-semibold">{fmtMoney(r.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-4">
          <h2 className="font-semibold mb-2">Histórico de preços</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={historico.map(h=>({ time: new Date(h.t).toLocaleString("pt-BR"), price: h.price }))}>
              <XAxis dataKey="time" hide />
              <YAxis />
              <Tooltip formatter={(v)=>fmtMoney(v)} />
              <Line type="monotone" dataKey="price" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
