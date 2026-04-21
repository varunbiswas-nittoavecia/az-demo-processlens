import { useState, useEffect, useRef, useCallback } from "react";

// ── Mermaid loaded from CDN ──────────────────────────────────────────────────
const MERMAID_CDN = "https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.6.1/mermaid.min.js";

function useMermaid() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (window.mermaid) { setReady(true); return; }
    const s = document.createElement("script");
    s.src = MERMAID_CDN;
    s.onload = () => {
      window.mermaid.initialize({ startOnLoad: false, theme: "base",
        themeVariables: { primaryColor: "#1a1a2e", primaryTextColor: "#e8e8f0",
          primaryBorderColor: "#4a4a8a", lineColor: "#6a6aaa",
          secondaryColor: "#16213e", tertiaryColor: "#0f3460" }
      });
      setReady(true);
    };
    document.head.appendChild(s);
  }, []);
  return ready;
}

// ── Anthropic API call ───────────────────────────────────────────────────────
async function callClaude(transcript, diagramType) {
  const typeInstructions = {
    flowchart: `Create a Mermaid FLOWCHART (flowchart TD) showing the step-by-step process flow. Use decision diamonds for choices, rectangles for steps, rounded rectangles for start/end.`,
    sequence: `Create a Mermaid SEQUENCE DIAGRAM (sequenceDiagram) showing interactions between participants/actors mentioned in the transcript.`,
    stateDiagram: `Create a Mermaid STATE DIAGRAM (stateDiagram-v2) showing states and transitions described in the transcript.`,
    journey: `Create a Mermaid USER JOURNEY (journey) diagram showing the user/customer journey described in the transcript.`,
    mindmap: `Create a Mermaid MINDMAP (mindmap) showing the key concepts and their relationships from the transcript.`,
  };

  const prompt = `You are a process analysis expert. Analyze this transcript and ${typeInstructions[diagramType]}

TRANSCRIPT:
${transcript}

RULES:
1. Return ONLY the raw Mermaid diagram code — no markdown fences, no explanation, no preamble.
2. Keep node labels concise (max 6 words).
3. Make the diagram accurate to the actual process described.
4. Use proper Mermaid syntax that will render without errors.
5. Include at least 5 nodes/steps.`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content.filter(b => b.type === "text").map(b => b.text).join("").trim();
}

// ── Sample transcripts ───────────────────────────────────────────────────────
const SAMPLES = {
  hiring: `HR Manager: Let's walk through our hiring process. When we receive an application, the recruiter first screens the resume. If the candidate meets the basic requirements, we schedule a phone interview within 3 business days. 

Recruiter: Right. During the phone screen, we assess communication skills and cultural fit. If they pass, the hiring manager conducts a technical interview. Sometimes we do a take-home assignment too.

HR Manager: After the technical round, the team meets to debrief. If there's consensus to move forward, we extend an offer. The candidate has 5 days to accept. Once accepted, onboarding begins — background check, equipment setup, and orientation on day one.

Recruiter: If anyone is rejected at any stage, we send a notification email and close the application in our ATS.`,

  incident: `On-call Engineer: When an alert fires, PagerDuty notifies the on-call engineer. First thing I do is acknowledge the alert to stop escalation. Then I check the monitoring dashboard to assess severity.

Team Lead: For P1 incidents, we immediately create a war room in Slack and notify stakeholders. The engineer starts diagnosing — checking logs, metrics, recent deployments.

On-call Engineer: If the issue is a bad deployment, we roll back immediately. Otherwise we identify the root cause, apply a fix, and monitor for 30 minutes to confirm resolution. 

Team Lead: After resolution, we update the status page, close the incident, and schedule a post-mortem within 48 hours. The post-mortem results in action items tracked in Jira.`,

  onboarding: `Manager: New employee onboarding starts the moment the offer is accepted. HR sends a welcome package with forms and instructions. IT gets notified to prepare equipment.

HR: On day one, the employee arrives and completes paperwork. We do a facility tour, set up their workstation, and walk through benefits enrollment. 

Manager: Then I meet with them to go over team goals and their 30-60-90 day plan. They're assigned a buddy from the team for the first month.

HR: Throughout week one, they complete mandatory compliance training online. At the 30-day mark, their manager does a check-in. At 90 days, formal performance review to assess fit and progress.`
};

const DIAGRAM_TYPES = [
  { id: "flowchart", label: "Flowchart", icon: "⬡" },
  { id: "sequence", label: "Sequence", icon: "↔" },
  { id: "stateDiagram", label: "State Diagram", icon: "◎" },
  { id: "journey", label: "User Journey", icon: "🗺" },
  { id: "mindmap", label: "Mind Map", icon: "✦" },
];

// ── Diagram renderer ─────────────────────────────────────────────────────────
function DiagramView({ code, mermaidReady }) {
  const ref = useRef(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!mermaidReady || !code || !ref.current) return;
    setErr(null);
    const id = "mermaid-" + Date.now();
    ref.current.innerHTML = `<div class="mermaid" id="${id}">${code}</div>`;
    window.mermaid.run({ nodes: [ref.current.querySelector(".mermaid")] })
      .catch(e => setErr(e.message));
  }, [code, mermaidReady]);

  if (err) return (
    <div style={{ color: "#ff6b6b", padding: "1rem", fontFamily: "monospace", fontSize: "12px", whiteSpace: "pre-wrap" }}>
      ⚠ Render error — raw code below:\n\n{code}
    </div>
  );

  return <div ref={ref} style={{ display: "flex", justifyContent: "center", padding: "1rem" }} />;
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const mermaidReady = useMermaid();
  const [transcript, setTranscript] = useState("");
  const [diagramType, setDiagramType] = useState("flowchart");
  const [mermaidCode, setMermaidCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("diagram"); // diagram | code
  const [analysisText, setAnalysisText] = useState("");
  const [wordCount, setWordCount] = useState(0);

  useEffect(() => {
    setWordCount(transcript.trim() ? transcript.trim().split(/\s+/).length : 0);
  }, [transcript]);

  const loadSample = (key) => setTranscript(SAMPLES[key]);

  const generate = async () => {
    if (!transcript.trim()) { setError("Please paste a transcript first."); return; }
    setLoading(true); setError(""); setMermaidCode(""); setAnalysisText("");
    try {
      const code = await callClaude(transcript, diagramType);
      setMermaidCode(code);
      setActiveTab("diagram");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => navigator.clipboard.writeText(mermaidCode);
  const clearAll = () => { setTranscript(""); setMermaidCode(""); setError(""); setAnalysisText(""); };

  // Styles
  const S = {
    app: {
      minHeight: "100vh", background: "#0a0a14",
      fontFamily: "'Courier New', 'Consolas', monospace",
      color: "#c8c8e8", display: "flex", flexDirection: "column",
    },
    header: {
      background: "linear-gradient(135deg, #0d0d1a 0%, #1a1a3e 100%)",
      borderBottom: "1px solid #2a2a5a", padding: "1.25rem 2rem",
      display: "flex", alignItems: "center", gap: "1rem",
    },
    logo: { fontSize: "1.6rem", letterSpacing: "0.15em", color: "#a0a0ff",
      textTransform: "uppercase", fontWeight: "bold" },
    subtitle: { fontSize: "0.7rem", color: "#6060a0", letterSpacing: "0.2em",
      textTransform: "uppercase" },
    main: { flex: 1, display: "grid", gridTemplateColumns: "420px 1fr",
      gap: 0, height: "calc(100vh - 68px)" },
    leftPanel: { background: "#0d0d1a", borderRight: "1px solid #1e1e4a",
      display: "flex", flexDirection: "column", overflow: "hidden" },
    panelHeader: { padding: "1rem 1.25rem", borderBottom: "1px solid #1e1e4a",
      background: "#0f0f20", display: "flex", alignItems: "center",
      justifyContent: "space-between" },
    panelTitle: { fontSize: "0.65rem", letterSpacing: "0.25em", color: "#6060a0",
      textTransform: "uppercase" },
    sampleBtns: { display: "flex", gap: "0.4rem", padding: "0.75rem 1.25rem",
      borderBottom: "1px solid #1e1e4a", flexWrap: "wrap" },
    sampleBtn: { fontSize: "0.6rem", padding: "0.3rem 0.6rem", background: "#15152a",
      border: "1px solid #2a2a5a", color: "#8080c0", borderRadius: "3px",
      cursor: "pointer", letterSpacing: "0.1em", textTransform: "uppercase",
      transition: "all 0.15s" },
    textarea: {
      flex: 1, background: "transparent", border: "none", outline: "none",
      color: "#c8c8e8", fontFamily: "inherit", fontSize: "0.82rem",
      lineHeight: "1.7", padding: "1.25rem", resize: "none",
      borderBottom: "1px solid #1e1e4a",
    },
    meta: { padding: "0.5rem 1.25rem", fontSize: "0.6rem", color: "#404070",
      letterSpacing: "0.1em" },
    typeGrid: { display: "grid", gridTemplateColumns: "repeat(5,1fr)",
      borderBottom: "1px solid #1e1e4a" },
    typeBtn: (active) => ({
      padding: "0.6rem 0.2rem", textAlign: "center", cursor: "pointer",
      background: active ? "#15152e" : "transparent",
      borderRight: "1px solid #1e1e4a",
      borderBottom: active ? "2px solid #6060ff" : "2px solid transparent",
      transition: "all 0.15s",
    }),
    typeBtnIcon: { fontSize: "1rem", display: "block", marginBottom: "0.2rem" },
    typeBtnLabel: { fontSize: "0.55rem", color: "#6060a0", letterSpacing: "0.1em",
      textTransform: "uppercase" },
    generateBtn: {
      margin: "1rem 1.25rem", padding: "0.8rem",
      background: loading ? "#1a1a3a" : "linear-gradient(135deg, #3030a0, #6030c0)",
      border: "none", color: "#e0e0ff", fontFamily: "inherit", fontSize: "0.75rem",
      letterSpacing: "0.2em", textTransform: "uppercase", cursor: loading ? "not-allowed" : "pointer",
      borderRadius: "3px", transition: "all 0.2s",
    },
    rightPanel: { display: "flex", flexDirection: "column", overflow: "hidden",
      background: "#080810" },
    tabBar: { display: "flex", borderBottom: "1px solid #1e1e4a",
      background: "#0d0d1a" },
    tab: (active) => ({
      padding: "0.75rem 1.5rem", fontSize: "0.65rem", letterSpacing: "0.2em",
      textTransform: "uppercase", cursor: "pointer",
      color: active ? "#a0a0ff" : "#404070",
      borderBottom: active ? "2px solid #6060ff" : "2px solid transparent",
      background: "transparent", border: "none", fontFamily: "inherit",
      transition: "all 0.15s",
    }),
    diagramArea: { flex: 1, overflow: "auto", padding: "1.5rem",
      display: "flex", alignItems: "flex-start", justifyContent: "center" },
    codeArea: { flex: 1, overflow: "auto", padding: "1.5rem", fontFamily: "inherit" },
    codeBlock: { background: "#0d0d1a", border: "1px solid #2a2a5a",
      borderRadius: "4px", padding: "1.25rem", fontSize: "0.78rem",
      lineHeight: "1.7", color: "#a0e0a0", whiteSpace: "pre-wrap",
      overflowX: "auto" },
    copyBtn: { marginBottom: "0.75rem", padding: "0.4rem 0.8rem",
      background: "#15152a", border: "1px solid #3a3a7a", color: "#8080c0",
      fontFamily: "inherit", fontSize: "0.6rem", letterSpacing: "0.15em",
      textTransform: "uppercase", cursor: "pointer", borderRadius: "3px" },
    emptyState: { flex: 1, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: "1rem",
      color: "#303060" },
    emptyIcon: { fontSize: "3rem", opacity: 0.3 },
    emptyText: { fontSize: "0.7rem", letterSpacing: "0.2em", textTransform: "uppercase" },
    errorMsg: { margin: "0.75rem 1.25rem", padding: "0.6rem 0.8rem",
      background: "#1a0a0a", border: "1px solid #5a2020", color: "#ff8080",
      fontSize: "0.7rem", borderRadius: "3px" },
    spinner: {
      display: "inline-block", width: "12px", height: "12px",
      border: "2px solid #3030a0", borderTopColor: "#a0a0ff",
      borderRadius: "50%", animation: "spin 0.7s linear infinite",
      marginRight: "0.5rem", verticalAlign: "middle",
    },
  };

  return (
    <div style={S.app}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        *::-webkit-scrollbar { width: 6px; height: 6px; }
        *::-webkit-scrollbar-track { background: #0a0a14; }
        *::-webkit-scrollbar-thumb { background: #2a2a5a; border-radius: 3px; }
        .mermaid svg { max-width: 100%; height: auto; }
        button:hover { opacity: 0.85; }
      `}</style>

      {/* Header */}
      <div style={S.header}>
        <div>
          <div style={S.logo}>⬡ ProcessLens</div>
          <div style={S.subtitle}>Transcript → Diagram Analyzer</div>
        </div>
        <div style={{ marginLeft: "auto", fontSize: "0.6rem", color: "#303060",
          letterSpacing: "0.1em" }}>
          {mermaidReady ? "● MERMAID READY" : "○ LOADING ENGINE..."}
        </div>
      </div>

      {/* Main Layout */}
      <div style={S.main}>

        {/* Left Panel — Input */}
        <div style={S.leftPanel}>
          <div style={S.panelHeader}>
            <span style={S.panelTitle}>Transcript Input</span>
            <button onClick={clearAll} style={{ ...S.sampleBtn, border: "none",
              background: "none", color: "#404070" }}>✕ clear</button>
          </div>

          {/* Sample loaders */}
          <div style={S.sampleBtns}>
            <span style={{ ...S.panelTitle, alignSelf: "center" }}>samples:</span>
            {Object.keys(SAMPLES).map(k => (
              <button key={k} style={S.sampleBtn} onClick={() => loadSample(k)}>
                {k}
              </button>
            ))}
          </div>

          {/* Textarea */}
          <textarea
            style={S.textarea}
            value={transcript}
            onChange={e => setTranscript(e.target.value)}
            placeholder={"Paste your transcript here...\n\nSupports:\n• Meeting transcripts\n• Process documentation\n• Interview notes\n• Workflow descriptions\n• Any text describing a process"}
            spellCheck={false}
          />
          <div style={S.meta}>{wordCount} words · {transcript.length} chars</div>

          {/* Diagram type selector */}
          <div style={S.typeGrid}>
            {DIAGRAM_TYPES.map(t => (
              <div key={t.id} style={S.typeBtn(diagramType === t.id)}
                onClick={() => setDiagramType(t.id)}>
                <span style={S.typeBtnIcon}>{t.icon}</span>
                <span style={S.typeBtnLabel}>{t.label}</span>
              </div>
            ))}
          </div>

          {/* Error */}
          {error && <div style={S.errorMsg}>⚠ {error}</div>}

          {/* Generate button */}
          <button style={S.generateBtn} onClick={generate} disabled={loading}>
            {loading && <span style={S.spinner} />}
            {loading ? "Analyzing..." : "▶ Generate Diagram"}
          </button>
        </div>

        {/* Right Panel — Output */}
        <div style={S.rightPanel}>
          {mermaidCode ? (
            <>
              <div style={S.tabBar}>
                <button style={S.tab(activeTab === "diagram")}
                  onClick={() => setActiveTab("diagram")}>Diagram</button>
                <button style={S.tab(activeTab === "code")}
                  onClick={() => setActiveTab("code")}>Mermaid Code</button>
              </div>

              {activeTab === "diagram" ? (
                <div style={S.diagramArea}>
                  <DiagramView code={mermaidCode} mermaidReady={mermaidReady} />
                </div>
              ) : (
                <div style={S.codeArea}>
                  <button style={S.copyBtn} onClick={copyCode}>⎘ Copy Code</button>
                  <div style={S.codeBlock}>{mermaidCode}</div>
                </div>
              )}
            </>
          ) : (
            <div style={S.emptyState}>
              <div style={S.emptyIcon}>⬡</div>
              <div style={S.emptyText}>Paste a transcript and generate a diagram</div>
              <div style={{ ...S.emptyText, fontSize: "0.6rem", color: "#202050" }}>
                Supports flowcharts · sequences · state · journey · mindmap
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
