import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { getDemoDataset } from "@/features/dashboard/demo/build-demo-dataset";
import { AttentionStrip } from "@/features/dashboard/components/attention-strip";
import { CategoryChart } from "@/features/dashboard/components/category-chart";
import { buildDashboard } from "@/features/dashboard/selectors/build-dashboard";
import type { AttentionGroup, CategoryBreakdown } from "@/features/dashboard/types/dashboard";

/*
 * Renderização estática (HTML do servidor) de estados que o cenário
 * demonstrativo não tem. Os comportamentos no navegador ficam em
 * tests/browser/dashboard-charts.spec.ts.
 */

const november = buildDashboard(getDemoDataset(), "2026-11");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("AttentionStrip", () => {
  const none: AttentionGroup = {
    count: 0,
    payableCount: 0,
    receivableCount: 0,
    payableCents: 0,
    receivableCents: 0,
  };

  it("sem pendências: ícone, texto de tudo em dia e link para os vencimentos", () => {
    const html = renderToStaticMarkup(
      <AttentionStrip
        attention={{ ...november.attention, overdue: none, dueSoon: none }}
        period={november.period}
      />,
    );
    expect(text(html)).toContain(
      "Nenhuma pendência: nada vencido e nada vence nos próximos 7 dias",
    );
    expect(html).toContain('data-attention="clear"');
    expect(html).toContain('href="#proximos-vencimentos"');
    expect(html).not.toMatch(/R\$/);
  });

  it("valores da faixa passam pelo <Money> (máscara e valor, para a ocultação)", () => {
    const html = renderToStaticMarkup(
      <AttentionStrip attention={november.attention} period={november.period} />,
    );
    expect(html).toContain('data-attention="overdue"');
    expect(html).toContain('data-sensitive="value"');
    expect(html).toContain('data-sensitive="mask"');
  });
});

describe("CategoryChart", () => {
  it("categoria única: 100%, uma linha na legenda e o aviso por extenso", () => {
    const categories: CategoryBreakdown = {
      totalCents: 12_345,
      slices: [
        {
          key: "food",
          kind: "category",
          name: "Alimentação",
          amountCents: 12_345,
          percent: 100,
          categoryIds: ["food"],
        },
      ],
    };
    const html = renderToStaticMarkup(<CategoryChart categories={categories} />);
    expect(html.match(/aria-pressed=/g)).toHaveLength(1);
    expect(text(html)).toContain("Alimentação");
    expect(text(html)).toContain("100%");
    expect(text(html)).toContain("Todas as despesas do mês estão em uma única categoria.");
    expect(text(html)).toContain("Total de despesas");
  });

  it("várias categorias: uma linha por fatia do DTO, na mesma ordem, com o percentual dele", () => {
    const html = renderToStaticMarkup(<CategoryChart categories={november.categories} />);
    const names = november.categories.slices.map((slice) => slice.name);
    const positions = names.map((name) => html.indexOf(`>${name}<`));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const slice of november.categories.slices) {
      expect(text(html)).toContain(`${slice.percent}%`);
    }
    expect(text(html)).not.toContain("única categoria");
  });
});
