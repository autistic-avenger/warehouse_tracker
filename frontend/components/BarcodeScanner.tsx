"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import Modal from "./Modal";

function cameraMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access was blocked. Allow it in your browser settings, or enter the barcode below.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found. Enter the barcode below instead.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "The camera is busy in another app. Close that app or enter the barcode below.";
  }
  return "Couldn’t start the camera. Enter the barcode below instead.";
}

export default function BarcodeScanner({
  onClose,
  onScan,
}: {
  onClose: () => void;
  onScan: (code: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const decodedRef = useRef(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    const reader = new BrowserMultiFormatReader();
    let active = true;
    let stopCamera: (() => void) | null = null;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia || !videoRef.current) {
        setCameraError("Camera scanning isn’t available here. Enter the barcode below instead.");
        return;
      }
      try {
        const controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" } } },
          videoRef.current,
          (result) => {
            if (!active || !result || decodedRef.current) return;
            decodedRef.current = true;
            controlsStop();
            onScan(result.getText().trim());
          },
        );
        stopCamera = () => controls.stop();
        if (!active) controls.stop();
        else setCameraReady(true);
      } catch (error) {
        if (active) setCameraError(cameraMessage(error));
      }
    }

    function controlsStop() {
      stopCamera?.();
    }

    void startCamera();
    return () => {
      active = false;
      stopCamera?.();
    };
  }, [onScan]);

  function submitManual(e: FormEvent) {
    e.preventDefault();
    const value = code.trim();
    if (value) onScan(value);
  }

  return (
    <Modal title="Scan product barcode" onClose={onClose}>
      <div className="scanner-content">
        <div className="scanner-view" aria-label="Live barcode camera preview">
          <video ref={videoRef} className="scanner-video" autoPlay muted playsInline />
          {!cameraReady && (
            <div className="scanner-placeholder" role="status">
              {cameraError ? "Camera unavailable" : "Starting camera…"}
            </div>
          )}
          {cameraReady && <div className="scanner-guide" aria-hidden="true"><span /></div>}
        </div>
        <p className="scanner-instructions" role="status">
          Point the camera at the product barcode. We’ll add the code as the item SKU.
        </p>
        {cameraError && <p className="scanner-hint">{cameraError}</p>}

        <form className="form scanner-manual" onSubmit={submitManual}>
          <label className="field">
            <span>Or enter the barcode</span>
            <input
              autoComplete="off"
              autoCapitalize="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Barcode or product code"
              aria-label="Enter barcode manually"
            />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!code.trim()}>
              Use barcode
            </button>
          </div>
        </form>
        <p className="scanner-footnote">
          Product names are suggested when the barcode is in the public catalog. You can add unlisted items manually.
        </p>
      </div>
    </Modal>
  );
}
