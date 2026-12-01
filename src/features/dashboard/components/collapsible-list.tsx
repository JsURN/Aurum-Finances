"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/*
 * Lista que mostra os primeiros itens e expande o resto (ADR-015). Os itens são
 * renderizados no servidor e chegam prontos; aqui só se decide quantos aparecem.
 *
 * - A ordem é a que veio (a do motor): nada é reordenado.
 * - O botão diz quantos itens faltam e usa `aria-expanded`/`aria-controls`.
 * - Ao expandir, o foco vai para o primeiro item revelado, para quem usa teclado
 *   ou leitor de tela continuar a leitura dali. Ao recolher, o foco fica no botão.
 * - Quem usa o componente deve trocar a `key` quando o conjunto mudar (ex.: troca
 *   de período), para a lista voltar recolhida.
 */

type CollapsibleListProps = {
  items: readonly { key: string; node: ReactNode }[];
  /** Quantos itens aparecem recolhida. */
  initialCount: number;
  /** Texto do botão para expandir, já com a quantidade ("Ver mais 6 vencimentos"). */
  moreLabel: string;
  lessLabel: string;
  className?: string;
  itemClassName?: string;
};

export function CollapsibleList({
  items,
  initialCount,
  moreLabel,
  lessLabel,
  className,
  itemClassName,
}: CollapsibleListProps) {
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const firstRevealed = useRef<HTMLLIElement>(null);
  const collapsible = items.length > initialCount;
  const visible = expanded || !collapsible ? items : items.slice(0, initialCount);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) {
      // Depois que o React renderizar os novos itens.
      requestAnimationFrame(() => firstRevealed.current?.focus());
    }
  };

  return (
    <>
      <ul id={listId} className={className}>
        {visible.map((item, index) => (
          <li
            key={item.key}
            ref={index === initialCount ? firstRevealed : undefined}
            tabIndex={index === initialCount ? -1 : undefined}
            className={cn("outline-offset-2", itemClassName)}
          >
            {item.node}
          </li>
        ))}
      </ul>
      {collapsible ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={toggle}
          className="self-start"
        >
          {expanded ? lessLabel : moreLabel}
          {expanded ? <ChevronUpIcon aria-hidden="true" /> : <ChevronDownIcon aria-hidden="true" />}
        </Button>
      ) : null}
    </>
  );
}
