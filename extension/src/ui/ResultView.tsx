export function ResultView({ last }: { last: { cmd: string; result?: unknown; error?: string } | null }) {
  if (!last) return <div className="result empty">Drop a command. The panda is listening.</div>;
  if (last.error) return <div className="result error">✖ {last.cmd}: {last.error}</div>;
  const r: any = last.result;
  if (r && typeof r === "object" && typeof r.base64 === "string" && String(r.mime ?? "").startsWith("image/")) {
    return (
      <div className="result">
        <img src={`data:${r.mime};base64,${r.base64}`} alt={`${last.cmd} result`} />
        {r.annotations && <pre>{r.annotations.map((a: any) => `${a.ref}  ${a.label}`).join("\n")}</pre>}
      </div>
    );
  }
  const text = r && typeof r === "object" && "text" in r && typeof r.text === "string" ? r.text : r && typeof r === "object" && "markdown" in r ? r.markdown : JSON.stringify(r, null, 2);
  return (
    <div className="result">
      <div className="result-head">
        <b>{last.cmd}</b>
        <button className="mini" onClick={() => navigator.clipboard.writeText(String(text))}>copy</button>
      </div>
      <pre>{String(text).slice(0, 20000)}</pre>
    </div>
  );
}
