import { redirect } from "next/navigation";

// O Início, com o resumo do dia, chega na fase 7. Até lá, a lista é a primeira tela.
export default function Pagina() {
  redirect("/negociacoes");
}
