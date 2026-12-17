import { defineConfig } from "prisma/config";

// Na 04-A a CLI só valida o schema e gera o cliente. Somente o adapter
// recebe credenciais locais, depois de validar o destino (ADR-018).
export default defineConfig({ schema: "prisma/schema.prisma" });
