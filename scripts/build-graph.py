"""Grafo de dependências do projeto (fallback do graphify quando ele não está instalado).
Só arestas EXTRAÍDAS do código: imports ES, <script> das páginas, chamadas rest()/rpc()/select()
para tabelas e funções do banco, e referências dentro da migração SQL.
Uso: python3 scripts/build-graph.py   → graphify-out/{graph.json, GRAPH_REPORT.md, graph.html}"""
import json, re, pathlib, datetime
import networkx as nx
from networkx.algorithms.community import louvain_communities

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "graphify-out"; OUT.mkdir(exist_ok=True)
G = nx.Graph()
def node(i, kind, label=None, src=None):
    if i not in G: G.add_node(i, kind=kind, label=label or i, source_file=src or "")
def edge(a, b, rel, loc):
    G.add_edge(a, b, relation=rel, confidence="EXTRACTED", source_location=loc)

rel = lambda p: p.relative_to(ROOT).as_posix()
sql = (ROOT / "supabase/migrations/0001_init.sql").read_text(encoding="utf-8")
tables = set(re.findall(r"create table public\.(\w+)", sql))
funcs = set(re.findall(r"create or replace function public\.(\w+)", sql))
for t in tables: node(f"db:{t}", "tabela", f"tabela {t}", "supabase/migrations/0001_init.sql")
for f in funcs: node(f"db:{f}()", "função-sql", f"{f}()", "supabase/migrations/0001_init.sql")
# relações dentro do SQL: função → tabelas que toca; triggers → tabelas
for m in re.finditer(r"create or replace function public\.(\w+)\((.*?)\$\$;", sql, re.S):
    fn, body = m.group(1), m.group(2)
    line = sql[:m.start()].count("\n") + 1
    for t in tables:
        if re.search(rf"public\.{t}\b", body): edge(f"db:{fn}()", f"db:{t}", "usa", f"0001_init.sql:L{line}")
for m in re.finditer(r"create trigger (\w+) .*? on (?:public|auth)\.(\w+)\s+for each row execute function public\.(\w+)", sql, re.S):
    if f"db:{m.group(2)}" in G: edge(f"db:{m.group(3)}()", f"db:{m.group(2)}", "trigger", "0001_init.sql")

files = [p for p in ROOT.rglob("*") if p.suffix in (".js", ".mjs", ".html") and "node_modules" not in p.parts and "graphify-out" not in p.parts and "vendor" not in p.parts]
for p in files:
    r = rel(p); kind = "página" if p.suffix == ".html" else ("api" if r.startswith("api/") else ("teste" if r.startswith("tests/") else ("script" if r.startswith("scripts/") else "módulo")))
    node(r, kind, r, r)
for p in files:
    r = rel(p); text = p.read_text(encoding="utf-8")
    for i, line in enumerate(text.splitlines(), 1):
        for spec in re.findall(r"""(?:import\s[^"']*?from\s*|import\(\s*|await import\(\s*)["'](\.{1,2}/[^"']+)["']""", line):
            tgt = (p.parent / spec).resolve()
            if tgt.exists(): edge(r, rel(tgt), "importa", f"{r}:L{i}")
        for src in re.findall(r'<script[^>]+src="/([^"]+)"', line):
            if (ROOT / src).exists(): edge(r, src, "carrega", f"{r}:L{i}")
        for t in re.findall(r"""(?:rest|select|insert|update)\(\s*[`"']([a-z_]+)[?`"']""", line):
            if t in tables: edge(r, f"db:{t}", "consulta", f"{r}:L{i}")
        for t in re.findall(r"""rest\(\s*`([a-z_]+)\?""", line):
            if t in tables: edge(r, f"db:{t}", "consulta", f"{r}:L{i}")
        for fn in re.findall(r"""rpc\(\s*["']([a-z_]+)["']""", line):
            if fn in funcs: edge(r, f"db:{fn}()", "chama", f"{r}:L{i}")
        for w in re.findall(r"/api/(webhooks/\w+|checkout|coupon|order)\b", line):
            tgt = f"api/{w}.js"
            if tgt in G and tgt != r: edge(r, tgt, "chama-http", f"{r}:L{i}")
        if re.search(r"""api\(\s*["'`](checkout|coupon|order)""", line):
            tgt = f"api/{re.search(r'''api\(\s*["'`](checkout|coupon|order)''', line).group(1)}.js"
            edge(r, tgt, "chama-http", f"{r}:L{i}")

G.remove_nodes_from([n for n in list(G) if G.degree(n) == 0])
comms = louvain_communities(G, seed=7)
def label(c):
    kinds = [G.nodes[n]["kind"] for n in c]
    if any(n == "404.html" for n in c): return "Página 404"
    if any(n == "politicas.html" for n in c): return "Página de políticas"
    if kinds.count("tabela") + kinds.count("função-sql") > len(c) / 2: return "Banco de dados (Supabase)"
    if kinds.count("api") > len(c) / 2: return "API de checkout e pagamentos"
    if kinds.count("teste") > len(c) / 2: return "Testes"
    return "Front-end da loja"
labels = {}
for i, c in enumerate(sorted(comms, key=len, reverse=True)):
    base = label(c); name = base; k = 2
    while name in labels.values(): name = f"{base} {k}"; k += 1
    labels[i] = name
    for n in c: G.nodes[n]["community"] = i; G.nodes[n]["community_name"] = name
cohesion = {i: round(nx.density(G.subgraph(c)), 3) for i, c in enumerate(sorted(comms, key=len, reverse=True))}
deg = sorted(G.degree, key=lambda x: -x[1])[:8]
cross = [(a, b, d) for a, b, d in G.edges(data=True) if G.nodes[a]["community"] != G.nodes[b]["community"]]
bc = nx.betweenness_centrality(G)
bridges = sorted(bc.items(), key=lambda x: -x[1])[:5]

data = {"generated": datetime.datetime.now(datetime.timezone.utc).isoformat(), "generator": "scripts/build-graph.py (fallback do graphify)",
        "nodes": [{"id": n, **d} for n, d in G.nodes(data=True)], "edges": [{"source": a, "target": b, **d} for a, b, d in G.edges(data=True)],
        "communities": {labels[i]: sorted(c) for i, c in enumerate(sorted(comms, key=len, reverse=True))}}
(OUT / "graph.json").write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

rep = [f"# Grafo do projeto MS IMPORTS", "", f"Gerado por `scripts/build-graph.py` (fallback: o pacote graphify não estava instalado). Custo em tokens: 0 (extração estrutural, sem LLM).", "",
       f"**{G.number_of_nodes()} nós, {G.number_of_edges()} arestas, {len(comms)} comunidades.** Todas as arestas são EXTRACTED (lidas do código); nenhuma inferida.", "",
       "## Comunidades", ""]
for i, c in enumerate(sorted(comms, key=len, reverse=True)):
    rep.append(f"- **{labels[i]}** ({len(c)} nós, coesão {cohesion[i]}): " + ", ".join(sorted(c)[:12]) + (" …" if len(c) > 12 else ""))
rep += ["", "## God Nodes (mais conectados)", ""] + [f"- `{n}` ({d} conexões)" for n, d in deg]
rep += ["", "## Pontes entre comunidades", ""] + [f"- `{n}` (intermediação {v:.3f})" for n, v in bridges]
rep += ["", "## Surprising Connections", ""] + [f"- `{a}` → `{b}` ({d['relation']}, {d['source_location']}) liga *{G.nodes[a]['community_name']}* a *{G.nodes[b]['community_name']}*" for a, b, d in sorted(cross, key=lambda e: -(bc[e[0]] + bc[e[1]]))][:8]
rep += ["", "## Suggested Questions", "",
        "- Se eu mudar a regra de frete em `assets/js/pricing.js`, quais páginas e endpoints mudam junto?",
        "- Quais caminhos do código conseguem alterar `db:orders`, e qual deles passa pelo servidor?",
        "- Que módulos do front dependem de `db:product_variants` (estoque) diretamente?",
        "- Qual é o caminho de `checkout.html` até `db:mark_order_paid()`?"]
(OUT / "GRAPH_REPORT.md").write_text("\n".join(rep) + "\n", encoding="utf-8")

# HTML autocontido (sem CDN): layout calculado aqui, SVG estático com destaque ao passar o mouse
pos = nx.spring_layout(G, seed=3, k=0.9, iterations=200)
W, H = 1400, 900
xs = [p[0] for p in pos.values()]; ys = [p[1] for p in pos.values()]
sx = lambda x: 60 + (x - min(xs)) / (max(xs) - min(xs) or 1) * (W - 120)
sy = lambda y: 50 + (y - min(ys)) / (max(ys) - min(ys) or 1) * (H - 100)
palette = ["#ffd21f", "#1fa24a", "#9fb4f2", "#ff7a6b", "#eef5ee", "#c58cff", "#5fd3c6", "#f5a35c"]
esc = lambda s: s.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
svg = [f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg">']
for a, b, d in G.edges(data=True):
    svg.append(f'<line x1="{sx(pos[a][0]):.0f}" y1="{sy(pos[a][1]):.0f}" x2="{sx(pos[b][0]):.0f}" y2="{sy(pos[b][1]):.0f}" data-a="{esc(a)}" data-b="{esc(b)}"><title>{esc(a)} — {d["relation"]} — {esc(b)}</title></line>')
for n, d in G.nodes(data=True):
    c = palette[d["community"] % len(palette)]; r = 5 + G.degree(n) * 0.9
    svg.append(f'<g data-id="{esc(n)}"><circle cx="{sx(pos[n][0]):.0f}" cy="{sy(pos[n][1]):.0f}" r="{r:.1f}" fill="{c}"><title>{esc(n)} ({d["kind"]}) — {esc(d["community_name"])}</title></circle><text x="{sx(pos[n][0]) + r + 3:.0f}" y="{sy(pos[n][1]) + 4:.0f}">{esc(n.split("/")[-1])}</text></g>')
svg.append("</svg>")
legend = "".join(f'<li><span style="background:{palette[i % len(palette)]}"></span>{esc(l)}</li>' for i, l in labels.items())
html = f"""<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Grafo — MS IMPORTS</title>
<style>body{{margin:0;background:#07160f;color:#eef5ee;font:14px system-ui}}header{{padding:16px 24px}}h1{{margin:0;font-size:20px}}
ul{{list-style:none;display:flex;flex-wrap:wrap;gap:14px;padding:0;margin:8px 0 0}}li span{{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px;vertical-align:-1px}}
line{{stroke:#2a5a40;stroke-width:1}}text{{fill:#a9c1b0;font-size:10px;pointer-events:none}}circle{{stroke:#07160f;stroke-width:1.5;cursor:pointer}}
.dim{{opacity:.12}}.hot line,line.hot{{stroke:#ffd21f;stroke-width:2}}</style>
<header><h1>Grafo do projeto MS IMPORTS</h1><p>{G.number_of_nodes()} nós · {G.number_of_edges()} arestas · passe o mouse num nó para destacar as ligações</p><ul>{legend}</ul></header>
{''.join(svg)}
<script>
const nodes=[...document.querySelectorAll('g[data-id]')],lines=[...document.querySelectorAll('line')];
nodes.forEach(g=>{{g.addEventListener('mouseenter',()=>{{const id=g.dataset.id,nb=new Set([id]);
lines.forEach(l=>{{const on=l.dataset.a===id||l.dataset.b===id;l.classList.toggle('hot',on);l.classList.toggle('dim',!on);if(on){{nb.add(l.dataset.a);nb.add(l.dataset.b)}}}});
nodes.forEach(n=>n.classList.toggle('dim',!nb.has(n.dataset.id)))}});
g.addEventListener('mouseleave',()=>{{lines.forEach(l=>l.classList.remove('hot','dim'));nodes.forEach(n=>n.classList.remove('dim'))}})}});
</script></html>"""
(OUT / "graph.html").write_text(html, encoding="utf-8")
print(f"Graph: {G.number_of_nodes()} nodes, {G.number_of_edges()} edges, {len(comms)} communities")
