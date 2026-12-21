"use client";

import {
  ArrowLeft,
  Camera,
  ClipboardCheck,
  FileText,
  ImageOff,
  Info,
  MessageCircle,
  Smartphone,
  UserRound,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { RepairClientDecisionActions } from "@/features/employee/repairs/components/repair-client-decision-actions";

import {
  folioMoney,
  folioMoneyRange,
} from "@/features/employee/repairs/lib/folio-quotation-presentation";
import {
  REPAIR_STATES,
  isRejectedRepair,
} from "@/features/employee/repairs/lib/folio-summary";
import {
  REPAIR_DETAIL_STATUS_MESSAGES,
  getRepairPendingDecision,
  type EmployeeRepairDetail,
  type RepairDetailPhoto,
} from "@/features/employee/repairs/lib/repair-detail";

type EmployeeRepairDetailProps = {
  data: EmployeeRepairDetail;
  decisionActions?: ReactNode;
  audience?: "employee" | "workshop";
  navigation?: { listHref: string; listLabel: string; folioHref: string };
  readOnly?: boolean;
  statusMessage?: string;
  diagnosisActions?: ReactNode;
  evidenceActions?: ReactNode;
  photoActions?: Readonly<Record<string, ReactNode>>;
  workshopActions?: ReactNode;
  relatedTechnician?: { name: string; action: string; recordedAt: string; detail: string } | null;
};

const dateFormatter = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Sin fecha"
    : dateFormatter.format(date);
}

function DetailSection({
  title,
  icon,
  children,
  actions,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950">
          <span className="shrink-0 text-primary">{icon}</span>
          {title}
        </h2>
        {actions}
      </div>

      <div className="mt-4">{children}</div>
    </section>
  );
}

function BudgetAmount({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-dashed border-slate-200 py-3">
      <dt className="text-sm text-slate-500">{label}</dt>

      <dd className="shrink-0 text-right text-sm font-medium text-slate-900">
        {folioMoney(cents)}
      </dd>
    </div>
  );
}

function RepairBudget({ data, inWorkshop = false }: { data: EmployeeRepairDetail; inWorkshop?: boolean }) {
  const { quotation, estimate } = data;

  const excluded =
    isRejectedRepair(data.repair.state) || quotation?.state === "rechazada";

  if (data.quotationMode === "ai" && estimate) {
    return (
      <DetailSection
        title="Estimación de reparación"
        icon={<FileText aria-hidden="true" className="size-5" />}
      >
        <dl>
          <BudgetAmount label="Mínimo estimado" cents={estimate.minimumCents} />

          <BudgetAmount label="Máximo estimado" cents={estimate.maximumCents} />

          <div className="flex justify-between gap-3 pt-3 text-xs text-slate-500">
            <dt>Confianza de la estimación</dt>
            <dd className="capitalize">{estimate.confidence}</dd>
          </div>
        </dl>

        <div className="mt-5 rounded-xl border border-violet-200 bg-violet-50 p-4">
          <p className="text-xs font-medium text-violet-700">
            Estimación de IA
          </p>

          <p className="mt-2 break-words text-xl font-bold text-violet-800">
            {folioMoneyRange(estimate.minimumCents, estimate.maximumCents)}
          </p>

          <p className="mt-1 text-xs text-violet-600">
            MXN · Sujeto a validación técnica
          </p>
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          {inWorkshop
            ? "Está pendiente cotizar todas las reparaciones para presentar el presupuesto al cliente."
            : "El equipo debe permanecer en sucursal hasta que el técnico cotice todas las reparaciones."}
        </p>

        {excluded && (
          <p className="mt-3 text-xs leading-5 text-red-700">
            Esta reparación está excluida del total del equipo.
          </p>
        )}
      </DetailSection>
    );
  }

  if (data.quotationMode === "technician" && quotation) {
    const baseCents = quotation.priceCents;
    const { extra } = quotation;

    const totalLabel =
      !excluded && quotation.state === "autorizada"
        ? "Importe autorizado"
        : "Cotización presentada";

    return (
      <DetailSection
        title="Cotización"
        icon={<FileText aria-hidden="true" className="size-5" />}
      >
        <dl>
          {quotation.internal?.policy && (
            <div className="mb-3 rounded-lg bg-slate-100 p-3 text-sm">
              <dt className="font-semibold">Regla aplicada</dt>
              <dd>{quotation.internal.policy}</dd>
            </div>
          )}
          {quotation.internal && (
            <>
              <BudgetAmount label="Refacciones" cents={quotation.internal.partsCents} />
              <BudgetAmount label="Honorarios" cents={quotation.internal.laborCents} />
              {quotation.internal.extraPartsCents !== null && (
                <BudgetAmount
                  label="Refacciones adicionales"
                  cents={quotation.internal.extraPartsCents}
                />
              )}
              {quotation.internal.extraLaborCents !== null && (
                <BudgetAmount
                  label="Honorarios adicionales"
                  cents={quotation.internal.extraLaborCents}
                />
              )}
              {!inWorkshop && (
                <>
                  <BudgetAmount
                    label="Ganancia efectiva inicial"
                    cents={
                      baseCents -
                      quotation.internal.partsCents -
                      quotation.internal.laborCents
                    }
                  />
                  {extra && (
                    <BudgetAmount
                      label="Ganancia en la propuesta completa"
                      cents={
                        baseCents +
                        extra.amountCents -
                        quotation.internal.partsCents -
                        quotation.internal.laborCents -
                        quotation.internal.extraCents
                      }
                    />
                  )}
                </>
              )}
            </>
          )}
          {!inWorkshop && <BudgetAmount label="Precio inicial" cents={baseCents} />}
          {extra?.state === "autorizada" && (
            <BudgetAmount label="Adicional autorizado" cents={extra.amountCents} />
          )}
        </dl>

        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-xs font-medium text-blue-700">{totalLabel}</p>

          <p className="mt-2 break-words text-2xl font-bold text-blue-800">
            {folioMoneyRange(
              data.repair.price.minimumCents,
              data.repair.price.maximumCents,
            )}
          </p>

          <p className="mt-1 text-xs text-blue-600">Importes en MXN.</p>
        </div>

        {extra && (
          <div
            className={[
              "mt-4 rounded-lg border p-3 text-xs leading-5",
              extra.state === "pendiente"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : extra.state === "rechazada"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-slate-200 bg-slate-50 text-slate-600",
            ].join(" ")}
          >
            <p className="font-semibold">
              {extra.state === "pendiente"
                ? "Adicional pendiente de autorización"
                : extra.state === "rechazada"
                  ? "Adicional rechazado"
                  : "Adicional autorizado"}
              : {folioMoney(extra.amountCents)}
            </p>

            <p className="mt-2 whitespace-pre-wrap break-words">{extra.reason}</p>

            {extra.state !== "autorizada" && (
              <p className="mt-2">
                Este adicional no está incluido en el importe actual.
              </p>
            )}

            {extra.state === "pendiente" && !excluded && (
              <p className="mt-2">
                Importe si se autoriza el adicional:{" "}
                <span className="font-semibold">
                  {folioMoney(baseCents + extra.amountCents)}
                </span>
                .
              </p>
            )}

            {extra.respondedAt && (
              <p className="mt-2">
                Respuesta registrada: {formatDate(extra.respondedAt)}.
              </p>
            )}
          </div>
        )}

        {quotation.state === "pendiente" && (
          <p className="mt-4 text-xs leading-5 text-amber-700">
            Cotización inicial pendiente de autorización del cliente.
          </p>
        )}

        {quotation.respondedAt && (
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Respuesta a la cotización inicial: {formatDate(quotation.respondedAt)}.
          </p>
        )}

        {excluded && (
          <p className="mt-4 text-xs leading-5 text-red-700">
            Se conserva el importe presentado para consulta. Esta reparación está excluida
            del total del equipo.
          </p>
        )}
      </DetailSection>
    );
  }

  return (
    <DetailSection
      title="Presupuesto"
      icon={<FileText aria-hidden="true" className="size-5" />}
    >
      <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xl font-semibold text-slate-700">
        {quotation || estimate ? "Por confirmar" : "Sin cotización"}
      </p>

      <p className="mt-4 text-sm leading-6 text-slate-500">
        El presupuesto se mostrará cuando todas las reparaciones tengan una
        estimación de IA o todas estén cotizadas por el técnico.
      </p>
    </DetailSection>
  );
}

function RepairEvidencePhoto({
  photo,
  order,
  subfolio,
}: {
  photo: RepairDetailPhoto | null;
  order: number;
  subfolio: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = photo?.url;

  return (
    <figure>
      {url && !failed ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir evidencia ${order} de ${subfolio}`}
          className="block aspect-[4/3] overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={`Evidencia ${order} de la reparación ${subfolio}`}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        </a>
      ) : (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-center">
          <ImageOff aria-hidden="true" className="size-6 text-slate-400" />

          <p className="text-xs leading-5 text-slate-500">
            {photo ? "Fotografía no disponible" : "Sin fotografía"}
          </p>
        </div>
      )}

      <figcaption className="mt-2 text-xs text-slate-500">
        Evidencia {order}
      </figcaption>
    </figure>
  );
}

export function EmployeeRepairDetailView({
  data,
  decisionActions,
  audience = "employee",
  navigation,
  readOnly = false,
  statusMessage,
  diagnosisActions,
  evidenceActions,
  photoActions,
  workshopActions,
  relatedTechnician,
}: EmployeeRepairDetailProps) {
  const { repair } = data;
  const state = REPAIR_STATES[repair.state];
  const inWorkshop = audience === "workshop";
  const folioHref = navigation?.folioHref ?? (inWorkshop ? `/tecnico/equipos/${data.folioId}` : `/empleado/reparaciones/${data.folioId}`);
  const pendingDecision = getRepairPendingDecision(data);

  const waitingForDiagnosis =
    data.quotationMode === "ai" && !repair.diagnosis?.trim();

  const digits = data.customerPhone.replace(/\D/g, "");
  const internationalPhone = digits.length === 10 ? `52${digits}` : digits;

  const whatsappHref = /^[1-9]\d{10,14}$/.test(internationalPhone)
    ? `https://wa.me/${internationalPhone}`
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <nav
            aria-label="Ruta de navegación"
            className="text-xs text-slate-500"
          >
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link
                  href={navigation?.listHref ?? (inWorkshop ? "/tecnico/equipos" : "/empleado/reparaciones")}
                  className="hover:text-primary hover:underline"
                >
                  {navigation?.listLabel ?? (inWorkshop ? "Equipos" : "Reparaciones")}
                </Link>
              </li>

              <li aria-hidden="true">/</li>

              <li>
                <Link
                  href={folioHref}
                  className="font-mono hover:text-primary hover:underline"
                >
                  {data.folio}
                </Link>
              </li>

              <li aria-hidden="true">/</li>

              <li aria-current="page" className="font-mono text-slate-900">
                {repair.subfolio}
              </li>
            </ol>
          </nav>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
            Detalle de reparación
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {inWorkshop ? "Consulta y actualiza la información técnica de este subfolio." : "Consulta el reporte, diagnóstico, presupuesto y estado de este subfolio."}
          </p>
        </div>

        <Link
          href={folioHref}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver al equipo
        </Link>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <DetailSection
          title="Cliente"
          icon={<UserRound aria-hidden="true" className="size-5" />}
        >
          <p className="break-words text-sm font-semibold text-slate-900">
            {data.customerName}
          </p>

          <p className="mt-2 text-sm text-slate-500">{data.customerPhone}</p>

          <p className="mt-2 text-xs text-slate-500">
            Sucursal: {data.branchName}
          </p>
        </DetailSection>

        <DetailSection
          title="Equipo"
          icon={<Smartphone aria-hidden="true" className="size-5" />}
        >
          <p className="break-words text-sm font-semibold text-slate-900">
            {data.equipmentName}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Color: {data.color || "No indicado"}
            {data.imeiLastFour && <span> · IMEI: ····{data.imeiLastFour}</span>}
          </p>

          <p className="mt-3 font-mono text-xs text-primary">
            Folio: {data.folio}
          </p>
        </DetailSection>

        <DetailSection
          title="Reparación actual"
          icon={<Wrench aria-hidden="true" className="size-5" />}
        >
          <p className="break-words text-sm font-semibold text-slate-900">
            {repair.repairTypeName}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            Categoría: {repair.categoryName}
          </p>

          <p className="mt-2 font-mono text-xs text-slate-600">
            {repair.subfolio}
          </p>

          <span
            className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
          >
            {state.label}
          </span>
        </DetailSection>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <DetailSection
            title="Información del problema"
            icon={<Info aria-hidden="true" className="size-5" />}
          >
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_190px]">
              <div>
                <h3 className="text-xs font-medium text-slate-500">
                  {repair.origin === "tecnico"
                    ? "Problema registrado por el técnico"
                    : "Reporte inicial del cliente"}
                </h3>

                <p className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
                  {repair.problemDescription}
                </p>
              </div>

              <dl>
                <dt className="text-xs font-medium text-slate-500">
                  {inWorkshop ? "Técnico relacionado" : "Cotizada por"}
                </dt>

                <dd className="mt-2 break-words text-sm font-medium text-slate-900">
                  {(inWorkshop ? relatedTechnician?.name : null) ?? data.quotation?.quotedBy ??
                    (data.quotation
                      ? "No indicado"
                      : "Sin cotización técnica registrada")}
                </dd>

                {data.quotation && (
                  <dd className="mt-2 text-xs leading-5 text-slate-500">
                    {formatDate((inWorkshop ? relatedTechnician?.recordedAt : null) ?? data.quotation.quotedAt)}
                  </dd>
                )}
              </dl>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Reparación registrada:{" "}
              <time dateTime={repair.createdAt}>
                {formatDate(repair.createdAt)}
              </time>
              .
            </p>
          </DetailSection>

          <DetailSection
            title={
              waitingForDiagnosis
                ? "Validación técnica pendiente"
                : "Diagnóstico del técnico"
            }
            icon={<ClipboardCheck aria-hidden="true" className="size-5" />}
            actions={diagnosisActions}
          >
            {repair.diagnosis?.trim() ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                {repair.diagnosis}
              </p>
            ) : (
              <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-500">
                {waitingForDiagnosis
                  ? "El presupuesto inicial fue estimado por IA. Está pendiente la revisión técnica del equipo."
                  : "Todavía no hay un diagnóstico técnico registrado."}
              </p>
            )}
          </DetailSection>

          {(inWorkshop || data.photos.length > 0 ||
            repair.state !== "pendiente_cotizacion") && (
              <DetailSection
                title="Evidencias fotográficas de la reparación"
                icon={<Camera aria-hidden="true" className="size-5" />}
                actions={evidenceActions}
              >
                <p className="text-xs text-slate-500">
                  {data.photos.length}/4 fotografías registradas en este subfolio.
                </p>

                {data.photosWarning && (
                  <p
                    role="status"
                    className="mt-4 rounded-lg bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-800"
                  >
                    {data.photosWarning}
                  </p>
                )}

                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((order) => {
                    const photo =
                      data.photos.find((item) => item.order === order) ?? null;

                    return (
                      <div key={`${photo?.id ?? order}-${photo?.url ?? "empty"}`}>
                        <RepairEvidencePhoto photo={photo} order={order} subfolio={repair.subfolio} />
                        {photo && photoActions?.[photo.id]}
                      </div>
                    );
                  })}
                </div>

                {data.photos.length > 0 && (
                  <p className="mt-4 text-xs text-slate-500">
                    Haz clic en una fotografía para abrirla en tamaño completo.
                  </p>
                )}
              </DetailSection>
            )}
        </div>

        <aside
          aria-label="Presupuesto y estado de la reparación"
          className="min-w-0 space-y-5"
        >
          <RepairBudget data={data} inWorkshop={inWorkshop} />

          <DetailSection
            title="Estado actual"
            icon={<ClipboardCheck aria-hidden="true" className="size-5" />}
          >
            <span
              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${state.className}`}
            >
              {state.label}
            </span>

            <p className="mt-3 text-xs leading-5 text-slate-500">
              {statusMessage ?? (pendingDecision === "requote"
                ? "La cotización inicial fue autorizada. Está pendiente la respuesta del cliente al adicional."
                : REPAIR_DETAIL_STATUS_MESSAGES[repair.state])}
            </p>

            {!inWorkshop && !readOnly && pendingDecision && (
              <div className="mt-4">
                {decisionActions ?? <RepairClientDecisionActions data={data} />}
              </div>
            )}

            <p className="mt-4 border-t border-slate-200 pt-3 text-xs leading-5 text-slate-500">
              Última actualización de la reparación:{" "}
              <time dateTime={repair.updatedAt}>
                {formatDate(repair.updatedAt)}
              </time>
              .
            </p>
          </DetailSection>

          {inWorkshop && workshopActions}
          {!inWorkshop && (
            <DetailSection
              title="Acciones rápidas"
              icon={<MessageCircle aria-hidden="true" className="size-5" />}
            >
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                >
                  <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
                  WhatsApp del cliente
                </a>
              ) : (
                <p className="text-sm leading-6 text-slate-500">
                  El teléfono registrado no permite abrir WhatsApp.
                </p>
              )}
            </DetailSection>
          )}
        </aside>
      </div>
    </div>
  );
}
