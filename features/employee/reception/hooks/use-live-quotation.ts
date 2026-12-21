"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createAiReceptionQuotation } from "@/features/employee/reception/actions/create-ai-reception-quotation";
import { createLiveQuotationClosure } from "@/features/employee/reception/actions/create-live-quotation-closure";
import { createLiveQuotationRequest } from "@/features/employee/reception/actions/create-live-quotation-request";
import { verifyLiveQuotationResponse } from "@/features/employee/reception/actions/verify-live-quotation-response";
import type {
  QuotationStepStatus,
  ReceptionQuotation,
} from "@/features/employee/reception/components/quotation-step";
import {
  LIVE_QUOTATION_EVENTS,
  LIVE_QUOTATION_REQUESTS_CHANNEL,
  getLiveQuotationResponseChannel,
  type LiveQuotationRequestPayload,
} from "@/features/quotations/lib/live-quotation-protocol";
import { createClient } from "@/lib/supabase/client";

const requestChannelName = LIVE_QUOTATION_REQUESTS_CHANNEL;
const requestEvent = LIVE_QUOTATION_EVENTS.request;
const responseEvent = LIVE_QUOTATION_EVENTS.response;
const closedEvent = LIVE_QUOTATION_EVENTS.closed;

type LiveQuotationRequestInput = Parameters<
  typeof createLiveQuotationRequest
>[0];

type ClosureReason = "cancelled" | "customer_rejected" | "accepted";

type ClosureResult =
  | {
      success: true;
    }
  | {
      success: false;
      message: string;
    };

export type UseLiveQuotationResult = {
  status: QuotationStepStatus;
  request: LiveQuotationRequestPayload | null;
  requestToken: string | null;
  responseToken: string | null;
  quotation: ReceptionQuotation | null;
  errorMessage: string | null;
  hasExpired: boolean;
  isQuotingWithAi: boolean;
  quoteWithAi: () => Promise<void>;
  sendRequest: (input: LiveQuotationRequestInput) => Promise<void>;
  retry: () => Promise<void>;
  cancelRequest: () => Promise<void>;
  rejectQuotation: () => Promise<boolean>;
  acceptQuotation: () => Promise<boolean>;
  resetQuotation: () => Promise<void>;
};

function extractToken(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const token = Reflect.get(payload, "token");

  if (typeof token !== "string" || !token.trim()) {
    return null;
  }

  return token;
}

function waitForSubscription(channel: RealtimeChannel) {
  return new Promise<void>((resolve, reject) => {
    let settled = false;

    channel.subscribe((status) => {
      if (settled) {
        return;
      }

      if (status === "SUBSCRIBED") {
        settled = true;
        resolve();
        return;
      }

      if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        settled = true;

        reject(
          new Error("No fue posible establecer la conexión en tiempo real."),
        );
      }
    });
  });
}

export function useLiveQuotation(): UseLiveQuotationResult {
  const supabase = useMemo(() => createClient(), []);

  const [status, setStatus] = useState<QuotationStepStatus>("ready");

  const [request, setRequest] = useState<LiveQuotationRequestPayload | null>(
    null,
  );

  const [requestToken, setRequestToken] = useState<string | null>(null);

  const [responseToken, setResponseToken] = useState<string | null>(null);

  const [quotation, setQuotation] = useState<ReceptionQuotation | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasExpired, setHasExpired] = useState(false);
  const [isQuotingWithAi, setIsQuotingWithAi] = useState(false);

  const requestChannelRef = useRef<RealtimeChannel | null>(null);

  const responseChannelRef = useRef<RealtimeChannel | null>(null);

  const requestTokenRef = useRef<string | null>(null);
  const responseTokenRef = useRef<string | null>(null);

  const lastInputRef = useRef<LiveQuotationRequestInput | null>(null);

  const expirationTimerRef = useRef<number | null>(null);
  const operationIdRef = useRef(0);
  const verificationInProgressRef = useRef(false);
  const requestClosedRef = useRef(false);
  const mountedRef = useRef(false);

  const clearExpirationTimer = useCallback(() => {
    if (expirationTimerRef.current !== null) {
      window.clearTimeout(expirationTimerRef.current);
      expirationTimerRef.current = null;
    }
  }, []);

  const cleanupChannels = useCallback(async () => {
    const requestChannel = requestChannelRef.current;
    const responseChannel = responseChannelRef.current;

    requestChannelRef.current = null;
    responseChannelRef.current = null;

    const removals: Promise<unknown>[] = [];

    if (requestChannel) {
      removals.push(supabase.removeChannel(requestChannel));
    }

    if (responseChannel) {
      removals.push(supabase.removeChannel(responseChannel));
    }

    await Promise.allSettled(removals);
  }, [supabase]);

  const clearQuotationState = useCallback(() => {
    requestTokenRef.current = null;
    responseTokenRef.current = null;
    verificationInProgressRef.current = false;

    setRequest(null);
    setRequestToken(null);
    setResponseToken(null);
    setQuotation(null);
    setErrorMessage(null);
    setHasExpired(false);
    setIsQuotingWithAi(false);
  }, []);

  const publishClosure = useCallback(
    async (reason: ClosureReason): Promise<ClosureResult> => {
      const currentRequestToken = requestTokenRef.current;

      const currentResponseToken = responseTokenRef.current;

      if (!currentRequestToken) {
        return {
          success: true,
        };
      }

      try {
        const result = await createLiveQuotationClosure({
          requestToken: currentRequestToken,
          ...(currentResponseToken
            ? {
                responseToken: currentResponseToken,
              }
            : {}),
          reason,
        });

        if (result.status !== "success") {
          return {
            success: false,
            message:
              result.message ??
              "No fue posible cerrar la solicitud de cotización.",
          };
        }

        const channel = requestChannelRef.current;

        if (!channel) {
          return {
            success: false,
            message: "Se perdió la conexión con el canal de cotizaciones.",
          };
        }

        const sendResult = await channel.send({
          type: "broadcast",
          event: closedEvent,
          payload: result.broadcastMessage,
        });

        if (sendResult !== "ok") {
          return {
            success: false,
            message: "No fue posible notificar el cierre de la cotización.",
          };
        }

        return {
          success: true,
        };
      } catch {
        return {
          success: false,
          message: "No fue posible cerrar la solicitud de cotización.",
        };
      }
    },
    [],
  );

  const sendRequest = useCallback(
    async (input: LiveQuotationRequestInput) => {
      const operationId = operationIdRef.current + 1;

      operationIdRef.current = operationId;
      lastInputRef.current = input;

      if (requestTokenRef.current && !requestClosedRef.current) {
        requestClosedRef.current = true;
        await publishClosure("cancelled");
      }

      clearExpirationTimer();
      await cleanupChannels();
      clearQuotationState();

      if (!mountedRef.current || operationIdRef.current !== operationId) {
        return;
      }

      setStatus("sending");
      setErrorMessage(null);

      try {
        const result = await createLiveQuotationRequest(input);

        if (!mountedRef.current || operationIdRef.current !== operationId) {
          return;
        }

        if (result.status !== "success") {
          throw new Error(
            result.message ??
              "No fue posible crear la solicitud de cotización.",
          );
        }

        const nextRequest = result.data.request;
        const nextRequestToken = result.data.broadcastMessage.token;

        requestClosedRef.current = false;
        requestTokenRef.current = nextRequestToken;

        setRequest(nextRequest);
        setRequestToken(nextRequestToken);

        const responseChannel = supabase.channel(
          getLiveQuotationResponseChannel(nextRequest.requestId),
        );

        responseChannelRef.current = responseChannel;

        responseChannel.on(
          "broadcast",
          {
            event: responseEvent,
          },
          (message) => {
            const incomingResponseToken = extractToken(message.payload);

            if (
              !incomingResponseToken ||
              verificationInProgressRef.current ||
              requestClosedRef.current ||
              requestTokenRef.current !== nextRequestToken
            ) {
              return;
            }

            verificationInProgressRef.current = true;

            void verifyLiveQuotationResponse({
              requestToken: nextRequestToken,
              responseToken: incomingResponseToken,
            })
              .then(async (verificationResult) => {
                if (
                  !mountedRef.current ||
                  operationIdRef.current !== operationId ||
                  requestClosedRef.current ||
                  requestTokenRef.current !== nextRequestToken
                ) {
                  return;
                }

                /*
                 * Un token inválido puede provenir de
                 * ruido en un canal público. Se ignora
                 * y se continúa esperando.
                 */
                if (verificationResult.status !== "success") {
                  return;
                }

                const verifiedQuotation: ReceptionQuotation =
                  verificationResult.quotation;

                responseTokenRef.current = incomingResponseToken;

                setResponseToken(incomingResponseToken);

                setQuotation(verifiedQuotation);
                setStatus("received");
                setErrorMessage(null);

                clearExpirationTimer();

                if (responseChannelRef.current === responseChannel) {
                  responseChannelRef.current = null;
                }

                await supabase.removeChannel(responseChannel);
              })
              .finally(() => {
                verificationInProgressRef.current = false;
              });
          },
        );

        await waitForSubscription(responseChannel);

        if (!mountedRef.current || operationIdRef.current !== operationId) {
          await cleanupChannels();
          return;
        }

        const requestChannel = supabase.channel(requestChannelName);

        requestChannelRef.current = requestChannel;

        await waitForSubscription(requestChannel);

        if (!mountedRef.current || operationIdRef.current !== operationId) {
          await cleanupChannels();
          return;
        }

        const broadcastResult = await requestChannel.send({
          type: "broadcast",
          event: requestEvent,
          payload: result.data.broadcastMessage,
        });

        if (broadcastResult !== "ok") {
          throw new Error("No fue posible enviar la solicitud al taller.");
        }

        setStatus("waiting");

        const expirationTime = nextRequest.expiresAt;

        const millisecondsUntilExpiration = expirationTime - Date.now();

        if (
          !Number.isFinite(millisecondsUntilExpiration) ||
          millisecondsUntilExpiration <= 0
        ) {
          if (Number.isFinite(millisecondsUntilExpiration)) {
            setHasExpired(true);
          }

          throw new Error("La solicitud de cotización ya expiró.");
        }

        expirationTimerRef.current = window.setTimeout(() => {
          if (
            !mountedRef.current ||
            operationIdRef.current !== operationId ||
            requestClosedRef.current
          ) {
            return;
          }

          requestClosedRef.current = true;
          operationIdRef.current += 1;

          responseTokenRef.current = null;

          setResponseToken(null);
          setStatus("error");
          setHasExpired(true);

          setErrorMessage(
            "La solicitud expiró sin recibir una cotización. Puedes intentarlo nuevamente.",
          );

          void cleanupChannels();
        }, millisecondsUntilExpiration);
      } catch (error) {
        if (!mountedRef.current || operationIdRef.current !== operationId) {
          return;
        }

        requestClosedRef.current = true;

        clearExpirationTimer();
        await cleanupChannels();

        requestTokenRef.current = null;
        responseTokenRef.current = null;

        setRequestToken(null);
        setResponseToken(null);
        setQuotation(null);
        setStatus("error");

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No fue posible solicitar la cotización.",
        );
      }
    },
    [
      cleanupChannels,
      clearExpirationTimer,
      clearQuotationState,
      publishClosure,
      supabase,
    ],
  );

  const retry = useCallback(async () => {
    const previousInput = lastInputRef.current;

    if (!previousInput) {
      setStatus("error");

      setErrorMessage(
        "No encontramos la información de la solicitud anterior.",
      );

      return;
    }

    await sendRequest(previousInput);
  }, [sendRequest]);

  const cancelRequest = useCallback(async () => {
    operationIdRef.current += 1;
    requestClosedRef.current = true;

    clearExpirationTimer();

    /*
     * Aunque falle la notificación al taller,
     * la solicitud temporal expirará sola.
     */
    await publishClosure("cancelled");
    await cleanupChannels();

    clearQuotationState();
    setStatus("ready");
  }, [
    cleanupChannels,
    clearExpirationTimer,
    clearQuotationState,
    publishClosure,
  ]);

  const rejectQuotation = useCallback(async (): Promise<boolean> => {
    if (!requestTokenRef.current || !responseTokenRef.current || !quotation) {
      setErrorMessage("No existe una cotización válida para rechazar.");

      return false;
    }

    const result = quotation.source === "ai" ? { success: true as const } : await publishClosure("customer_rejected");

    if (!result.success) {
      setErrorMessage(result.message);
      return false;
    }

    operationIdRef.current += 1;
    requestClosedRef.current = true;

    clearExpirationTimer();
    await cleanupChannels();

    clearQuotationState();
    setStatus("ready");

    return true;
  }, [
    cleanupChannels,
    clearExpirationTimer,
    clearQuotationState,
    publishClosure,
    quotation,
  ]);

  const acceptQuotation = useCallback(async (): Promise<boolean> => {
    if (!requestTokenRef.current || !responseTokenRef.current || !quotation) {
      setErrorMessage("No existe una cotización válida para aceptar.");

      return false;
    }

    const result = quotation.source === "ai" ? { success: true as const } : await publishClosure("accepted");

    if (!result.success) {
      setErrorMessage(result.message);
      return false;
    }

    operationIdRef.current += 1;
    requestClosedRef.current = true;

    clearExpirationTimer();
    await cleanupChannels();

    setErrorMessage(null);
    setStatus("received");

    /*
     * Se conservan los tokens y la cotización.
     * Serán necesarios para crear la recepción.
     */
    return true;
  }, [cleanupChannels, clearExpirationTimer, publishClosure, quotation]);

  const quoteWithAi = useCallback(async () => {
    const token = requestTokenRef.current;
    if (!token || !request || request.expiresAt > Date.now() || isQuotingWithAi) return;
    const operationId = ++operationIdRef.current;
    requestClosedRef.current = true;
    clearExpirationTimer();
    await cleanupChannels();
    if (!mountedRef.current || operationIdRef.current !== operationId) return;
    setIsQuotingWithAi(true);
    setErrorMessage(null);
    try {
      const result = await createAiReceptionQuotation({ requestToken: token });
      if (!mountedRef.current || operationIdRef.current !== operationId) return;
      if (result.status !== "success") {
        setErrorMessage(result.message);
        setStatus("error");
        setHasExpired(true);
        return;
      }
      responseTokenRef.current = result.quotation.verificationToken;
      setResponseToken(result.quotation.verificationToken);
      setQuotation(result.quotation);
      setStatus("received");
      setHasExpired(false);
    } catch {
      if (mountedRef.current && operationIdRef.current === operationId) {
        setErrorMessage("No fue posible cotizar con AI. Inténtalo nuevamente.");
        setStatus("error");
        setHasExpired(true);
      }
    } finally {
      if (mountedRef.current && operationIdRef.current === operationId) setIsQuotingWithAi(false);
    }
  }, [cleanupChannels, clearExpirationTimer, isQuotingWithAi, request]);

  const resetQuotation = useCallback(async () => {
    operationIdRef.current += 1;
    requestClosedRef.current = true;

    clearExpirationTimer();
    await cleanupChannels();

    clearQuotationState();
    lastInputRef.current = null;
    setStatus("ready");
  }, [cleanupChannels, clearExpirationTimer, clearQuotationState]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      operationIdRef.current += 1;

      clearExpirationTimer();
      void cleanupChannels();
    };
  }, [cleanupChannels, clearExpirationTimer]);

  return {
    status,
    request,
    requestToken,
    responseToken,
    quotation,
    errorMessage,
    hasExpired,
    isQuotingWithAi,
    quoteWithAi,
    sendRequest,
    retry,
    cancelRequest,
    rejectQuotation,
    acceptQuotation,
    resetQuotation,
  };
}
