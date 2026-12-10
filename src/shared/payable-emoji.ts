const examples = {
  "🧾": "",
  "🏠": "aluguel moradia condomínio casa apartamento imóvel bases espaciais",
  "🛒": "mercado supermercado feira compras mantimentos mercearia",
  "🍕": "pizza pizzaria calabresa",
  "🧀": "queijo laticínio mussarela parmesão",
  "🍽️": "restaurante almoço jantar comida delivery refeição lanche",
  "🚀": "foguete pilotagem antigravidade disco voador astronave",
  "🚗": "carro combustível gasolina estacionamento transporte uber pedágio ipva",
  "🛠️": "manutenção teletransportador conserto oficina reparo ferramentas",
  "🎓": "curso escola faculdade universidade matrícula mensalidade",
  "🔌": "luz energia eletricidade internet água saneamento",
  "🎬": "cinema filmes teatro netflix novelas streaming",
  "🎵": "spotify música rádio shows assinatura",
  "💊": "farmácia saúde médico remédio dentista hospital consulta",
  "🛍️": "roupa roupas sapatos shopping vestuário",
  "🎁": "presente aniversário brinquedo festa",
  "✈️": "viagem passagem hotel hospedagem passagem férias",
  "🐾": "pet cachorro gato veterinário ração",
} as const;

export const payableEmojis = Object.keys(examples) as (keyof typeof examples)[];
export type PayableEmoji = keyof typeof examples;

function tokens(value: string): Set<string> {
  return new Set(value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[a-z]{3,}/g) ?? []);
}

const model = payableEmojis.map(emoji => ({ emoji, features: tokens(examples[emoji]) }));
const frequency = new Map<string, number>();
for (const { features } of model) {
  for (const term of features) frequency.set(term, (frequency.get(term) ?? 0) + 1);
}

export function suggestPayableEmoji(description: string, category = ""): PayableEmoji {
  const title = tokens(description);
  const group = tokens(category);
  let best: PayableEmoji = "🧾";
  let bestScore = 0;
  for (const { emoji, features } of model) {
    let score = 0;
    for (const term of features) {
      const weight = 1 / (frequency.get(term) ?? 1);
      score += (title.has(term) ? 4 : group.has(term) ? 1 : 0) * weight;
    }
    if (score > bestScore) {
      best = emoji;
      bestScore = score;
    }
  }
  return best;
}
