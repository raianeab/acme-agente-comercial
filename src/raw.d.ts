// Import de arquivo como texto (`import csv from "./x.csv?raw"`), suportado pelo eve e pelo Vitest.
declare module "*?raw" {
  const conteudo: string;
  export default conteudo;
}
