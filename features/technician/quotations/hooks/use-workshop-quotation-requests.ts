"use client";

import { useEffect, useMemo, useState } from "react";

import {
  LIVE_QUOTATION_EVENTS,
  LIVE_QUOTATION_REQUESTS_CHANNEL,
  type LiveQuotationClosurePayload,
  type LiveQuotationRequestPayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import { verifyLiveQuotationClosure } from "@/features/technician/quotations/actions/verify-live-quotation-closure";
import { verifyLiveQuotationRequest } from "@/features/technician/quotations/actions/verify-live-quotation-request";
import { createClient } from "@/lib/supabase/client";

export type WorkshopQuotationRequest = {
  request: LiveQuotationRequestPayload;
  requestToken: string;
  requestTokenDigest: string;
};

export type WorkshopQuotationConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected";

export type UseWorkshopQuotationRequestsResult = {
  requests: WorkshopQuotationRequest[];
  connectionStatus: WorkshopQuotationConnectionStatus;
  errorMessage: string | null;
};

function extractToken(payload: unknown): string | null {
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return null;
  }

  const token: unknown = Reflect.get(payload, "token");

  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 200_000
  ) {
    return null;
  }

  return token;
}

function matchesClosure(
  item: WorkshopQuotationRequest,
  closure: LiveQuotationClosurePayload,
) {
  return (
    item.request.requestId === closure.requestId &&
    item.request.branchId === closure.branchId &&
    item.requestTokenDigest === closure.requestTokenDigest
  );
}

export function useWorkshopQuotationRequests(): UseWorkshopQuotationRequestsResult {
  const supabase = useMemo(() => createClient(), []);

  const [requests, setRequests] = useState<WorkshopQuotationRequest[]>([]);

  const [connectionStatus, setConnectionStatus] =
    useState<WorkshopQuotationConnectionStatus>("connecting");

  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    const verifyingRequests = new Set<string>();
    const verifyingClosures = new Set<string>();

    /*
     * Conservamos los cierres mientras la pantalla esté abierta.
     * Así, una solicitud cuya validación termine después de su cierre
     * no vuelve a agregarse a la lista.
     */
    const closedRequests = new Map<string, LiveQuotationClosurePayload>();

    const channel = supabase.channel(LIVE_QUOTATION_REQUESTS_CHANNEL);

    function reportVerificationError(result: {
      code: string;
      message: string;
    }) {
      if (
        !active ||
        result.code === "invalid_request" ||
        result.code === "invalid_closure"
      ) {
        return;
      }

      setVerificationError(result.message);
    }

    async function receiveRequest(payload: unknown) {
      if (!active) {
        return;
      }

      const token = extractToken(payload);

      if (!token || verifyingRequests.has(token)) {
        return;
      }

      verifyingRequests.add(token);

      try {
        const result = await verifyLiveQuotationRequest(token);

        if (!active) {
          return;
        }

        if (result.status !== "success") {
          reportVerificationError(result);
          return;
        }

        if (result.request.expiresAt <= Date.now()) {
          return;
        }

        const item: WorkshopQuotationRequest = {
          request: result.request,
          requestToken: token,
          requestTokenDigest: result.requestTokenDigest,
        };

        const previousClosure = closedRequests.get(item.requestTokenDigest);

        if (previousClosure && matchesClosure(item, previousClosure)) {
          return;
        }

        setVerificationError(null);

        setRequests((current) => {
          const alreadyExists = current.some(
            (existing) => existing.request.requestId === item.request.requestId,
          );

          if (alreadyExists) {
            return current;
          }

          return [...current, item].sort(
            (first, second) =>
              Date.parse(first.request.createdAt) -
              Date.parse(second.request.createdAt),
          );
        });
      } catch {
        if (active) {
          setVerificationError(
            "No fue posible verificar una solicitud recibida.",
          );
        }
      } finally {
        verifyingRequests.delete(token);
      }
    }

    async function receiveClosure(payload: unknown) {
      if (!active) {
        return;
      }

      const token = extractToken(payload);

      if (!token || verifyingClosures.has(token)) {
        return;
      }

      verifyingClosures.add(token);

      try {
        const result = await verifyLiveQuotationClosure(token);

        if (!active) {
          return;
        }

        if (result.status !== "success") {
          reportVerificationError(result);
          return;
        }

        const closure = result.closure;

        closedRequests.set(closure.requestTokenDigest, closure);

        setVerificationError(null);

        setRequests((current) => {
          const remaining = current.filter(
            (item) => !matchesClosure(item, closure),
          );

          return remaining.length === current.length ? current : remaining;
        });
      } catch {
        if (active) {
          setVerificationError(
            "No fue posible verificar el cierre de una solicitud.",
          );
        }
      } finally {
        verifyingClosures.delete(token);
      }
    }

    channel.on(
      "broadcast",
      { event: LIVE_QUOTATION_EVENTS.request },
      (message) => {
        void receiveRequest(message.payload);
      },
    );

    channel.on(
      "broadcast",
      { event: LIVE_QUOTATION_EVENTS.closed },
      (message) => {
        void receiveClosure(message.payload);
      },
    );

    channel.subscribe((status) => {
      if (!active) {
        return;
      }

      if (status === "SUBSCRIBED") {
        setConnectionStatus("connected");
        setConnectionError(null);
        return;
      }

      if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        setConnectionStatus("disconnected");
        setConnectionError(
          "No hay conexión en tiempo real con las solicitudes de cotización.",
        );
      }
    });

    const expirationTimer = window.setInterval(() => {
      if (!active) {
        return;
      }

      const now = Date.now();

      setRequests((current) => {
        const remaining = current.filter(
          (item) => item.request.expiresAt > now,
        );

        return remaining.length === current.length ? current : remaining;
      });
    }, 1_000);

    return () => {
      active = false;

      window.clearInterval(expirationTimer);

      closedRequests.clear();

      void supabase.removeChannel(channel).catch(() => {
        console.error(
          "No fue posible cerrar el canal de cotizaciones del taller.",
        );
      });
    };
  }, [supabase]);

  return {
    requests,
    connectionStatus,
    errorMessage: connectionError ?? verificationError,
  };
}
