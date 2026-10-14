import { normalizeWorkshopScannedFolio } from "@/features/technician/receiving/lib/workshop-receiving";

type ScannerControls = { stop: () => void };

function cameraMessage(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Permite el acceso a la cámara para escanear. También puedes escribir el folio o usar un lector USB.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No se encontró una cámara disponible. Puedes escribir el folio o usar un lector USB.";
  }
  if (name === "NotReadableError") {
    return "La cámara está ocupada. Cierra la aplicación que la esté usando e inténtalo de nuevo.";
  }
  return "No fue posible iniciar la cámara. Cierra el escáner y vuelve a intentarlo, o escribe el folio.";
}

// Devuelve la limpieza inmediatamente, aunque el permiso de cámara siga pendiente.
export function startWorkshopCamera(
  video: HTMLVideoElement,
  onDetected: (folio: string) => void,
  onMessage: (message: string) => void,
): () => void {
  let cancelled = false;
  let detected = false;
  let controls: ScannerControls | undefined;
  let cameraStream: MediaStream | undefined;

  function stopVideo() {
    if (cameraStream) {
      for (const track of cameraStream.getTracks()) track.stop();
      cameraStream = undefined;
    }
    const stream = video.srcObject;
    if (stream && "getTracks" in stream) {
      for (const track of stream.getTracks()) track.stop();
    }
    video.srcObject = null;
  }

  function stop() {
    controls?.stop();
    stopVideo();
  }

  async function start() {
    if (cancelled) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      onMessage("La cámara necesita HTTPS o localhost. Puedes escribir el folio o usar un lector USB.");
      return;
    }
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      if (cancelled) return;
      cameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      if (cancelled) { stopVideo(); return; }
      const reader = new BrowserMultiFormatReader();
      const activeControls = await reader.decodeFromStream(
        cameraStream,
        video,
        (result, error, scannerControls) => {
          void error;
          if (cancelled || detected) { scannerControls.stop(); stopVideo(); return; }
          if (!result) return;
          const folio = normalizeWorkshopScannedFolio(result.getText());
          if (!folio) {
            onMessage("Ese código no contiene un folio MarcelFix. Escanea el QR o código de barras del equipo.");
            return;
          }
          detected = true;
          scannerControls.stop();
          stopVideo();
          onDetected(folio);
        },
      );
      controls = activeControls;
      if (cancelled || detected) stop();
    } catch (error) {
      stop();
      if (!cancelled && !detected) onMessage(cameraMessage(error));
    }
  }

  // Evita abrir dos cámaras durante el montaje de comprobación de StrictMode.
  const timer = setTimeout(() => { void start(); }, 0);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    stop();
  };
}
