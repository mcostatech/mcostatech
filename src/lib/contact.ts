export const contact = {
  email: "mcostatech@hotmail.com",
  whatsapp: "5551997783444",
  instagram: "mcostatech",
  domain: "mcostatech.com.br",
  region: "Sorocaba, São Paulo",
  googleBusinessUrl: "https://share.google/dbe4NRW8xmJuUsm4e",
};

export const siteUrl = `https://${contact.domain}/`;

const whatsappMessages = {
  geral: "Olá! Vim pelo site e gostaria de solicitar um orçamento.",
  computador: "Olá! Gostaria de solicitar um orçamento para manutenção de computador.",
  notebook: "Olá! Gostaria de solicitar um orçamento para manutenção de notebook.",
  formatacao: "Olá! Gostaria de solicitar um orçamento para formatação.",
  limpeza: "Olá! Gostaria de solicitar um orçamento para limpeza preventiva.",
  backup: "Olá! Gostaria de conversar sobre backup e transferência de dados.",
  instalacao: "Olá! Preciso de ajuda com instalação e configuração.",
  empresa: "Olá! Tenho um pequeno negócio e preciso de suporte de tecnologia.",
  rastreamento: "Olá! Estou tentando acompanhar minha ordem de serviço pelo site da MCosta Tech e preciso de ajuda.",
};

export type ContactTopic = keyof typeof whatsappMessages;

export function whatsappUrl(number: string, topic: ContactTopic) {
  return /^55[1-9][0-9]{10}$/.test(number)
    ? `https://wa.me/${number}?text=${encodeURIComponent(whatsappMessages[topic])}`
    : null;
}

export function whatsappLink(topic: ContactTopic = "geral") {
  const href = whatsappUrl(contact.whatsapp, topic);
  return href ? { href, "data-event": "click_whatsapp", "data-service": topic } : { href: "#contato" };
}

export const whatsappAvailable = whatsappUrl(contact.whatsapp, "geral") !== null;

export const contactLinks = {
  whatsapp: whatsappLink(),
  whatsappBusiness: whatsappLink("empresa"),
  whatsappTracking: { href: whatsappUrl(contact.whatsapp, "rastreamento") ?? "/#contato", rel: "noreferrer" },
  instagram: { href: `https://instagram.com/${contact.instagram}`, "data-event": "click_instagram" },
  googleBusiness: { href: contact.googleBusinessUrl },
  googleReviews: { href: contact.googleBusinessUrl, "data-event": "click_google_reviews" },
  email: { href: `mailto:${contact.email}`, "data-event": "click_email" },
};

export type OrderShare = { name: string; phone: string; number: string; equipment: string; received: string };

export function orderShareMessage(order: OrderShare, link: string) {
  return [
    "Olá, " + order.name + "! Tudo bem?",
    "Seu equipamento já está registrado na MCosta Tech.",
    "Ordem de serviço: " + order.number + "\nEquipamento: " + order.equipment + "\nRecebimento: " + order.received,
    "Acompanhe o atendimento, confira o diagnóstico e visualize o orçamento pelo nosso site.",
    link,
    "Para acessar a ordem, informe os seis primeiros dígitos do CPF ou os seis últimos dígitos do WhatsApp cadastrado.",
    "Se precisar, estamos à disposição!\nMCosta Tech — Tecnologia que resolve.",
  ].join("\n\n");
}

export function orderWhatsApp(number: string, message: string) {
  return /^55[1-9][0-9]{9,10}$/.test(number) ? "https://wa.me/" + number + "?text=" + encodeURIComponent(message) : null;
}

export function orderHelp(number: string) {
  return orderWhatsApp(contact.whatsapp,
    "Olá! Estou acompanhando minha ordem de serviço " + number + " pelo site da MCosta Tech e gostaria de obter informações sobre o atendimento.");
}
