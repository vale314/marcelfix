"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  LIVE_QUOTATION_EVENTS,
  getLiveQuotationResponseChannel,
  type LiveQuotationResponsePayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import {
  createLiveQuotationResponse,
  type CreateLiveQuotationResponseInput,
  type CreateLiveQuotationResponseResult,
} from "@/features/technician/quotations/actions/create-live-quotation-response";
import { createClient } from "@/lib/supabase/client";

export type WorkshopQuotationResponseStatus =
  | "ready"
  | "sending"
  | "sent"
  | "error";

export type WorkshopQuotationResponseInput = Omit<
  CreateLiveQuotationResponseInput,
  "requestToken"
>;

type PreparedResponse = Extract<
  CreateLiveQuotationResponseResult,
  { status: "success" }
>["data"];

export type UseWorkshopQuotationResponseResult = {
  status: WorkshopQuotationResponseStatus;
  response: LiveQuotationResponsePayload | null;
  errorMessage: string | null;
  sendResponse: (input: WorkshopQuotationResponseInput) => Promise<boolean>;
};

export function useWorkshopQuotationResponse(
  requestToken: string,
): UseWorkshopQuotationResponseResult {
  const supabase = useMemo(() => createClient(), []);

  const [status, setStatus] =
    useState<WorkshopQuotationResponseStatus>("ready");

  const [response, setResponse] = useState<LiveQuotationResponsePayload | null>(
    null,
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeRef = useRef(true);
  const sendingRef = useRef(false);
  const sentRef = useRef(false);
  const preparedRef = useRef<PreparedResponse | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const releaseChannel = useCallback(
    async (channel: RealtimeChannel) => {
      try {
        await supabase.removeChannel(channel);
      } catch {
        console.error("No fue posible cerrar el canal de cotización.");
      }
    },
    [supabase],
  );

  useEffect(() => {
    activeRef.current = true;

    return () => {
      activeRef.current = false;

      const channel = channelRef.current;
      channelRef.current = null;

      if (channel) {
        void releaseChannel(channel);
      }
    };
  }, [releaseChannel]);

  const sendResponse = useCallback(
    async (input: WorkshopQuotationResponseInput): Promise<boolean> => {
      if (!activeRef.current || sendingRef.current) {
        return false;
      }

      if (sentRef.current) {
        return true;
      }

      sendingRef.current = true;
      setStatus("sending");
      setErrorMessage(null);

      let channel: RealtimeChannel | null = null;
      let sent = false;
      let failureMessage: string | null = null;

      try {
        let prepared = preparedRef.current;

        if (!prepared) {
          const result = await createLiveQuotationResponse({
            requestToken,
            technicianNip: input.technicianNip,
            items: input.items,
          });

          if (!activeRef.current) {
            return false;
          }

          if (result.status === "error") {
            throw new QuotationResponseError(result.message);
          }

          prepared = result.data;
          preparedRef.current = prepared;
          setResponse(prepared.response);
        }

        if (prepared.response.expiresAt <= Date.now()) {
          throw new QuotationResponseError(
            "La solicitud de cotización ya expiró.",
          );
        }

        channel = supabase.channel(
          getLiveQuotationResponseChannel(prepared.response.requestId),
          {
            config: {
              broadcast: { ack: true },
            },
          },
        );

        channelRef.current = channel;

        await waitForSubscription(channel);

        if (!activeRef.current) {
          return false;
        }

        if (prepared.response.expiresAt <= Date.now()) {
          throw new QuotationResponseError(
            "La solicitud expiró antes de enviar la cotización.",
          );
        }

        const sendResult = await channel.send({
          type: "broadcast",
          event: LIVE_QUOTATION_EVENTS.response,
          payload: prepared.broadcastMessage,
        });

        if (sendResult !== "ok") {
          throw new QuotationResponseError(
            "No se confirmó el envío. Puedes reintentar la misma cotización.",
          );
        }

        sent = true;
      } catch (error) {
        failureMessage =
          error instanceof QuotationResponseError
            ? error.message
            : "No fue posible enviar la cotización. Inténtalo nuevamente.";
      } finally {
        if (channel && channelRef.current === channel) {
          channelRef.current = null;
          await releaseChannel(channel);
        }

        sendingRef.current = false;
      }

      if (!activeRef.current) {
        return false;
      }

      if (sent) {
        sentRef.current = true;
        setStatus("sent");
        return true;
      }

      setStatus("error");
      setErrorMessage(failureMessage);
      return false;
    },
    [requestToken, supabase, releaseChannel],
  );

  return {
    status,
    response,
    errorMessage,
    sendResponse,
  };
}

class QuotationResponseError extends Error {}

function waitForSubscription(channel: RealtimeChannel): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(
        new QuotationResponseError(
          "La conexión tardó demasiado. Reintenta el envío.",
        ),
      );
    }, 12_000);

    try {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          window.clearTimeout(timeoutId);
          resolve();
          return;
        }

        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          window.clearTimeout(timeoutId);

          reject(
            new QuotationResponseError(
              "No fue posible conectar para enviar la cotización.",
            ),
          );
        }
      });
    } catch (error) {
      window.clearTimeout(timeoutId);
      reject(error);
    }
  });
}
