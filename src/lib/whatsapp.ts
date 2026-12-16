/** Link que abre a conversa com a mensagem pronta. Número sem DDI ganha o 55 do Brasil. */
export function linkWhatsApp(numero: string, mensagem: string): string {
  const digitos = numero.replace(/\D/g, "");
  // DDD e celular somam até 11 dígitos. Contar evita confundir o DDD 55 com o DDI.
  const completo = digitos.length <= 11 ? `55${digitos}` : digitos;
  return `https://wa.me/${completo}?text=${encodeURIComponent(mensagem)}`;
}
