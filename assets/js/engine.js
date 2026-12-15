/* ============================================================================
   Yousecops-IAM-Migration-Planner — Isolated Graph, Waves, Tarjan SCC & CPM Engine
   Pure deterministic functions (0 React dependency; works in Node & Browser)
   ============================================================================ */
(() => {
  const KNOWLEDGE =
    typeof window !== "undefined" && window.IAM_KNOWLEDGE
      ? window.IAM_KNOWLEDGE
      : typeof require === "function"
      ? require("./knowledge.js")
      : { PROTOCOLS: {} };

  const VALID_DEP_TYPES = new Set(["data", "auth", "provisioning", "governance", "secrets", "other"]);
  const BREAK_PRIORITY = { governance: 1, other: 2, data: 3, provisioning: 4, auth: 5, secrets: 6 };

  function sanitizeCell(val) {
    const s = String(val ?? "");
    return /^[=+\-@]/.test(s) ? `'${s}` : s;
  }

  function validate(components) {
    const issues = [];
    const seen = new Set();
    const ids = new Set();

    components.forEach((c) => {
      const id = String(c.id || "").trim();
      if (!id) {
        issues.push({ level: "error", code: "EMPTY_ID", message: `Composant "${c.name || "?"}" sans identifiant.` });
        return;
      }
      if (seen.has(id)) {
        issues.push({ level: "error", code: "DUP_ID", componentId: id, message: `Identifiant dupliqué : "${id}".` });
      }
      seen.add(id);
      ids.add(id);
    });

    const hasDependent = new Set();
    components.forEach((c) => {
      const id = String(c.id || "").trim();
      if (!id) return;
      if (c.criticality < 1 || c.criticality > 5) {
        issues.push({ level: "error", code: "BAD_CRIT", componentId: id, message: `${id} : criticité ${c.criticality} hors plage [1..5].` });
      }
      if (c.complexity < 1 || c.complexity > 5) {
        issues.push({ level: "error", code: "BAD_COMP", componentId: id, message: `${id} : complexité ${c.complexity} hors plage [1..5].` });
      }
      if (c.durationDays < 0) {
        issues.push({ level: "error", code: "NEG_DUR", componentId: id, message: `${id} : durée négative (${c.durationDays}j).` });
      }
      if (c.durationDays === 0) {
        issues.push({ level: "warning", code: "ZERO_DUR", componentId: id, message: `${id} : durée nulle (0j).` });
      }

      let hasAuth = false;
      let hasSecrets = false;
      (c.dependsOn || []).forEach((d) => {
        if (d.targetId === id) {
          issues.push({ level: "error", code: "SELF_DEP", componentId: id, message: `${id} dépend de lui-même.` });
        } else if (!ids.has(d.targetId)) {
          issues.push({ level: "error", code: "UNKNOWN_DEP", componentId: id, message: `${id} : dépendance inconnue "${d.targetId}".` });
        } else {
          hasDependent.add(d.targetId);
        }
        if (d.inferredType) {
          issues.push({ level: "warning", code: "MISSING_DEP_TYPE", componentId: id, message: `${id} → ${d.targetId} : type de lien absent (défaut: other).` });
        }
        if (d.type === "auth") hasAuth = true;
        if (d.type === "secrets") hasSecrets = true;
      });

      if (c.type === "app" && !hasAuth) {
        issues.push({ level: "warning", code: "APP_NO_AUTH", componentId: id, message: `${id} (app) : aucune dépendance de type "auth".` });
      }
      if (c.type === "service_account" && !hasSecrets) {
        issues.push({ level: "warning", code: "SA_NO_SECRETS", componentId: id, message: `${id} (compte service) : aucune dépendance "secrets".` });
      }
    });

    components.forEach((c) => {
      if (c.id && (!c.dependsOn || c.dependsOn.length === 0) && !hasDependent.has(c.id)) {
        issues.push({ level: "warning", code: "ISOLATED", componentId: c.id, message: `${c.id} : composant isolé (aucun lien amont/aval).` });
      }
    });

    return issues;
  }

  function buildGraph(components) {
    const byId = {};
    const preds = {};
    const succs = {};
    const edges = [];
    const sorted = [...components].sort((a, b) => a.id.localeCompare(b.id));

    sorted.forEach((c) => {
      byId[c.id] = c;
      preds[c.id] = [];
      succs[c.id] = [];
    });

    sorted.forEach((c) => {
      (c.dependsOn || []).forEach((d) => {
        if (!byId[d.targetId] || d.targetId === c.id) return;
        preds[c.id].push({ id: d.targetId, type: d.type });
        succs[d.targetId].push({ id: c.id, type: d.type });
        edges.push({ from: d.targetId, to: c.id, type: d.type });
      });
    });

    Object.keys(preds).forEach((k) => {
      preds[k].sort((a, b) => a.id.localeCompare(b.id));
      succs[k].sort((a, b) => a.id.localeCompare(b.id));
    });

    return { byId, preds, succs, edges, ids: sorted.map((c) => c.id) };
  }

  // Iterative Tarjan SCC (safe up to 2000+ nodes without stack overflow)
  function findCycles(components, graph) {
    const indexMap = {};
    const lowMap = {};
    const onStack = {};
    const stack = [];
    const sccs = [];
    let index = 0;

    graph.ids.forEach((startId) => {
      if (indexMap[startId] !== undefined) return;
      const callStack = [{ v: startId, edgeIdx: 0 }];
      indexMap[startId] = lowMap[startId] = index++;
      stack.push(startId);
      onStack[startId] = true;

      while (callStack.length) {
        const frame = callStack[callStack.length - 1];
        const v = frame.v;
        const neighbors = graph.succs[v] || [];
        if (frame.edgeIdx < neighbors.length) {
          const w = neighbors[frame.edgeIdx++].id;
          if (indexMap[w] === undefined) {
            indexMap[w] = lowMap[w] = index++;
            stack.push(w);
            onStack[w] = true;
            callStack.push({ v: w, edgeIdx: 0 });
          } else if (onStack[w]) {
            lowMap[v] = Math.min(lowMap[v], indexMap[w]);
          }
        } else {
          callStack.pop();
          if (callStack.length) {
            const parent = callStack[callStack.length - 1].v;
            lowMap[parent] = Math.min(lowMap[parent], lowMap[v]);
          }
          if (lowMap[v] === indexMap[v]) {
            const comp = [];
            while (true) {
              const w = stack.pop();
              onStack[w] = false;
              comp.push(w);
              if (w === v) break;
            }
            comp.sort();
            sccs.push(comp);
          }
        }
      }
    });

    const nodeToScc = {};
    sccs.forEach((scc, i) => scc.forEach((id) => (nodeToScc[id] = i)));

    const cycles = [];
    sccs.forEach((scc) => {
      if (scc.length <= 1) return;
      const sccSet = new Set(scc);
      const internalEdges = graph.edges.filter((e) => sccSet.has(e.from) && sccSet.has(e.to));
      internalEdges.sort((a, b) => (BREAK_PRIORITY[a.type] || 9) - (BREAK_PRIORITY[b.type] || 9));
      const suggestedBreaks = internalEdges.slice(0, 2).map((e) => `${e.to} -> ${e.from} (${e.type})`);
      cycles.push({ ids: scc, suggestedBreaks });
    });

    return { cycles, sccs, nodeToScc };
  }

  function computeWaves(components, graph, cycleInfo) {
    const { sccs, nodeToScc } = cycleInfo;
    const sccPreds = sccs.map(() => new Set());
    const sccSuccs = sccs.map(() => new Set());

    graph.edges.forEach((e) => {
      const u = nodeToScc[e.from];
      const v = nodeToScc[e.to];
      if (u !== v) {
        sccPreds[v].add(u);
        sccSuccs[u].add(v);
      }
    });

    const inDeg = sccs.map((_, i) => sccPreds[i].size);
    const q = [];
    const sccWave = new Array(sccs.length).fill(0);
    for (let i = 0; i < sccs.length; i++) {
      if (inDeg[i] === 0) q.push(i);
    }

    let qHead = 0;
    while (qHead < q.length) {
      const u = q[qHead++];
      sccSuccs[u].forEach((v) => {
        sccWave[v] = Math.max(sccWave[v], sccWave[u] + 1);
        inDeg[v]--;
        if (inDeg[v] === 0) q.push(v);
      });
    }

    const nodeWave = {};
    let maxWave = 0;
    sccs.forEach((scc, i) => {
      const w = sccWave[i];
      maxWave = Math.max(maxWave, w);
      scc.forEach((id) => (nodeWave[id] = w));
    });

    const waves = [];
    for (let w = 0; w <= maxWave; w++) {
      const componentIds = graph.ids.filter((id) => nodeWave[id] === w);
      if (componentIds.length) waves.push({ index: w, componentIds });
    }
    return { waves, nodeWave, maxWave, sccPreds, sccSuccs };
  }

  function computeSchedule(components, graph, cycleInfo, waveInfo, extraDelay = {}) {
    const { sccs, nodeToScc } = cycleInfo;
    const { sccPreds, sccSuccs } = waveInfo;

    const sccDur = sccs.map((scc) =>
      scc.reduce((acc, id) => acc + Number(graph.byId[id].durationDays || 0) + Number(extraDelay[id] || 0), 0)
    );

    const inDeg = sccs.map((_, i) => sccPreds[i].size);
    const topo = [];
    const q = [];
    for (let i = 0; i < sccs.length; i++) if (inDeg[i] === 0) q.push(i);
    let qHead = 0;
    while (qHead < q.length) {
      const u = q[qHead++];
      topo.push(u);
      sccSuccs[u].forEach((v) => {
        inDeg[v]--;
        if (inDeg[v] === 0) q.push(v);
      });
    }

    const sccEs = new Array(sccs.length).fill(0);
    const sccEf = new Array(sccs.length).fill(0);
    topo.forEach((u) => {
      let maxPredEf = 0;
      sccPreds[u].forEach((p) => (maxPredEf = Math.max(maxPredEf, sccEf[p])));
      sccEs[u] = maxPredEf;
      sccEf[u] = maxPredEf + sccDur[u];
    });

    const totalDays = sccEf.length ? Math.max(...sccEf) : 0;
    const sccLs = new Array(sccs.length).fill(totalDays);
    const sccLf = new Array(sccs.length).fill(totalDays);

    [...topo].reverse().forEach((u) => {
      let minSuccLs = totalDays;
      if (sccSuccs[u].size > 0) {
        minSuccLs = Infinity;
        sccSuccs[u].forEach((v) => (minSuccLs = Math.min(minSuccLs, sccLs[v])));
      }
      sccLf[u] = minSuccLs;
      sccLs[u] = minSuccLs - sccDur[u];
    });

    const schedule = {};
    graph.ids.forEach((id) => {
      const si = nodeToScc[id];
      const slack = Math.max(0, sccLs[si] - sccEs[si]);
      schedule[id] = { es: sccEs[si], ef: sccEf[si], ls: sccLs[si], lf: sccLf[si], slack };
    });

    // Critical path ordered by wave then ES
    const criticalPath = graph.ids
      .filter((id) => schedule[id].slack === 0 && sccDur[nodeToScc[id]] > 0)
      .sort((a, b) => schedule[a].es - schedule[b].es || a.localeCompare(b));

    const waveWindows = waveInfo.waves.map((w) => {
      const startDay = Math.min(...w.componentIds.map((id) => schedule[id].es));
      const endDay = Math.max(...w.componentIds.map((id) => schedule[id].ef));
      return { ...w, startDay, endDay };
    });

    return { schedule, totalDays, criticalPath, waveWindows };
  }

  function impact(graph, startId) {
    const bfs = (adj) => {
      const dist = {};
      const q = [{ id: startId, depth: 0 }];
      const visited = new Set([startId]);
      let qHead = 0;
      while (qHead < q.length) {
        const cur = q[qHead++];
        (adj[cur.id] || []).forEach((n) => {
          if (!visited.has(n.id)) {
            visited.add(n.id);
            dist[n.id] = cur.depth + 1;
            q.push({ id: n.id, depth: cur.depth + 1 });
          }
        });
      }
      return dist;
    };
    const up = bfs(graph.preds);
    const down = bfs(graph.succs);
    return {
      upIds: Object.keys(up).sort(),
      downIds: Object.keys(down).sort(),
      upDepth: up,
      downDepth: down
    };
  }

  function simulateDelay(components, compId, delayDays) {
    const graph = buildGraph(components);
    const cycleInfo = findCycles(components, graph);
    const waveInfo = computeWaves(components, graph, cycleInfo);
    const base = computeSchedule(components, graph, cycleInfo, waveInfo, {});
    const sim = computeSchedule(components, graph, cycleInfo, waveInfo, { [compId]: Number(delayDays) || 0 });
    const shifted = graph.ids
      .filter((id) => sim.schedule[id].ef > base.schedule[id].ef)
      .map((id) => ({
        id,
        name: graph.byId[id].name,
        oldEf: base.schedule[id].ef,
        newEf: sim.schedule[id].ef,
        shift: sim.schedule[id].ef - base.schedule[id].ef
      }));
    return {
      baseTotalDays: base.totalDays,
      newTotalDays: sim.totalDays,
      deltaDays: sim.totalDays - base.totalDays,
      shifted
    };
  }

  function computeRisks(components, graph, cycleInfo, waveInfo, weights = { fanOut: 0.35, crit: 0.25, comp: 0.25, depth: 0.15 }) {
    const { sccs, nodeToScc } = cycleInfo;
    const { sccPreds, sccSuccs } = waveInfo;
    const numScc = sccs.length;
    const words = Math.max(1, Math.ceil(numScc / 32));
    const reach = Array.from({ length: numScc }, () => new Uint32Array(words));

    const inDeg = sccs.map((_, i) => sccPreds[i].size);
    const topo = [];
    const q = [];
    for (let i = 0; i < numScc; i++) if (inDeg[i] === 0) q.push(i);
    let qHead = 0;
    while (qHead < q.length) {
      const u = q[qHead++];
      topo.push(u);
      sccSuccs[u].forEach((v) => {
        inDeg[v]--;
        if (inDeg[v] === 0) q.push(v);
      });
    }

    for (let i = topo.length - 1; i >= 0; i--) {
      const u = topo[i];
      const ru = reach[u];
      sccSuccs[u].forEach((v) => {
        ru[v >>> 5] |= 1 << (v & 31);
        const rv = reach[v];
        for (let w = 0; w < words; w++) ru[w] |= rv[w];
      });
    }

    const sccSize = sccs.map((s) => s.length);
    const sccDescCount = new Array(numScc).fill(0);
    for (let u = 0; u < numScc; u++) {
      let cnt = sccSize[u] - 1;
      const ru = reach[u];
      for (let w = 0; w < words; w++) {
        let bits = ru[w];
        while (bits) {
          const lsb = bits & -bits;
          const bitIdx = Math.clz32(lsb) ^ 31;
          cnt += sccSize[(w << 5) + bitIdx];
          bits ^= lsb;
        }
      }
      sccDescCount[u] = cnt;
    }

    const descendantsMap = {};
    let maxFanOut = 0;
    graph.ids.forEach((id) => {
      const cnt = sccDescCount[nodeToScc[id]];
      descendantsMap[id] = cnt;
      if (cnt > maxFanOut) maxFanOut = cnt;
    });

    const maxW = Math.max(1, waveInfo.maxWave);
    const risks = {};
    graph.ids.forEach((id) => {
      const c = graph.byId[id];
      const fanOutNorm = maxFanOut > 0 ? descendantsMap[id] / maxFanOut : 0;
      const critNorm = (Number(c.criticality || 3) - 1) / 4;
      const userComp = (Number(c.complexity || 3) - 1) / 4;
      const protoComp = (KNOWLEDGE.PROTOCOLS[c.protocol] || KNOWLEDGE.PROTOCOLS.NONE || { complexity: 0.5 }).complexity;
      const compNorm = (userComp + protoComp) / 2;
      const depthNorm = waveInfo.maxWave > 0 ? (waveInfo.nodeWave[id] || 0) / maxW : 0;

      const score = Math.round(
        100 * (weights.fanOut * fanOutNorm + weights.crit * critNorm + weights.comp * compNorm + weights.depth * depthNorm)
      );
      const level = score >= 67 ? "high" : score >= 34 ? "medium" : "low";
      risks[id] = { score, fanOut: descendantsMap[id], depth: waveInfo.nodeWave[id] || 0, level };
    });
    return risks;
  }

  function analyzePlan(components, weights) {
    const issues = validate(components);
    const graph = buildGraph(components);
    const cycleInfo = findCycles(components, graph);
    const waveInfo = computeWaves(components, graph, cycleInfo);
    const sched = computeSchedule(components, graph, cycleInfo, waveInfo);
    const risks = computeRisks(components, graph, cycleInfo, waveInfo, weights);
    return {
      issues,
      graph,
      cycles: cycleInfo.cycles,
      nodeToScc: cycleInfo.nodeToScc,
      waves: sched.waveWindows,
      nodeWave: waveInfo.nodeWave,
      maxWave: waveInfo.maxWave,
      schedule: sched.schedule,
      totalDays: sched.totalDays,
      criticalPath: sched.criticalPath,
      risks
    };
  }

  // Layered layout with 4-iteration barycentric crossing minimization
  function computeGraphLayout(plan) {
    const colW = 260;
    const rowH = 98;
    const nodeW = 176;
    const nodeH = 62;
    const padX = 44;
    const padY = 64;

    const layers = plan.waves.map((w) => [...w.componentIds]);
    const posYIndex = {};
    layers.forEach((arr) => arr.forEach((id, idx) => (posYIndex[id] = idx)));

    for (let iter = 0; iter < 4; iter++) {
      for (let li = 1; li < layers.length; li++) {
        layers[li].sort((a, b) => {
          const avg = (id) => {
            const ps = plan.graph.preds[id] || [];
            if (!ps.length) return posYIndex[id] || 0;
            return ps.reduce((s, p) => s + (posYIndex[p.id] ?? 0), 0) / ps.length;
          };
          return avg(a) - avg(b);
        });
        layers[li].forEach((id, idx) => (posYIndex[id] = idx));
      }
      for (let li = layers.length - 2; li >= 0; li--) {
        layers[li].sort((a, b) => {
          const avg = (id) => {
            const ss = plan.graph.succs[id] || [];
            if (!ss.length) return posYIndex[id] || 0;
            return ss.reduce((s, p) => s + (posYIndex[p.id] ?? 0), 0) / ss.length;
          };
          return avg(a) - avg(b);
        });
        layers[li].forEach((id, idx) => (posYIndex[id] = idx));
      }
    }

    const maxRows = Math.max(1, ...layers.map((l) => l.length));
    const totalHeight = padY * 2 + maxRows * rowH;
    const totalWidth = Math.max(680, padX * 2 + Math.max(1, layers.length) * colW - 40);

    const positions = {};
    layers.forEach((arr, colIdx) => {
      const colHeight = arr.length * rowH;
      const offsetY = Math.max(padY, (totalHeight - colHeight) / 2);
      arr.forEach((id, rowIdx) => {
        positions[id] = {
          x: padX + colIdx * colW,
          y: offsetY + rowIdx * rowH,
          w: nodeW,
          h: nodeH,
          cx: padX + colIdx * colW + nodeW / 2,
          cy: offsetY + rowIdx * rowH + nodeH / 2
        };
      });
    });

    return { positions, layers, width: totalWidth, height: totalHeight, colW, padX, nodeW };
  }

  // ── CSV / XLSX Import ──────────────────────────────────────────────────────
  function parseDependsOn(str) {
    if (!str || !String(str).trim()) return [];
    return String(str)
      .split(";")
      .map((tok) => tok.trim())
      .filter(Boolean)
      .map((tok) => {
        const parts = tok.split(":");
        const targetId = parts[0].trim();
        const rawType = (parts[1] || "").trim().toLowerCase();
        const inferredType = !rawType || !VALID_DEP_TYPES.has(rawType);
        return { targetId, type: VALID_DEP_TYPES.has(rawType) ? rawType : "other", inferredType };
      });
  }

  function normalizeCsvRow(raw) {
    const get = (keys) => {
      for (const k of Object.keys(raw || {})) {
        const nk = k.trim().toLowerCase().replace(/[\s_-]+/g, "");
        if (keys.includes(nk)) return String(raw[k] ?? "").trim();
      }
      return "";
    };
    const critRaw = Number(get(["criticality", "criticite"]));
    const compRaw = Number(get(["complexity", "complexite"]));
    const durRaw = get(["durationdays", "duree", "duration"]);
    const proto = (get(["protocol", "protocole"]) || "NONE").toUpperCase();
    return {
      id: get(["id"]),
      name: get(["name", "nom"]) || get(["id"]),
      type: get(["type"]) || "app",
      dependsOn: parseDependsOn(get(["dependson", "dependde", "dependencies"])),
      protocol: KNOWLEDGE.PROTOCOLS[proto] ? proto : "NONE",
      owner: get(["owner", "proprietaire"]) || "IAM Team",
      criticality: Number.isFinite(critRaw) && critRaw !== 0 ? critRaw : 3,
      complexity: Number.isFinite(compRaw) && compRaw !== 0 ? compRaw : 3,
      durationDays: durRaw !== "" && Number.isFinite(Number(durRaw)) ? Number(durRaw) : 5,
      status: get(["status", "statut"]) || "todo",
      notes: get(["notes", "note"])
    };
  }

  function parseCsvText(csvText) {
    const lines = String(csvText || "").trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
    const headers = lines[0].split(sep).map((h) => h.trim());
    return lines.slice(1, 2001).map((line) => {
      const vals = line.split(sep);
      const obj = {};
      headers.forEach((h, i) => (obj[h] = (vals[i] || "").trim()));
      return normalizeCsvRow(obj);
    });
  }

  async function parseImportFile(file) {
    if (file.size > 5 * 1024 * 1024) throw new Error("Fichier > 5 Mo (limite dépassée)");
    const name = file.name.toLowerCase();
    if (name.endsWith(".csv") || name.endsWith(".txt")) {
      if (typeof Papa !== "undefined") {
        return new Promise((resolve, reject) => {
          Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (res) => resolve((res.data || []).slice(0, 2000).map(normalizeCsvRow)),
            error: (err) => reject(err)
          });
        });
      }
      const txt = await file.text();
      return parseCsvText(txt);
    }
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      if (typeof XLSX === "undefined") throw new Error("SheetJS non disponible");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      return rows.slice(0, 2000).map(normalizeCsvRow);
    }
    throw new Error("Format supporté : .csv ou .xlsx");
  }

  function suggestDependencies(components) {
    const byType = {};
    components.forEach((c) => {
      if (!byType[c.type]) byType[c.type] = [];
      byType[c.type].push(c);
    });

    const rules = {
      idp: [{ targetType: "annuaire", depType: "auth", reason: "L'IdP / SSO authentifie les identités depuis l'annuaire." }],
      mfa: [{ targetType: "idp", depType: "auth", reason: "Le MFA protège les flux d'authentification de l'IdP." }, { targetType: "annuaire", depType: "auth", reason: "Les facteurs MFA sont liés aux comptes de l'annuaire." }],
      iga: [{ targetType: "source_rh", depType: "data", reason: "Le moteur IGA reçoit les événements JML depuis la Source RH." }, { targetType: "annuaire", depType: "data", reason: "L'IGA lit et synchronise les groupes de l'annuaire." }],
      pam: [{ targetType: "annuaire", depType: "auth", reason: "Le coffre PAM authentifie les administrateurs via l'annuaire." }, { targetType: "mfa", depType: "auth", reason: "L'accès au coffre PAM exige une authentification MFA." }],
      itsm: [{ targetType: "annuaire", depType: "auth", reason: "L'ITSM authentifie les demandeurs et valideurs via l'annuaire." }],
      app: [{ targetType: "idp", depType: "auth", reason: "L'application délègue l'authentification SSO à l'IdP." }, { targetType: "iga", depType: "provisioning", reason: "Les comptes et droits de l'application sont provisionnés par l'IGA." }],
      service_account: [{ targetType: "pam", depType: "secrets", reason: "Les mots de passe / clés des comptes de service doivent être gérés dans le PAM." }],
      database: [{ targetType: "pam", depType: "secrets", reason: "Les comptes DBA et secrets d'accès doivent être placés dans le coffre PAM." }]
    };

    const suggestions = [];
    components.forEach((c) => {
      const existing = new Set((c.dependsOn || []).map((d) => d.targetId));
      const cRules = rules[c.type] || [];
      cRules.forEach((r) => {
        const candidates = byType[r.targetType] || [];
        candidates.forEach((tgt) => {
          if (tgt.id === c.id || existing.has(tgt.id)) return;
          suggestions.push({
            fromId: c.id,
            fromName: c.name,
            targetId: tgt.id,
            targetName: tgt.name,
            depType: r.depType,
            reason: r.reason
          });
        });
      });
    });
    return suggestions;
  }

  // IndexedDB Persistence ──────────────────────────────────────────────────
  const DB_NAME = "YousecopsIAMMigrationDB";
  const STORE = "projects";
  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") return reject(new Error("No IndexedDB"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function loadProject() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const req = db.transaction(STORE, "readonly").objectStore(STORE).get("current_v2");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch { return null; }
  }
  async function saveProject(data) {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ schemaVersion: 1, ...data }, "current_v2");
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch { return false; }
  }
  async function clearProject() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete("current_v2");
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch { return false; }
  }

  const ENGINE = {
    sanitizeCell,
    validate,
    buildGraph,
    findCycles,
    computeWaves,
    computeSchedule,
    impact,
    simulateDelay,
    computeRisks,
    analyzePlan,
    computeGraphLayout,
    suggestDependencies,
    parseDependsOn,
    parseCsvText,
    parseImportFile,
    loadProject,
    saveProject,
    clearProject
  };

  if (typeof window !== "undefined") window.MIGRATION_ENGINE = ENGINE;
  if (typeof module !== "undefined" && module.exports) module.exports = ENGINE;
})();
