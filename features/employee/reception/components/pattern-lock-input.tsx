"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";

export type PatternNode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

type PatternLockInputProps = {
  value: PatternNode[];
  onChange: (value: PatternNode[]) => void;
  disabled?: boolean;
};

const patternNodes: PatternNode[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const nodePositions: Record<
  PatternNode,
  {
    x: number;
    y: number;
  }
> = {
  1: { x: 16.667, y: 16.667 },
  2: { x: 50, y: 16.667 },
  3: { x: 83.333, y: 16.667 },
  4: { x: 16.667, y: 50 },
  5: { x: 50, y: 50 },
  6: { x: 83.333, y: 50 },
  7: { x: 16.667, y: 83.333 },
  8: { x: 50, y: 83.333 },
  9: { x: 83.333, y: 83.333 },
};

export function PatternLockInput({
  value,
  onChange,
  disabled = false,
}: PatternLockInputProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const patternRef = useRef(value);

  useEffect(() => {
    patternRef.current = value;
  }, [value]);

  useEffect(() => {
    if (!isDrawing) {
      return;
    }

    function finishDrawing() {
      setIsDrawing(false);
    }

    window.addEventListener("pointerup", finishDrawing);
    window.addEventListener("pointercancel", finishDrawing);

    return () => {
      window.removeEventListener("pointerup", finishDrawing);
      window.removeEventListener("pointercancel", finishDrawing);
    };
  }, [isDrawing]);

  function emitChange(nextPattern: PatternNode[]) {
    patternRef.current = nextPattern;
    onChange(nextPattern);
  }

  function startPattern(node: PatternNode) {
    if (disabled) {
      return;
    }

    emitChange([node]);
    setIsDrawing(true);
  }

  function appendNode(node: PatternNode) {
    if (disabled) {
      return;
    }

    const currentPattern = patternRef.current;

    if (currentPattern.includes(node)) {
      return;
    }

    const lastNode = currentPattern.at(-1);
    const nextPattern = [...currentPattern];

    if (lastNode) {
      const intermediateNode = getIntermediateNode(lastNode, node);

      if (intermediateNode && !nextPattern.includes(intermediateNode)) {
        nextPattern.push(intermediateNode);
      }
    }

    nextPattern.push(node);
    emitChange(nextPattern);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!isDrawing || disabled) {
      return;
    }

    event.preventDefault();

    const element = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-pattern-node]");

    if (!element || !event.currentTarget.contains(element)) {
      return;
    }

    const node = Number(element.dataset.patternNode);

    if (isPatternNode(node)) {
      appendNode(node);
    }
  }

  function clearPattern() {
    setIsDrawing(false);
    emitChange([]);
  }

  return (
    <div>
      <div
        aria-label="Patrón de desbloqueo"
        onPointerMove={handlePointerMove}
        onContextMenu={(event) => event.preventDefault()}
        className={`relative mx-auto aspect-square w-full max-w-sm touch-none overflow-hidden rounded-2xl border bg-slate-50 ${
          disabled
            ? "cursor-not-allowed border-slate-200 opacity-60"
            : "border-slate-300"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
        >
          {value.slice(1).map((node, index) => {
            const previousNode = value[index];
            const start = nodePositions[previousNode];
            const end = nodePositions[node];

            return (
              <line
                key={`${previousNode}-${node}`}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke="rgb(37 99 235)"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
          {patternNodes.map((node) => {
            const selectedPosition = value.indexOf(node);
            const isSelected = selectedPosition >= 0;

            return (
              <button
                key={node}
                type="button"
                data-pattern-node={node}
                disabled={disabled}
                aria-label={`Punto ${node}`}
                aria-pressed={isSelected}
                onPointerDown={(event) => {
                  event.preventDefault();
                  startPattern(node);
                }}
                onClick={(event) => {
                  if (event.detail === 0) {
                    appendNode(node);
                  }
                }}
                className="group grid place-items-center outline-none"
              >
                <span
                  className={`relative z-10 grid size-10 place-items-center rounded-full border-2 transition ${
                    isSelected
                      ? "border-blue-600 bg-blue-600 text-white shadow-md ring-4 ring-blue-100"
                      : "border-slate-400 bg-white group-hover:border-blue-500 group-focus-visible:ring-4 group-focus-visible:ring-blue-100"
                  }`}
                >
                  {isSelected ? (
                    <span className="text-xs font-bold">
                      {selectedPosition + 1}
                    </span>
                  ) : (
                    <span className="size-2.5 rounded-full bg-slate-400" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <p aria-live="polite" className="text-sm text-slate-500">
          {value.length === 0
            ? "Une al menos 4 puntos."
            : `${value.length} ${
                value.length === 1
                  ? "punto seleccionado"
                  : "puntos seleccionados"
              }.`}
        </p>

        <button
          type="button"
          onClick={clearPattern}
          disabled={disabled || value.length === 0}
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 transition hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
        >
          <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.8} />
          Limpiar patrón
        </button>
      </div>
    </div>
  );
}

function getIntermediateNode(
  startNode: PatternNode,
  endNode: PatternNode,
): PatternNode | null {
  const startIndex = startNode - 1;
  const endIndex = endNode - 1;

  const startRow = Math.floor(startIndex / 3);
  const startColumn = startIndex % 3;

  const endRow = Math.floor(endIndex / 3);
  const endColumn = endIndex % 3;

  const middleRow = (startRow + endRow) / 2;
  const middleColumn = (startColumn + endColumn) / 2;

  if (!Number.isInteger(middleRow) || !Number.isInteger(middleColumn)) {
    return null;
  }

  const middleNode = middleRow * 3 + middleColumn + 1;

  if (
    middleNode === startNode ||
    middleNode === endNode ||
    !isPatternNode(middleNode)
  ) {
    return null;
  }

  return middleNode;
}

function isPatternNode(value: number): value is PatternNode {
  return Number.isInteger(value) && value >= 1 && value <= 9;
}
