// Catálogo de demonstração (usado só quando o Supabase não está configurado).
// Os mesmos dados existem em supabase/seed.sql para popular o banco.

const shirt = (sizes, low = []) => sizes.map((size, i) => ({ id: `${size}`, size, stock: low.includes(size) ? 2 : 8 + i }));
const SH = ["P", "M", "G", "GG", "XGG"];
const BT = ["37", "38", "39", "40", "41", "42", "43", "44"];

const raw = [
  { slug: "camisa-brasil-i-2026", name: "Camisa Brasil I 2026 Torcedor", kind: "camisa", line: "selecoes", price_cents: 24990, compare_at_cents: 29990, featured: true,
    art: { base: "#ffd21f", accent: "#ffd21f", trim: "#1fa24a", pattern: "solid" }, sizes: SH, low: ["P"],
    description: "Modelo torcedor com tecido leve de secagem rápida, gola careca com ribana verde e acabamento conferido peça por peça." },
  { slug: "camisa-brasil-ii-2026", name: "Camisa Brasil II 2026 Torcedor", kind: "camisa", line: "selecoes", price_cents: 24990, featured: true,
    art: { base: "#1e3a8a", accent: "#1e3a8a", trim: "#ffd21f", pattern: "solid" }, sizes: SH,
    description: "A camisa azul do segundo uniforme. Tecido respirável e detalhes em amarelo nas mangas e na barra." },
  { slug: "camisa-retro-1970", name: "Camisa Retrô 1970 Amarela", kind: "camisa", line: "retro", price_cents: 21990, featured: true,
    art: { base: "#f7c900", accent: "#f7c900", trim: "#0f7a37", pattern: "solid" }, sizes: SH, low: ["GG"],
    description: "Releitura da clássica de 1970 em algodão com toque macio, gola polo verde e corte reto." },
  { slug: "camisa-retro-1994", name: "Camisa Retrô 1994 Tetra", kind: "camisa", line: "retro", price_cents: 21990,
    art: { base: "#ffd21f", accent: "#1fa24a", trim: "#1e3a8a", pattern: "band" }, sizes: SH,
    description: "Inspirada no uniforme do tetra, com faixa verde no peito e punhos azuis." },
  { slug: "camisa-retro-1982", name: "Camisa Retrô 1982 Seleção", kind: "camisa", line: "retro", price_cents: 19990, compare_at_cents: 23990,
    art: { base: "#ffcf00", accent: "#ffcf00", trim: "#1a8f43", pattern: "solid" }, sizes: SH, low: ["M", "G"],
    description: "Para quem viu (ou queria ter visto) aquele time jogar. Algodão, gola V e escudo bordado." },
  { slug: "camisa-argentina-i-2026", name: "Camisa Argentina I 2026", kind: "camisa", line: "selecoes", price_cents: 25990,
    art: { base: "#e9f3fb", accent: "#7fb7e3", trim: "#13245c", pattern: "stripes" }, sizes: SH,
    description: "Listras verticais celestes e brancas, tecido de malha dupla e numeração disponível sob encomenda." },
  { slug: "camisa-alvinegra-26-27", name: "Camisa Alvinegra Listrada 26/27", kind: "camisa", line: "temporada", price_cents: 23990, featured: true,
    art: { base: "#f2f2f2", accent: "#151515", trim: "#151515", pattern: "stripes" }, sizes: SH,
    description: "Temporada 26/27. Listras finas, gola em V e tecido com tecnologia de controle de suor." },
  { slug: "camisa-tricolor-26-27", name: "Camisa Tricolor Faixa 26/27", kind: "camisa", line: "temporada", price_cents: 23990,
    art: { base: "#f4f4f4", accent: "#c8102e", trim: "#111111", pattern: "sash" }, sizes: SH,
    description: "Faixa diagonal no peito e detalhes pretos. Corte regular, ideal para usar no estádio ou no dia a dia." },
  { slug: "camisa-verdao-26-27", name: "Camisa Verde e Branca 26/27", kind: "camisa", line: "temporada", price_cents: 23990,
    art: { base: "#0f6b3a", accent: "#0f6b3a", trim: "#f4f4f4", pattern: "solid" }, sizes: SH, low: ["XGG"],
    description: "Verde profundo com detalhes brancos na gola e nas mangas. Temporada 26/27." },
  { slug: "chuteira-campo-velocity-fg", name: "Chuteira Campo Velocity FG", kind: "chuteira", line: "campo", price_cents: 49990, compare_at_cents: 59990, featured: true,
    art: { base: "#ffd21f", accent: "#1e3a8a", sole: "#1fa24a", kind: "campo" }, sizes: BT, low: ["44"],
    description: "Cabedal sintético fino para toque de bola preciso e solado FG com travas cônicas para gramado natural." },
  { slug: "chuteira-campo-control-pro-fg", name: "Chuteira Campo Control Pro FG", kind: "chuteira", line: "campo", price_cents: 54990,
    art: { base: "#1e3a8a", accent: "#ffd21f", sole: "#0b1640", kind: "campo" }, sizes: BT,
    description: "Malha com textura de controle na área de chute, colarinho em knit e travas híbridas." },
  { slug: "chuteira-society-turf-grip", name: "Chuteira Society Turf Grip TF", kind: "chuteira", line: "society", price_cents: 32990, featured: true,
    art: { base: "#1fa24a", accent: "#ffd21f", sole: "#0d2218", kind: "society" }, sizes: BT,
    description: "Solado de borracha com cravos baixos para grama sintética. Palmilha com amortecimento extra." },
  { slug: "chuteira-society-street-tf", name: "Chuteira Society Street TF", kind: "chuteira", line: "society", price_cents: 29990,
    art: { base: "#eef5ee", accent: "#1e3a8a", sole: "#1e3a8a", kind: "society" }, sizes: BT, low: ["38", "39"],
    description: "Visual limpo que vai do society para a rua. Cabedal resistente à abrasão." },
  { slug: "chuteira-futsal-indoor-touch", name: "Chuteira Futsal Indoor Touch IC", kind: "chuteira", line: "futsal", price_cents: 27990,
    art: { base: "#0b1640", accent: "#ffd21f", sole: "#d9c9a3", kind: "futsal" }, sizes: BT,
    description: "Sola de borracha natural que não marca a quadra e biqueira reforçada para o toque de bico." },
  { slug: "chuteira-futsal-quadra-pro", name: "Chuteira Futsal Quadra Pro IC", kind: "chuteira", line: "futsal", price_cents: 31990,
    art: { base: "#ffd21f", accent: "#0b1640", sole: "#e8dcc0", kind: "futsal" }, sizes: BT, low: ["41"],
    description: "Leve, com cabedal em couro sintético macio e entressola de EVA para giros rápidos." },
];

export const DEMO_PRODUCTS = raw.map((p, i) => ({
  id: `demo-${i + 1}`,
  slug: p.slug, name: p.name, kind: p.kind, line: p.line,
  price_cents: p.price_cents, compare_at_cents: p.compare_at_cents ?? null,
  featured: !!p.featured, active: true, images: [], art: p.art, description: p.description,
  created_at: new Date(Date.UTC(2026, 10, 28 - i)).toISOString(),
  variants: shirt(p.sizes, p.low).map((v) => ({ ...v, id: `demo-${i + 1}-${v.size}` })),
}));

export const DEMO_COUPONS = { BEMVINDO10: { kind: "percent", value: 10, min_subtotal_cents: 0 }, FRETE0: { kind: "shipping", value: 0, min_subtotal_cents: 20000 } };
