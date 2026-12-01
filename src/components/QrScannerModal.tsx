"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, X } from "lucide-react";
import styles from "./QrScannerModal.module.scss";

interface QrScannerModalProps {
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export default function QrScannerModal({
  onScan,
  onClose,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setError("เบราว์เซอร์นี้ไม่รองรับการเปิดกล้อง กรุณากรอกรหัสร้านแทน");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          if (!active) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
              );
              const code = jsQR(
                imageData.data,
                imageData.width,
                imageData.height,
                { inversionAttempts: "dontInvert" }
              );
              if (code?.data) {
                active = false;
                onScan(code.data);
                return;
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
      } catch {
        setError(
          "ไม่สามารถเข้าถึงกล้องได้ กรุณาอนุญาตสิทธิ์กล้องหรือกรอกรหัสร้านแทน"
        );
      }
    }

    startCamera();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [onScan]);

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3>
            <Camera size={18} />
            สแกน QR Code ร้านค้า
          </h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="ปิดหน้าต่างสแกน"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>
          {error ? (
            <div className={styles.errorBox}>{error}</div>
          ) : (
            <div className={styles.viewport}>
              <video
                ref={videoRef}
                className={styles.video}
                playsInline
                muted
              />
              <canvas ref={canvasRef} className={styles.canvas} />
              <div className={styles.scanFrame} />
            </div>
          )}
          <p className={styles.hint}>
            นำกล้องส่องไปที่ QR Code บนโต๊ะหรือเคาน์เตอร์ของร้านค้า
          </p>
        </div>
      </div>
    </div>
  );
}
