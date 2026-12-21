import type { AiQuotationReference } from "@/features/quotations/lib/reception-quotation";

export function AiQuotationReferences({ references }: { references?: AiQuotationReference[] }) {
  if (!references?.length) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-500">
      <span>Fuentes:</span>
      {references.map((reference, index) => (
        <a
          key={reference.url}
          href={reference.url}
          target="_blank"
          rel="noopener noreferrer"
          title={reference.title}
          className="max-w-full break-all rounded text-blue-600 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          [{index + 1}] {new URL(reference.url).hostname}
        </a>
      ))}
    </div>
  );
}
