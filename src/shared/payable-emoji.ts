export const payableEmojiOptions = {
  "🧾": "Conta genérica ou descrição insuficiente",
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

export const payableEmojis = Object.keys(payableEmojiOptions) as (keyof typeof payableEmojiOptions)[];
export type PayableEmoji = keyof typeof payableEmojiOptions;
