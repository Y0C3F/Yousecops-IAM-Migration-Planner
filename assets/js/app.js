/* ============================================================================
   Yousecops-IAM-Migration-Planner — React 18 Multi-Theme Dependency Planner
   ============================================================================ */
(() => {
  const { useState, useEffect, useMemo, useRef } = React;
  const h = React.createElement;
  const K = window.IAM_KNOWLEDGE;
  const E = window.MIGRATION_ENGINE;

  const THEMES = [
    { id: "n8n-midnight", label: "Theme: Workflow Midnight" },
    { id: "control-emerald", label: "Theme: Control Emerald" },
    { id: "anthropic-dark", label: "Theme: Wave Charcoal" },
    { id: "infographic-light", label: "Theme: Tree Infographic" }
  ];

  const TYPE_COLORS = {
    source_rh: "#38bdf8",
    annuaire: "#60a5fa",
    idp: "#a78bfa",
    mfa: "#c084fc",
    iga: "#34d399",
    pam: "#fb7185",
    itsm: "#fbbf24",
    app: "#2dd4bf",
    service_account: "#f97316",
    database: "#f43f5e",
    other: "#94a3b8"
  };

  const DEP_COLORS = Object.fromEntries(K.DEP_TYPES.map((d) => [d.id, d.col]));

  const STATUS_META = {
    todo: { label: "À faire", icon: "○", fill: "rgba(148,163,184,0.14)", stroke: "#64748b" },
    in_progress: { label: "En cours", icon: "◐", fill: "rgba(245,158,11,0.18)", stroke: "#f59e0b" },
    done: { label: "Migré", icon: "✓", fill: "rgba(16,185,129,0.2)", stroke: "#10b981" },
    blocked: { label: "Bloqué", icon: "✕", fill: "rgba(244,63,94,0.2)", stroke: "#fb7185" }
  };

  function App() {
    const [lang, setLang] = useState("fr");
    const [theme, setTheme] = useState("n8n-midnight");
    const [screen, setScreen] = useState("graph");
    const [activeScenarioKey, setActiveScenarioKey] = useState("b13_jeu1");
    const [helpTab, setHelpTab] = useState("method");
    const [components, setComponents] = useState(() => E.parseCsvText(K.SCENARIOS.b13_jeu1.csv));
    const [customPositions, setCustomPositions] = useState({});
    const [zoom, setZoom] = useState(1);
    const [showEdgeLabels, setShowEdgeLabels] = useState(true);
    const [selectedId, setSelectedId] = useState(null);
    const [waveStep, setWaveStep] = useState(-1);
    const [autoPlay, setAutoPlay] = useState(false);
    const [delayDays, setDelayDays] = useState(5);
    const [showCritical, setShowCritical] = useState(true);
    const [derogations, setDerogations] = useState([]);
    const [glossaryQuery, setGlossaryQuery] = useState("");
    const [toastMsg, setToastMsg] = useState("");
    const [loaded, setLoaded] = useState(false);
    const dragRef = useRef(null);

    // Add Component form state
    const [newComp, setNewComp] = useState({ id: "", name: "", type: "app", depTarget: "", depType: "auth", protocol: "SAML", owner: "IAM", criticality: 3, complexity: 3, durationDays: 5 });
    const svgRef = useRef(null);
    const fileRef = useRef(null);
    const jsonRef = useRef(null);

    const t = K.I18N[lang] || K.I18N.fr;
    const notify = (msg) => {
      setToastMsg(msg);
      setTimeout(() => setToastMsg(""), 2800);
    };

    useEffect(() => {
      document.body.setAttribute("data-theme", theme);
    }, [theme]);

    useEffect(() => {
      E.loadProject().then((saved) => {
        if (saved && Array.isArray(saved.components) && saved.components.length) {
          setComponents(saved.components);
          if (saved.customPositions) setCustomPositions(saved.customPositions);
          if (saved.theme) setTheme(saved.theme);
          if (saved.lang) setLang(saved.lang);
          if (saved.derogations) setDerogations(saved.derogations);
        }
        setLoaded(true);
      });
    }, []);

    useEffect(() => {
      if (!loaded) return;
      E.saveProject({ components, customPositions, theme, lang, derogations });
    }, [loaded, components, customPositions, theme, lang, derogations]);

    useEffect(() => {
      if (typeof lucide !== "undefined") lucide.createIcons();
    });

    const plan = useMemo(() => E.analyzePlan(components), [components]);
    const layout = useMemo(() => E.computeGraphLayout(plan), [plan]);
    const suggestions = useMemo(() => E.suggestDependencies(components), [components]);

    const effectivePositions = useMemo(() => {
      const merged = {};
      Object.entries(layout.positions).forEach(([id, pos]) => {
        const cust = customPositions[id];
        if (cust) {
          merged[id] = { ...pos, x: cust.x, y: cust.y, cx: cust.x + pos.w / 2, cy: cust.y + pos.h / 2 };
        } else {
          merged[id] = pos;
        }
      });
      return merged;
    }, [layout.positions, customPositions]);

    function svgClientToPoint(clientX, clientY) {
      const svg = svgRef.current;
      if (!svg) return { x: clientX, y: clientY };
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = svg.getScreenCTM();
      return ctm ? pt.matrixTransform(ctm.inverse()) : { x: clientX, y: clientY };
    }

    function applySuggestion(sug) {
      setComponents((prev) =>
        prev.map((c) => {
          if (c.id !== sug.fromId) return c;
          const exists = (c.dependsOn || []).some((d) => d.targetId === sug.targetId);
          if (exists) return c;
          return { ...c, dependsOn: [...(c.dependsOn || []), { targetId: sug.targetId, type: sug.depType }] };
        })
      );
      notify(`Lien ajouté : ${sug.fromId} → ${sug.targetId} (${sug.depType})`);
    }

    function applyAllSuggestions() {
      if (!suggestions.length) return;
      setComponents((prev) =>
        prev.map((c) => {
          const toAdd = suggestions.filter((s) => s.fromId === c.id);
          if (!toAdd.length) return c;
          const existing = new Set((c.dependsOn || []).map((d) => d.targetId));
          const merged = [...(c.dependsOn || [])];
          toAdd.forEach((s) => {
            if (!existing.has(s.targetId)) {
              existing.add(s.targetId);
              merged.push({ targetId: s.targetId, type: s.depType });
            }
          });
          return { ...c, dependsOn: merged };
        })
      );
      notify(`${suggestions.length} dépendances suggérées appliquées`);
    }

    useEffect(() => {
      if (!autoPlay) return;
      const timer = setInterval(() => {
        setWaveStep((prev) => {
          if (prev >= plan.waves.length) {
            setAutoPlay(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1400);
      return () => clearInterval(timer);
    }, [autoPlay, plan.waves.length]);

    const selectedImpact = useMemo(() => {
      if (!selectedId || !plan.graph.byId[selectedId]) return null;
      return E.impact(plan.graph, selectedId);
    }, [selectedId, plan]);

    const delaySim = useMemo(() => {
      if (!selectedId || !plan.graph.byId[selectedId]) return null;
      return E.simulateDelay(components, selectedId, delayDays);
    }, [components, selectedId, delayDays, plan]);

    function loadScenario(key, autoSim = false) {
      const sc = K.SCENARIOS[key];
      if (!sc) return;
      setActiveScenarioKey(key);
      setComponents(E.parseCsvText(sc.csv));
      setCustomPositions({});
      setWaveStep(-1);
      setAutoPlay(false);
      if (autoSim && sc.simTargetId) {
        setSelectedId(sc.simTargetId);
        setDelayDays(sc.simDelayDays || 5);
        setScreen("graph");
      } else {
        setSelectedId(null);
      }
      notify(`Scénario chargé : ${sc.name}`);
    }

    async function handleImport(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await E.parseImportFile(file);
        if (!parsed.length) return notify("Aucune ligne trouvée");
        setComponents(parsed);
        setSelectedId(null);
        setWaveStep(-1);
        notify(`Importé ${parsed.length} composants depuis ${file.name}`);
      } catch (err) {
        notify(`Erreur : ${err.message}`);
      } finally {
        e.target.value = "";
      }
    }

    function updateCompStatus(id, nextStatus) {
      const comp = plan.graph.byId[id];
      if (!comp) return;
      if (nextStatus === "in_progress") {
        const unfinished = (plan.graph.preds[id] || []).filter((p) => plan.graph.byId[p.id]?.status !== "done");
        if (unfinished.length) {
          const msg = `${comp.name} : dépendances non migrées (${unfinished.map((u) => u.id).join(", ")}). Dérogation journalisée.`;
          setDerogations((prev) => [{ id, time: new Date().toLocaleTimeString([], { hour12: false }), msg }, ...prev.slice(0, 19)]);
          notify(msg);
        }
      }
      setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c)));
    }

    // ── Exports (Formula-Injection Safe) ─────────────────────────────────────
    function exportCsvPlan() {
      const hdr = "id;nom;type;vague;debut_j;fin_j;marge_j;critique;risque_score;statut;proprietaire";
      const rows = components.map((c) => {
        const w = plan.nodeWave[c.id] ?? 0;
        const sc = plan.schedule[c.id] || { es: 0, ef: 0, slack: 0 };
        const rk = plan.risks[c.id] || { score: 0 };
        return [c.id, c.name, c.type, w, sc.es, sc.ef, sc.slack, sc.slack === 0 ? "OUI" : "Non", rk.score, c.status, c.owner]
          .map((v) => `"${E.sanitizeCell(v).replace(/"/g, '""')}"`)
          .join(";");
      });
      downloadBlob(new Blob(["\uFEFF" + [hdr, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" }), "Yousecops_IAM_Migration_Plan.csv");
      notify("Plan CSV exporté");
    }

    function exportXlsxWorkbook() {
      if (typeof XLSX === "undefined") { exportCsvPlan(); return; }
      const wb = XLSX.utils.book_new();
      const s1 = XLSX.utils.json_to_sheet(
        components.map((c) => ({
          ID: E.sanitizeCell(c.id),
          Nom: E.sanitizeCell(c.name),
          Type: E.sanitizeCell(c.type),
          Protocole: E.sanitizeCell(c.protocol),
          Proprietaire: E.sanitizeCell(c.owner),
          Duree_J: c.durationDays,
          Statut: E.sanitizeCell(c.status)
        }))
      );
      const s2 = XLSX.utils.json_to_sheet(
        plan.graph.edges.map((ed) => ({
          Source_Prealable: E.sanitizeCell(ed.from),
          Cible_Dependante: E.sanitizeCell(ed.to),
          Type_Lien: E.sanitizeCell(ed.type)
        }))
      );
      const s3 = XLSX.utils.json_to_sheet(
        components.map((c) => {
          const sc = plan.schedule[c.id] || { es: 0, ef: 0, slack: 0 };
          return {
            Vague: plan.nodeWave[c.id] ?? 0,
            ID: E.sanitizeCell(c.id),
            Composant: E.sanitizeCell(c.name),
            Debut_ES: sc.es,
            Fin_EF: sc.ef,
            Marge_Slack: sc.slack,
            Chemin_Critique: sc.slack === 0 ? "OUI" : "Non"
          };
        })
      );
      const s4 = XLSX.utils.json_to_sheet(
        components.map((c) => {
          const rk = plan.risks[c.id] || { score: 0, fanOut: 0, level: "low" };
          return {
            ID: E.sanitizeCell(c.id),
            Composant: E.sanitizeCell(c.name),
            Score_Risque: rk.score,
            Niveau: rk.level,
            Dependants_Aval: rk.fanOut,
            Criticite: c.criticality,
            Complexite: c.complexity
          };
        })
      );
      XLSX.utils.book_append_sheet(wb, s1, "Composants");
      XLSX.utils.book_append_sheet(wb, s2, "Dependances");
      XLSX.utils.book_append_sheet(wb, s3, "Plan par vague");
      XLSX.utils.book_append_sheet(wb, s4, "Risques");
      XLSX.writeFile(wb, "Yousecops_IAM_Migration_Planner.xlsx");
      notify("Classeur Excel (.xlsx — 4 onglets) exporté");
    }

    function exportSvgGraph() {
      if (!svgRef.current) return;
      const xml = new XMLSerializer().serializeToString(svgRef.current);
      downloadBlob(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }), "Yousecops_IAM_Migration_Graph.svg");
      notify("Graphe SVG exporté");
    }

    function exportReportHtml() {
      const waveRows = plan.waves
        .map((w) => `<tr><td>Vague ${w.index}</td><td>J${w.startDay} → J${w.endDay}</td><td>${w.componentIds.map((id) => plan.graph.byId[id]?.name || id).join(", ")}</td></tr>`)
        .join("");
      const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Rapport Comité — Yousecops IAM Migration Planner</title><style>body{font-family:Segoe UI,sans-serif;margin:28px;color:#0f172a}h1{font-size:20px;border-bottom:2px solid #0d9488;padding-bottom:8px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#f1f5f9}</style></head><body><h1>Rapport de Synthèse — Plan de Migration IAM/IGA</h1><p><strong>Composants :</strong> ${components.length} · <strong>Vagues :</strong> ${plan.waves.length} · <strong>Durée minimale (Chemin critique) :</strong> ${plan.totalDays} jours (${plan.criticalPath.join(" → ")}) · <strong>Cycles détectés :</strong> ${plan.cycles.length}</p><table><thead><tr><th>Vague</th><th>Fenêtre</th><th>Composants</th></tr></thead><tbody>${waveRows}</tbody></table></body></html>`;
      const win = window.open("", "_blank", "width=960,height=740");
      if (win) {
        win.document.open(); win.document.write(html); win.document.close(); win.focus();
        setTimeout(() => win.print(), 250);
      } else {
        downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), "Yousecops_IAM_Migration_Report.html");
      }
    }

    function downloadBlob(blob, fname) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // ── Screen 1: Graph & Impact Simulator ───────────────────────────────────
    function renderGraphScreen() {
      const critSet = new Set(plan.criticalPath);
      const upSet = new Set(selectedImpact?.upIds || []);
      const dnSet = new Set(selectedImpact?.downIds || []);

      return h("div", { className: "space-y-4" },
        // KPI Strip
        h("div", { className: "grid grid-cols-2 lg:grid-cols-4 gap-3" },
          [
            { lbl: t.wavesCount, val: plan.waves.length, sub: `${components.length} composants` },
            { lbl: t.totalDuration, val: `${plan.totalDays}j`, sub: "Durée minimale CPM" },
            { lbl: t.criticalPath, val: plan.criticalPath.join(" → ") || "—", sub: "Marge = 0j", mono: true },
            { lbl: t.cyclesCount, val: plan.cycles.length, sub: plan.cycles.length ? "Rupture suggérée" : "DAG sain" }
          ].map((k, i) =>
            h("div", { key: i, className: "mp-card py-3" },
              h("div", { className: "text-[11px] uppercase tracking-wider", style: { color: "var(--text-muted)" } }, k.lbl),
              h("div", { className: `text-lg font-extrabold mt-0.5 ${k.mono ? "font-mono text-xs" : ""}`, style: { color: "var(--accent)" } }, k.val),
              h("div", { className: "text-[11px]", style: { color: "var(--text-dim)" } }, k.sub)
            )
          )
        ),

        // Scenario Quick-Switch Strip + 1-Click Simulation
        h("div", { className: "mp-card py-2.5 flex flex-wrap items-center justify-between gap-2" },
          h("div", { className: "flex flex-wrap items-center gap-1.5" },
            h("span", { className: "text-[11px] font-bold mr-1", style: { color: "var(--text-muted)" } }, "Scénarios :"),
            Object.entries(K.SCENARIOS).map(([k, sc]) =>
              h("button", {
                key: k,
                className: activeScenarioKey === k ? "mp-btn" : "mp-btn ghost",
                style: { padding: "4px 9px", fontSize: "11px" },
                onClick: () => loadScenario(k, false)
              }, sc.badge)
            )
          ),
          h("button", {
            className: "mp-btn",
            style: { padding: "5px 10px", fontSize: "11px" },
            onClick: () => {
              const sc = K.SCENARIOS[activeScenarioKey] || K.SCENARIOS.b13_jeu1;
              const target = plan.graph.byId[sc.simTargetId] ? sc.simTargetId : plan.criticalPath[0] || components[0]?.id;
              if (target) {
                setSelectedId(target);
                setDelayDays(sc.simDelayDays || 5);
                notify(`Simulation retard +${sc.simDelayDays || 5}j sur ${plan.graph.byId[target]?.name || target}`);
              }
            }
          }, "Simuler Retard Critique")
        ),

        // Playback & Canvas Controls
        h("div", { className: "mp-card flex flex-wrap items-center justify-between gap-2.5" },
          h("div", { className: "flex flex-wrap items-center gap-2" },
            h("button", { className: "mp-btn", onClick: () => setWaveStep((w) => Math.min(plan.waves.length, w + 1)) }, t.nextWave),
            h("button", { className: "mp-btn ghost", onClick: () => setWaveStep((w) => Math.max(-1, w - 1)) }, t.prevWave),
            h("button", { className: "mp-btn ghost", onClick: () => { if (waveStep >= plan.waves.length) setWaveStep(-1); setAutoPlay((a) => !a); } }, autoPlay ? t.pause : t.autoPlay),
            h("button", { className: "mp-btn ghost", onClick: () => { setAutoPlay(false); setWaveStep(-1); setSelectedId(null); } }, t.reset),
            h("button", { className: "mp-btn ghost", onClick: () => { setCustomPositions({}); notify("Disposition auto restaurée"); } }, "Réorganiser Auto")
          ),
          h("div", { className: "flex flex-wrap items-center gap-2" },
            h("div", { className: "flex items-center gap-1 text-xs" },
              h("button", { className: "mp-btn ghost", style: { padding: "4px 8px" }, onClick: () => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2))) }, "−"),
              h("span", { className: "font-mono w-11 text-center" }, `${Math.round(zoom * 100)}%`),
              h("button", { className: "mp-btn ghost", style: { padding: "4px 8px" }, onClick: () => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2))) }, "+")
            ),
            h("label", { className: "flex items-center gap-1.5 text-xs cursor-pointer" },
              h("input", { type: "checkbox", checked: showEdgeLabels, onChange: (e) => setShowEdgeLabels(e.target.checked) }),
              h("span", null, "Liens")
            ),
            h("label", { className: "flex items-center gap-1.5 text-xs cursor-pointer" },
              h("input", { type: "checkbox", checked: showCritical, onChange: (e) => setShowCritical(e.target.checked) }),
              h("span", null, t.criticalPath)
            ),
            suggestions.length > 0 && h("button", { className: "mp-btn", style: { padding: "5px 10px", fontSize: "11px" }, onClick: () => setScreen("builder") }, `Suggestions (${suggestions.length})`),
            h("button", { className: "mp-btn ghost", onClick: exportSvgGraph }, t.exportSvg)
          )
        ),

        // Graph + Impact Drawer
        h("div", { className: "grid grid-cols-1 xl:grid-cols-12 gap-4 items-start" },
          h("div", { className: `mp-canvas-bg p-3 overflow-auto ${selectedId ? "xl:col-span-8" : "xl:col-span-12"}` },
            h("svg", {
              ref: svgRef,
              viewBox: `0 0 ${layout.width} ${layout.height}`,
              style: { width: `${Math.round(zoom * 100)}%`, minWidth: "680px", height: "auto" },
              role: "img",
              "aria-label": "Graphe interactif de dépendances IAM (glisser-déposer libre)",
              onPointerMove: (ev) => {
                const dr = dragRef.current;
                if (!dr) return;
                const pt = svgClientToPoint(ev.clientX, ev.clientY);
                if (Math.abs(pt.x - dr.startPt.x) > 3 || Math.abs(pt.y - dr.startPt.y) > 3) dr.moved = true;
                const nx = Math.max(8, Math.min(layout.width - dr.w - 8, dr.origX + (pt.x - dr.startPt.x)));
                const ny = Math.max(42, Math.min(layout.height - dr.h - 8, dr.origY + (pt.y - dr.startPt.y)));
                setCustomPositions((prev) => ({ ...prev, [dr.id]: { x: Math.round(nx), y: Math.round(ny) } }));
              },
              onPointerUp: () => {
                const dr = dragRef.current;
                if (dr && !dr.moved) {
                  setSelectedId((prev) => (prev === dr.id ? null : dr.id));
                }
                dragRef.current = null;
              },
              onPointerLeave: () => { dragRef.current = null; },
              onClick: (ev) => { if (ev.target.tagName === "svg") setSelectedId(null); }
            },
              h("defs", null,
                h("marker", { id: "mp-arr", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" },
                  h("path", { d: "M2 1L8 5L2 9", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" })
                )
              ),
              // Swimlane Wave Columns
              plan.waves.map((w, idx) =>
                h("g", { key: w.index },
                  h("rect", {
                    x: layout.padX + idx * layout.colW - 14,
                    y: 10,
                    width: layout.nodeW + 28,
                    height: layout.height - 20,
                    rx: 12,
                    fill: idx % 2 === 0 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.005)",
                    stroke: "var(--border)",
                    strokeDasharray: "4 4"
                  }),
                  h("text", {
                    x: layout.padX + idx * layout.colW + layout.nodeW / 2,
                    y: 30,
                    textAnchor: "middle",
                    fontSize: 12,
                    fontWeight: 700,
                    fill: "var(--accent)"
                  }, `Vague ${w.index} · J${w.startDay}–J${w.endDay}`)
                )
              ),
              // Bezier Edges + Dependency Type Pills
              plan.graph.edges.map((ed, idx) => {
                const p1 = effectivePositions[ed.from];
                const p2 = effectivePositions[ed.to];
                if (!p1 || !p2) return null;
                const x1 = p1.x + p1.w;
                const y1 = p1.cy;
                const x2 = p2.x - 5;
                const y2 = p2.cy;
                const dx = Math.max(44, Math.abs(x2 - x1) * 0.5);
                const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;

                const wFrom = plan.nodeWave[ed.from] ?? 0;
                const wTo = plan.nodeWave[ed.to] ?? 0;
                const isFlow = waveStep >= 0 && wTo === waveStep && wFrom < waveStep;
                const isCrit = showCritical && critSet.has(ed.from) && critSet.has(ed.to);
                const isImp = selectedId && (ed.from === selectedId || dnSet.has(ed.from) || ed.to === selectedId || upSet.has(ed.to));

                let cls = "mp-edge";
                if (isImp) cls += " impact-edge";
                else if (isFlow) cls += " active-flow";
                else if (isCrit) cls += " critical-edge";

                return h("g", { key: idx },
                  h("path", { d, className: cls, markerEnd: "url(#mp-arr)" }),
                  showEdgeLabels && h("g", { transform: `translate(${mx}, ${my})` },
                    h("rect", { x: -24, y: -8, width: 48, height: 16, rx: 6, fill: "var(--bg-elevated)", stroke: DEP_COLORS[ed.type] || "var(--border)", strokeWidth: 0.9 }),
                    h("text", { x: 0, y: 3, textAnchor: "middle", fontSize: 8.5, fontFamily: "JetBrains Mono", fill: DEP_COLORS[ed.type] || "var(--text-muted)" }, ed.type.slice(0, 7))
                  )
                );
              }),
              // Draggable n8n-Style Nodes with Left Type Bar & Ports
              components.map((c) => {
                const pos = effectivePositions[c.id];
                if (!pos) return null;
                const w = plan.nodeWave[c.id] ?? 0;
                const isSel = selectedId === c.id;
                const isDown = dnSet.has(c.id);
                const isUp = upSet.has(c.id);
                const isCrit = showCritical && critSet.has(c.id);
                const typeCol = TYPE_COLORS[c.type] || "#94a3b8";

                let fill = "var(--bg-elevated)";
                let stroke = STATUS_META[c.status]?.stroke || "var(--border)";
                let running = false;

                if (waveStep >= 0) {
                  if (w < waveStep) { fill = "rgba(16,185,129,0.22)"; stroke = "#10b981"; }
                  else if (w === waveStep) { fill = "rgba(245,158,11,0.22)"; stroke = "#f59e0b"; running = true; }
                }
                if (isSel || isDown) { fill = "rgba(244,63,94,0.22)"; stroke = "#fb7185"; running = false; }
                else if (isUp) { fill = "rgba(56,189,248,0.22)"; stroke = "#38bdf8"; }

                return h("g", {
                  key: c.id,
                  className: `mp-node-group ${running ? "mp-node-running" : ""}`,
                  tabIndex: 0,
                  role: "button",
                  "aria-label": `${c.name} vague ${w}`,
                  onPointerDown: (ev) => {
                    ev.stopPropagation();
                    const pt = svgClientToPoint(ev.clientX, ev.clientY);
                    dragRef.current = { id: c.id, startPt: pt, origX: pos.x, origY: pos.y, w: pos.w, h: pos.h, moved: false };
                  },
                  onKeyDown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSelectedId(isSel ? null : c.id); } }
                },
                  h("rect", {
                    x: pos.x, y: pos.y, width: pos.w, height: pos.h, rx: 10,
                    className: "mp-node-rect", fill, stroke,
                    strokeWidth: isSel || isCrit ? 2.2 : 1.2,
                    strokeDasharray: plan.cycles.some((cy) => cy.ids.includes(c.id)) ? "4 3" : undefined
                  }),
                  h("rect", { x: pos.x + 1, y: pos.y + 6, width: 4, height: pos.h - 12, rx: 2, fill: typeCol }),
                  h("circle", { cx: pos.x, cy: pos.cy, r: 4, fill: "var(--bg-root)", stroke: "var(--accent)", strokeWidth: 1.5 }),
                  h("circle", { cx: pos.x + pos.w, cy: pos.cy, r: 4, fill: "var(--bg-root)", stroke: "var(--accent-2)", strokeWidth: 1.5 }),
                  h("text", { x: pos.x + 14, y: pos.y + 22, fontSize: 12.5, fontWeight: 700, fill: "var(--text-main)" }, c.name.slice(0, 19)),
                  h("text", { x: pos.x + 14, y: pos.y + 40, fontSize: 10, fontFamily: "JetBrains Mono", fill: "var(--text-muted)" },
                    `${c.type} · ${c.protocol} · ${c.durationDays}j`),
                  h("text", { x: pos.x + pos.w - 10, y: pos.y + 53, textAnchor: "end", fontSize: 9.5, fontFamily: "JetBrains Mono", fill: typeCol },
                    `R${plan.risks[c.id]?.score ?? 0}`)
                );
              })
            )
          ),

          // Impact & Delay Simulator Drawer
          selectedId && plan.graph.byId[selectedId] && h("div", { className: "mp-card xl:col-span-4 space-y-3" },
            h("div", { className: "flex items-start justify-between gap-2" },
              h("div", null,
                h("div", { className: "text-[11px] font-mono", style: { color: "var(--accent)" } }, `${selectedId} · Vague ${plan.nodeWave[selectedId]}`),
                h("h3", { className: "text-base font-extrabold" }, plan.graph.byId[selectedId].name)
              ),
              h("button", { className: "mp-btn ghost", onClick: () => setSelectedId(null) }, "✕")
            ),
            h("div", { className: "text-xs space-y-1.5" },
              h("div", null, h("strong", null, "Dépend de (Amont) : "), selectedImpact?.upIds.length ? selectedImpact.upIds.map((id) => plan.graph.byId[id]?.name || id).join(", ") : "Aucun (Socle Vague 0)"),
              h("div", null, h("strong", null, "Bloque en cas de retard (Aval) : "), selectedImpact?.downIds.length ? selectedImpact.downIds.map((id) => plan.graph.byId[id]?.name || id).join(", ") : "Aucun descendant")
            ),
            h("div", { className: "p-3 rounded-xl space-y-2", style: { background: "var(--bg-input)", border: "1px solid var(--border)" } },
              h("div", { className: "text-xs font-bold" }, "Simulateur d'impact de retard"),
              h("div", { className: "flex items-center gap-2" },
                h("span", { className: "text-xs" }, "Retard (jours) :"),
                h("input", { type: "number", className: "mp-input w-20", value: delayDays, min: 0, max: 90, onChange: (e) => setDelayDays(Number(e.target.value) || 0) })
              ),
              delaySim && h("div", { className: "text-xs space-y-1" },
                h("div", null, `Fin projet : ${delaySim.baseTotalDays}j → `, h("strong", { style: { color: delaySim.deltaDays > 0 ? "var(--bad)" : "var(--ok)" } }, `${delaySim.newTotalDays}j (+${delaySim.deltaDays}j)`)),
                h("div", { className: "text-[11px]", style: { color: "var(--text-muted)" } }, `Composants décalés (${delaySim.shifted.length}) : ${delaySim.shifted.map((s) => `${s.name} (+${s.shift}j)`).join(", ") || "aucun"}`)
              )
            )
          )
        ),

        // Dynamic Pedagogical Explanation Bar
        h("div", { className: "mp-card py-2.5 text-xs flex flex-wrap items-center justify-between gap-2", "aria-live": "polite" },
          h("span", { style: { color: "var(--text-main)" } },
            selectedId && plan.graph.byId[selectedId]
              ? `${plan.graph.byId[selectedId].name} dépend de : ${selectedImpact?.upIds.map((id) => plan.graph.byId[id]?.name || id).join(", ") || "rien (point de départ Vague 0)"}. S'il prend du retard, il bloque : ${selectedImpact?.downIds.map((id) => plan.graph.byId[id]?.name || id).join(", ") || "aucun composant"}.`
              : waveStep < 0
              ? "Lancez la migration avec « Vague suivante » ou « Lecture auto », ou cliquez sur un composant (ou « Simuler Retard Critique ») pour voir ce qu'il bloque."
              : K.WAVE_NARRATIVES[Math.min(waveStep, K.WAVE_NARRATIVES.length - 1)]
          ),
          h("button", { className: "mp-btn ghost", style: { padding: "4px 9px", fontSize: "11px" }, onClick: () => setScreen("help") }, "Guide complet →")
        )
      );
    }

    // ── Screen: Assistant Plan & Suggestions Contextuelles ───────────────────
    function renderBuilderScreen() {
      const quickTemplates = [
        { label: "+ Source RH", type: "source_rh", name: "Source RH", protocol: "API", dur: 5 },
        { label: "+ Annuaire AD", type: "annuaire", name: "Annuaire AD", protocol: "LDAP", dur: 8 },
        { label: "+ IdP / SSO", type: "idp", name: "IdP / SSO", protocol: "OIDC", dur: 8 },
        { label: "+ MFA / FIDO2", type: "mfa", name: "MFA FIDO2", protocol: "OIDC", dur: 4 },
        { label: "+ Moteur IGA", type: "iga", name: "Moteur IGA", protocol: "SCIM", dur: 12 },
        { label: "+ Coffre PAM", type: "pam", name: "Coffre PAM", protocol: "LDAP", dur: 10 },
        { label: "+ ITSM", type: "itsm", name: "ServiceNow ITSM", protocol: "SAML", dur: 6 },
        { label: "+ App Métier", type: "app", name: "Nouvelle App", protocol: "SAML", dur: 5 },
        { label: "+ Compte Service", type: "service_account", name: "Compte Service", protocol: "API", dur: 3 }
      ];

      function addTemplate(tpl) {
        const idx = components.length + 1;
        const id = `${tpl.type.slice(0, 4)}_${idx}`;
        setComponents((prev) => [
          ...prev,
          { id, name: `${tpl.name} ${idx}`, type: tpl.type, dependsOn: [], protocol: tpl.protocol, owner: "IAM", criticality: 4, complexity: 3, durationDays: tpl.dur, status: "todo", notes: "" }
        ]);
        notify(`${tpl.name} ajouté — vérifiez les suggestions ci-dessous`);
      }

      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card space-y-3" },
          h("div", { className: "flex flex-wrap items-center justify-between gap-2" },
            h("div", null,
              h("h3", { className: "text-sm font-extrabold" }, "Assistant de Construction de Plan IAM (Blocs Rapides)"),
              h("p", { className: "text-xs", style: { color: "var(--text-muted)" } }, "Ajoutez des composants types ; le moteur détecte automatiquement les dépendances IAM manquantes selon votre architecture.")
            ),
            h("button", { className: "mp-btn ghost", onClick: () => setScreen("graph") }, "Voir le Graphe →")
          ),
          h("div", { className: "flex flex-wrap gap-2" },
            quickTemplates.map((tpl) =>
              h("button", { key: tpl.label, className: "mp-btn ghost", onClick: () => addTemplate(tpl) }, tpl.label)
            )
          )
        ),

        h("div", { className: "mp-card space-y-3" },
          h("div", { className: "flex flex-wrap items-center justify-between gap-2" },
            h("div", null,
              h("h3", { className: "text-sm font-extrabold" }, `Suggestions Contextuelles de Dépendances (${suggestions.length})`),
              h("p", { className: "text-xs", style: { color: "var(--text-muted)" } }, "Basées sur le rôle IAM de chaque composant (auth, data, provisioning, secrets).")
            ),
            suggestions.length > 0 && h("button", { className: "mp-btn", onClick: applyAllSuggestions }, `Tout appliquer (${suggestions.length})`)
          ),
          suggestions.length === 0
            ? h("div", { className: "text-xs p-3 rounded-lg", style: { background: "var(--bg-input)", color: "var(--ok)" } },
                "Toutes les dépendances IAM recommandées sont déjà reliées dans votre plan.")
            : h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-2.5" },
                suggestions.map((s, i) =>
                  h("div", { key: i, className: "p-3 rounded-xl border flex items-start justify-between gap-3", style: { borderColor: "var(--border)", background: "var(--bg-input)" } },
                    h("div", { className: "space-y-1 text-xs" },
                      h("div", { className: "font-bold" },
                        h("span", { style: { color: "var(--accent)" } }, s.fromName),
                        " → ",
                        h("span", { style: { color: "var(--accent-2)" } }, s.targetName),
                        " ",
                        h("span", { className: "font-mono text-[10px] px-1.5 py-0.5 rounded", style: { background: "var(--accent-soft)", color: DEP_COLORS[s.depType] || "var(--accent)" } }, s.depType)
                      ),
                      h("div", { style: { color: "var(--text-muted)" } }, s.reason)
                    ),
                    h("button", { className: "mp-btn", style: { padding: "5px 10px", fontSize: "11px" }, onClick: () => applySuggestion(s) }, "+ Appliquer")
                  )
                )
              )
        )
      );
    }

    // ── Screen 2: Import & Validation ────────────────────────────────────────
    function renderImportScreen() {
      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card flex flex-wrap items-center justify-between gap-3" },
          h("div", null,
            h("h3", { className: "text-sm font-extrabold" }, "Import CSV / XLSX & Validation des Liens"),
            h("p", { className: "text-xs", style: { color: "var(--text-muted)" } }, "En-têtes : id, name, type, depends_on (ex: ann:auth;hr:data), protocol, owner, criticality, complexity, duration_days, notes")
          ),
          h("div", { className: "flex flex-wrap gap-2" },
            h("button", { className: "mp-btn", onClick: () => fileRef.current?.click() }, "Importer CSV / XLSX"),
            h("button", { className: "mp-btn ghost", onClick: () => downloadBlob(new Blob(["\uFEFF" + K.SCENARIOS.b13_jeu1.csv], { type: "text/csv;charset=utf-8;" }), "IAM_Migration_Template.csv") }, "Modèle CSV")
          )
        ),

        // Quick Add Component
        h("div", { className: "mp-card space-y-2" },
          h("div", { className: "text-xs font-bold" }, "Ajouter un composant manuellement"),
          h("div", { className: "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2" },
            h("input", { className: "mp-input", placeholder: "id (ex: app2)", value: newComp.id, onChange: (e) => setNewComp({ ...newComp, id: e.target.value }) }),
            h("input", { className: "mp-input", placeholder: "Nom", value: newComp.name, onChange: (e) => setNewComp({ ...newComp, name: e.target.value }) }),
            h("select", { className: "mp-select", value: newComp.type, onChange: (e) => setNewComp({ ...newComp, type: e.target.value }) }, K.COMPONENT_TYPES.map((tp) => h("option", { key: tp, value: tp }, tp))),
            h("input", { className: "mp-input", placeholder: "dépend_de (id)", value: newComp.depTarget, onChange: (e) => setNewComp({ ...newComp, depTarget: e.target.value }) }),
            h("select", { className: "mp-select", value: newComp.depType, onChange: (e) => setNewComp({ ...newComp, depType: e.target.value }) }, K.DEP_TYPES.map((d) => h("option", { key: d.id, value: d.id }, d.id))),
            h("select", { className: "mp-select", value: newComp.protocol, onChange: (e) => setNewComp({ ...newComp, protocol: e.target.value }) }, Object.keys(K.PROTOCOLS).map((p) => h("option", { key: p, value: p }, p))),
            h("input", { type: "number", className: "mp-input", min: 1, max: 90, value: newComp.durationDays, onChange: (e) => setNewComp({ ...newComp, durationDays: Number(e.target.value) || 1 }) }),
            h("button", {
              className: "mp-btn justify-center",
              onClick: () => {
                if (!newComp.id.trim()) return notify("ID requis");
                const deps = newComp.depTarget.trim() ? [{ targetId: newComp.depTarget.trim(), type: newComp.depType }] : [];
                setComponents((prev) => [...prev, { ...newComp, id: newComp.id.trim(), name: newComp.name.trim() || newComp.id.trim(), dependsOn: deps, status: "todo", notes: "" }]);
                setNewComp({ ...newComp, id: "", name: "", depTarget: "" });
                notify("Composant ajouté");
              }
            }, "+ Ajouter")
          )
        ),

        // Validation Issues
        plan.issues.length > 0 && h("div", { className: "mp-card space-y-2" },
          h("div", { className: "text-xs font-bold", style: { color: "var(--warn)" } }, `Validation (${plan.issues.length} alertes)`),
          h("div", { className: "space-y-1 max-h-36 overflow-y-auto text-xs" },
            plan.issues.map((is, idx) =>
              h("div", { key: idx, className: "flex items-center gap-2", style: { color: is.level === "error" ? "var(--bad)" : "var(--warn)" } },
                h("span", { className: "font-mono font-bold" }, `[${is.level.toUpperCase()}]`),
                h("span", null, is.message)
              )
            )
          )
        ),

        // Component Table
        h("div", { className: "mp-card p-0 overflow-x-auto" },
          h("table", { className: "mp-table" },
            h("thead", null, h("tr", null, h("th", null, "ID"), h("th", null, "Nom"), h("th", null, "Type"), h("th", null, "Dépendances"), h("th", null, "Protocole"), h("th", null, "Durée"), h("th", null, "Actions"))),
            h("tbody", null,
              components.map((c) =>
                h("tr", { key: c.id },
                  h("td", { className: "font-mono font-bold" }, c.id),
                  h("td", null, c.name),
                  h("td", null, c.type),
                  h("td", { className: "font-mono text-xs" }, (c.dependsOn || []).map((d) => `${d.targetId}:${d.type}`).join("; ") || "—"),
                  h("td", null, c.protocol),
                  h("td", null, `${c.durationDays}j`),
                  h("td", null, h("button", { className: "mp-btn ghost", onClick: () => setComponents((prev) => prev.filter((x) => x.id !== c.id)) }, "Suppr"))
                )
              )
            )
          )
        )
      );
    }

    // ── Screen 3: Plan & Gantt ───────────────────────────────────────────────
    function renderPlanScreen() {
      const maxD = Math.max(1, plan.totalDays);
      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card flex flex-wrap items-center justify-between gap-2" },
          h("div", { className: "text-sm font-extrabold" }, `Plan par Vagues & Gantt (${plan.waves.length} vagues · ${plan.totalDays} jours)`),
          h("div", { className: "flex flex-wrap gap-2" },
            h("button", { className: "mp-btn ghost", onClick: exportCsvPlan }, t.exportCsv),
            h("button", { className: "mp-btn", onClick: exportXlsxWorkbook }, t.exportXlsx),
            h("button", { className: "mp-btn ghost", onClick: exportReportHtml }, t.exportReport)
          )
        ),

        h("div", { className: "mp-card p-0 overflow-x-auto" },
          h("table", { className: "mp-table" },
            h("thead", null, h("tr", null, h("th", null, "Vague"), h("th", null, "Composant"), h("th", null, "Owner"), h("th", null, "ES → EF"), h("th", null, "Marge"), h("th", { style: { width: "260px" } }, "Gantt"))),
            h("tbody", null,
              components.map((c) => {
                const sc = plan.schedule[c.id] || { es: 0, ef: 0, slack: 0 };
                const leftPct = Math.round((sc.es / maxD) * 100);
                const widthPct = Math.max(4, Math.round(((sc.ef - sc.es) / maxD) * 100));
                const isCrit = sc.slack === 0;
                return h("tr", { key: c.id },
                  h("td", { className: "font-mono font-bold" }, `V${plan.nodeWave[c.id] ?? 0}`),
                  h("td", null, h("div", { className: "font-bold" }, c.name), h("div", { className: "text-[11px]", style: { color: "var(--text-muted)" } }, `${c.id} · ${c.protocol}`)),
                  h("td", null, c.owner),
                  h("td", { className: "font-mono text-xs" }, `J${sc.es} → J${sc.ef}`),
                  h("td", { className: "font-mono text-xs" }, isCrit ? h("span", { style: { color: "var(--bad)", fontWeight: 700 } }, "0j (Critique)") : `${sc.slack}j`),
                  h("td", null,
                    h("div", { className: "w-full h-5 rounded bg-black/20 relative overflow-hidden" },
                      h("div", { className: "h-full rounded", style: { marginLeft: `${leftPct}%`, width: `${widthPct}%`, background: isCrit ? "var(--accent)" : "var(--accent-2)" } })
                    )
                  )
                );
              })
            )
          )
        ),

        // Go / No-Go Checklist
        h("div", { className: "mp-card space-y-2" },
          h("div", { className: "text-sm font-extrabold" }, "Checklist Go / No-Go par Vague (B.8)"),
          h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-2 text-xs" },
            K.WAVE_CHECKLISTS.gonogo.map((item, i) =>
              h("label", { key: i, className: "flex items-start gap-2" },
                h("input", { type: "checkbox", className: "mt-0.5" }),
                h("span", null, item)
              )
            )
          )
        )
      );
    }

    // ── Screen 4: Execution Tracking ─────────────────────────────────────────
    function renderTrackingScreen() {
      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card p-0 overflow-x-auto" },
          h("table", { className: "mp-table" },
            h("thead", null, h("tr", null, h("th", null, "Vague"), h("th", null, "Composant"), h("th", null, "Dépendances"), h("th", null, "Statut"))),
            h("tbody", null,
              components.map((c) =>
                h("tr", { key: c.id },
                  h("td", { className: "font-mono font-bold" }, `V${plan.nodeWave[c.id] ?? 0}`),
                  h("td", null, h("div", { className: "font-bold" }, c.name), h("div", { className: "text-[11px]", style: { color: "var(--text-muted)" } }, c.owner)),
                  h("td", { className: "text-xs font-mono" }, (c.dependsOn || []).map((d) => `${d.targetId} (${plan.graph.byId[d.targetId]?.status || "?"})`).join(", ") || "Aucune"),
                  h("td", null,
                    h("select", { className: "mp-select", value: c.status, onChange: (e) => updateCompStatus(c.id, e.target.value) },
                      Object.entries(STATUS_META).map(([k, v]) => h("option", { key: k, value: k }, `${v.icon} ${v.label}`))
                    )
                  )
                )
              )
            )
          )
        ),
        derogations.length > 0 && h("div", { className: "mp-card space-y-2" },
          h("div", { className: "text-xs font-bold", style: { color: "var(--warn)" } }, "Journal des dérogations d'ordre"),
          derogations.map((d, i) => h("div", { key: i, className: "text-xs font-mono" }, `[${d.time}] ${d.msg}`))
        )
      );
    }

    // ── Screen 5: Cycles & Risks ─────────────────────────────────────────────
    function renderCyclesScreen() {
      const sortedRisks = [...components].sort((a, b) => (plan.risks[b.id]?.score || 0) - (plan.risks[a.id]?.score || 0));
      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card space-y-2" },
          h("h3", { className: "text-sm font-extrabold" }, `Cycles Détectés (${plan.cycles.length})`),
          plan.cycles.length === 0
            ? h("div", { className: "text-xs", style: { color: "var(--ok)" } }, "Aucun cycle détecté — le graphe de dépendances est un DAG valide.")
            : plan.cycles.map((cy, i) =>
                h("div", { key: i, className: "p-3 rounded-xl border text-xs space-y-1", style: { borderColor: "var(--bad)" } },
                  h("div", { className: "font-bold", style: { color: "var(--bad)" } }, `Groupe cyclique : ${cy.ids.join(" ↔ ")}`),
                  h("div", null, `Ruptures recommandées (priorité gouvernance) : ${cy.suggestedBreaks.join(" | ")}`)
                )
              )
        ),
        h("div", { className: "mp-card p-0 overflow-x-auto" },
          h("table", { className: "mp-table" },
            h("thead", null, h("tr", null, h("th", null, "Composant"), h("th", null, "Score Risque"), h("th", null, "Niveau"), h("th", null, "Dépendants aval"), h("th", null, "Criticité / Protocole"))),
            h("tbody", null,
              sortedRisks.map((c) => {
                const r = plan.risks[c.id] || { score: 0, level: "low", fanOut: 0 };
                return h("tr", { key: c.id },
                  h("td", null, h("strong", null, c.name), h("div", { className: "text-[11px]", style: { color: "var(--text-muted)" } }, c.id)),
                  h("td", { className: "font-mono font-bold" }, `${r.score}/100`),
                  h("td", null, r.level.toUpperCase()),
                  h("td", { className: "font-mono" }, r.fanOut),
                  h("td", { className: "text-xs" }, `Crit ${c.criticality}/5 · ${c.protocol}`)
                );
              })
            )
          )
        )
      );
    }

    // ── Screen 6: Complete Guide & Knowledge Center (Part B) ───────────────────
    function renderHelpScreen() {
      const q = glossaryQuery.trim().toLowerCase();
      const gloss = K.GLOSSARY.filter((g) => !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
      const tabs = [
        { id: "method", label: "1. Méthode & Import CSV" },
        { id: "scenarios", label: "2. Scénarios & Simulations (6)" },
        { id: "protocols", label: "3. Dépendances, Protocoles & Risques" },
        { id: "cycles", label: "4. Cycles, Pièges & Référentiels" },
        { id: "glossary", label: "5. Glossaire IAM/IGA/PAM" }
      ];

      return h("div", { className: "space-y-4" },
        h("div", { className: "mp-card flex flex-wrap gap-2" },
          tabs.map((tb) =>
            h("button", { key: tb.id, className: helpTab === tb.id ? "mp-btn" : "mp-btn ghost", onClick: () => setHelpTab(tb.id) }, tb.label)
          )
        ),

        helpTab === "method" && h("div", { className: "space-y-4" },
          h("div", { className: "mp-card space-y-3" },
            h("h3", { className: "text-sm font-extrabold" }, "La Méthode en 5 Étapes (Règle unique des vagues)"),
            h("div", { className: "grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs" },
              K.METHOD_STEPS.map((st) =>
                h("div", { key: st.num, className: "p-3 rounded-xl border space-y-1", style: { borderColor: "var(--border)" } },
                  h("span", { className: "font-mono font-bold", style: { color: "var(--accent)" } }, `Étape ${st.num}`),
                  h("div", { className: "font-extrabold" }, st.title),
                  h("div", { style: { color: "var(--text-muted)" } }, st.desc)
                )
              )
            )
          ),
          h("div", { className: "mp-card space-y-2 text-xs" },
            h("div", { className: "flex flex-wrap items-center justify-between gap-2" },
              h("h3", { className: "text-sm font-extrabold" }, "Format d'Import CSV / XLSX & Sécurité Locale"),
              h("button", { className: "mp-btn", onClick: () => downloadBlob(new Blob(["\uFEFF" + K.SCENARIOS.b13_jeu1.csv], { type: "text/csv;charset=utf-8;" }), "IAM_Migration_Template.csv") }, "Télécharger Modèle CSV")
            ),
            h("p", null, "En-têtes attendus : ", h("code", { className: "font-mono", style: { color: "var(--accent)" } }, "id, name, type, depends_on, protocol, owner, criticality, complexity, duration_days, notes")),
            h("p", { style: { color: "var(--text-muted)" } }, "Syntaxe des dépendances (depends_on) : séparez par point-virgule ; sous la forme idCible:typeLien (ex: ann:auth;hr:data). Séparateur CSV (, ou ;) auto-détecté. Traitement 100 % navigateur (IndexedDB, 0 appel réseau, neutralisation d'injection de formules = + - @).")
          )
        ),

        helpTab === "scenarios" && h("div", { className: "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" },
          Object.entries(K.SCENARIOS).map(([key, sc]) =>
            h("div", { key, className: "mp-card flex flex-col justify-between gap-3" },
              h("div", { className: "space-y-1.5" },
                h("div", { className: "flex items-center justify-between gap-2" },
                  h("span", { className: "mp-pill", style: { background: "var(--accent-soft)", color: "var(--accent)" } }, sc.badge),
                  h("span", { className: "text-[11px] font-mono", style: { color: "var(--text-dim)" } }, `Cible sim: ${sc.simTargetId} (+${sc.simDelayDays}j)`)
                ),
                h("h4", { className: "text-sm font-extrabold" }, sc.name),
                h("p", { className: "text-xs", style: { color: "var(--text-muted)" } }, sc.summary)
              ),
              h("div", { className: "flex gap-2" },
                h("button", { className: "mp-btn flex-1 justify-center", onClick: () => loadScenario(key, true) }, "Charger & Simuler →"),
                h("button", { className: "mp-btn ghost", onClick: () => { loadScenario(key, false); setScreen("graph"); } }, "Graphe")
              )
            )
          )
        ),

        helpTab === "protocols" && h("div", { className: "space-y-4" },
          h("div", { className: "mp-card space-y-2" },
            h("h3", { className: "text-sm font-extrabold" }, "Les 5 Types de Dépendances IAM (B.3)"),
            h("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs" },
              K.DEP_TYPES.map((d) =>
                h("div", { key: d.id, className: "p-2.5 rounded-lg border", style: { borderColor: "var(--border)" } },
                  h("div", { className: "font-bold", style: { color: d.col } }, d.labelFr),
                  h("div", { className: "mt-0.5" }, d.q),
                  h("div", { style: { color: "var(--text-muted)" } }, `Ex : ${d.ex}`)
                )
              )
            )
          ),
          h("div", { className: "mp-card p-0 overflow-x-auto" },
            h("table", { className: "mp-table" },
              h("thead", null, h("tr", null, h("th", null, "Protocole"), h("th", null, "Usage"), h("th", null, "Complexité (0–1)"), h("th", null, "Points d'attention"))),
              h("tbody", null,
                Object.entries(K.PROTOCOLS).map(([p, info]) =>
                  h("tr", { key: p }, h("td", { className: "font-mono font-bold" }, p), h("td", null, info.usage), h("td", { className: "font-mono" }, info.complexity), h("td", { className: "text-xs", style: { color: "var(--text-muted)" } }, info.notes))
                )
              )
            )
          ),
          h("div", { className: "mp-card space-y-1.5 text-xs" },
            h("h3", { className: "text-sm font-extrabold" }, "Formule Transparente du Score de Risque (B.11)"),
            h("div", { className: "font-mono p-2 rounded", style: { background: "var(--bg-input)", color: "var(--accent)" } }, "score = arrondi(100 × (0.35 × fanOut + 0.25 × criticité + 0.25 × complexité + 0.15 × profondeur))"),
            h("div", { style: { color: "var(--text-muted)" } }, "Niveaux : 0–33 Faible · 34–66 Moyen · 67–100 Élevé. Plus un composant bloque de descendants (fanOut), plus il doit être sécurisé tôt.")
          )
        ),

        helpTab === "cycles" && h("div", { className: "space-y-4" },
          h("div", { className: "mp-card p-0 overflow-x-auto" },
            h("table", { className: "mp-table" },
              h("thead", null, h("tr", null, h("th", null, "Cycle courant (B.6)"), h("th", null, "Pourquoi"), h("th", null, "Contournement recommandé"))),
              h("tbody", null,
                K.CYCLE_WORKAROUNDS.map((c) => h("tr", { key: c.cycle }, h("td", { className: "font-bold" }, c.cycle), h("td", null, c.why), h("td", { style: { color: "var(--accent-2)" } }, c.fix)))
              )
            )
          ),
          h("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-4" },
            h("div", { className: "mp-card space-y-2 text-xs" },
              h("h3", { className: "text-sm font-extrabold" }, "9 Pièges Fréquents (B.9)"),
              h("ul", { className: "list-disc pl-4 space-y-1", style: { color: "var(--text-muted)" } }, K.PITFALLS.map((p, i) => h("li", { key: i }, p)))
            ),
            h("div", { className: "mp-card space-y-2 text-xs" },
              h("h3", { className: "text-sm font-extrabold" }, "Référentiels & Stratégies (B.5 / B.12)"),
              K.STANDARDS.map((s) => h("div", { key: s.ref, className: "p-2 rounded border", style: { borderColor: "var(--border)" } }, h("strong", null, `${s.ref} : `), s.scope)),
              K.STRATEGIES.map((st) => h("div", { key: st.name, className: "p-2 rounded border", style: { borderColor: "var(--border)" } }, h("strong", null, `${st.name} : `), st.pros))
            )
          )
        ),

        helpTab === "glossary" && h("div", { className: "mp-card space-y-3" },
          h("div", { className: "flex items-center justify-between gap-2" },
            h("h3", { className: "text-sm font-extrabold" }, "Glossaire IAM / IGA / PAM (B.1)"),
            h("input", { className: "mp-input w-56", placeholder: "Rechercher un terme...", value: glossaryQuery, onChange: (e) => setGlossaryQuery(e.target.value) })
          ),
          h("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-2 text-xs" },
            gloss.map((g) => h("div", { key: g.term, className: "p-2.5 rounded-lg border", style: { borderColor: "var(--border)" } }, h("strong", { style: { color: "var(--accent)" } }, `${g.term} : `), g.def))
          )
        )
      );
    }

    return h("div", { className: "mp-shell" },
      h("input", { ref: fileRef, type: "file", accept: ".csv,.xlsx,.xls", className: "hidden", onChange: handleImport }),
      h("input", { ref: jsonRef, type: "file", accept: ".json", className: "hidden", onChange: async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (Array.isArray(d.components)) setComponents(d.components); notify("Projet JSON restauré"); } catch { notify("JSON invalide"); } e.target.value = ""; } }),

      // Sidebar
      h("aside", { className: "mp-sidebar" },
        h("div", { className: "px-2 pb-3 mb-2 border-b", style: { borderColor: "var(--border)" } },
          h("div", { className: "text-sm font-extrabold", style: { color: "var(--accent)" } }, "Yousecops"),
          h("div", { className: "text-xs font-bold" }, "IAM-Migration-Planner"),
          h("div", { className: "text-[10px] mt-0.5", style: { color: "var(--text-dim)" } }, "IndexedDB · 100% Client-Side")
        ),
        Object.entries(t.screens).map(([id, label]) =>
          h("button", { key: id, className: `mp-nav-btn ${screen === id ? "active" : ""}`, onClick: () => setScreen(id) },
            h("span", null, label)
          )
        ),
        h("div", { className: "mt-auto pt-3 border-t space-y-2 px-1", style: { borderColor: "var(--border)" } },
          h("select", { className: "mp-select w-full text-xs", onChange: (e) => { if (e.target.value) loadScenario(e.target.value); } },
            h("option", { value: "" }, "Charger un scénario..."),
            Object.entries(K.SCENARIOS).map(([k, v]) => h("option", { key: k, value: k }, v.name))
          ),
          h("button", {
            className: "mp-btn ghost w-full justify-center text-xs",
            onClick: async () => { await E.clearProject(); loadScenario("b13_jeu1"); notify("IndexedDB réinitialisé"); }
          }, t.clearAll)
        )
      ),

      // Main
      h("div", { className: "mp-main" },
        h("header", { className: "mp-topbar" },
          h("div", null,
            h("h1", { className: "text-base font-extrabold" }, t.title),
            h("p", { className: "text-xs", style: { color: "var(--text-muted)" } }, t.subtitle)
          ),
          h("div", { className: "flex flex-wrap items-center gap-2" },
            h("select", { className: "mp-select text-xs", value: theme, onChange: (e) => setTheme(e.target.value) },
              THEMES.map((th) => h("option", { key: th.id, value: th.id }, th.label))
            ),
            h("button", { className: "mp-btn ghost", onClick: () => setLang((l) => (l === "fr" ? "en" : "fr")) }, lang.toUpperCase()),
            h("button", { className: "mp-btn ghost", onClick: () => downloadBlob(new Blob([JSON.stringify({ schemaVersion: 1, components }, null, 2)], { type: "application/json" }), "Yousecops_IAM_Migration_Backup.json") }, t.exportJson),
            h("button", { className: "mp-btn", onClick: exportXlsxWorkbook }, t.exportXlsx)
          )
        ),
        h("div", { className: "mp-content" },
          screen === "graph" && renderGraphScreen(),
          screen === "builder" && renderBuilderScreen(),
          screen === "import" && renderImportScreen(),
          screen === "plan" && renderPlanScreen(),
          screen === "tracking" && renderTrackingScreen(),
          screen === "cycles" && renderCyclesScreen(),
          screen === "help" && renderHelpScreen()
        )
      ),

      toastMsg && h("div", { className: "fixed bottom-5 right-5 z-50 px-4 py-2 rounded-xl text-xs font-bold shadow-lg", style: { background: "var(--bg-elevated)", border: "1px solid var(--border-strong)", color: "var(--accent)" } }, toastMsg)
    );
  }

  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
})();
