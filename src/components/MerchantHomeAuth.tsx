"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  LogIn,
  QrCode,
  Store,
  UserPlus,
  UtensilsCrossed,
} from "lucide-react";
import styles from "@/app/page.module.scss";

export default function MerchantHomeAuth() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (mode === "login"
              ? "เข้าสู่ระบบไม่สำเร็จ"
              : "สมัครสมาชิกไม่สำเร็จ")
        );
      }
      router.push("/merchant");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <section className={styles.splitLayout}>
          {/* Left: Merchant Value Proposition */}
          <div className={styles.introPanel}>
            <div className={styles.brandRow}>
              <div className={styles.brandMark}>
                <UtensilsCrossed size={24} />
              </div>
              <div>
                <h1 className={styles.title}>QR Order</h1>
                <p className={styles.tagline}>ระบบร้านค้าและสั่งสินค้าผ่าน QR Code</p>
              </div>
            </div>

            <p className={styles.introDesc}>
              สมัครสมาชิกและสร้างร้านค้าของคุณเพื่อรับลิงก์หน้าร้านและสร้าง QR Code
              สำหรับให้ลูกค้าสแกนสั่งสินค้าได้ทันที
            </p>

            <ul className={styles.featureList}>
              <li>
                <Store size={17} />
                <span>รองรับหลายร้านค้า แยกข้อมูลและสิทธิ์เจ้าของร้านชัดเจน</span>
              </li>
              <li>
                <QrCode size={17} />
                <span>
                  สร้าง QR Code ประจำโต๊ะ ลูกค้าสแกนแล้วระบุโต๊ะอัตโนมัติ ไม่ต้องกรอกชื่อ
                </span>
              </li>
              <li>
                <CheckCircle2 size={17} />
                <span>
                  จัดการเมนู หมวดหมู่ รับออเดอร์พร้อมเสียงแจ้งเตือน และสรุปยอดขายบนเครื่อง
                </span>
              </li>
            </ul>
          </div>

          {/* Right: Merchant Auth Card */}
          <div className={styles.authCard}>
            <div className={styles.tabSwitch} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className={`${styles.tabBtn} ${
                  mode === "login" ? styles.tabBtnActive : ""
                }`}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
              >
                <LogIn size={16} />
                เข้าสู่ระบบร้านค้า
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className={`${styles.tabBtn} ${
                  mode === "register" ? styles.tabBtnActive : ""
                }`}
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
              >
                <UserPlus size={16} />
                สมัครเปิดร้านใหม่
              </button>
            </div>

            <form className={styles.form} onSubmit={handleSubmit}>
              {mode === "register" && (
                <div className={styles.field}>
                  <label htmlFor="home-name">ชื่อเจ้าของร้าน</label>
                  <input
                    id="home-name"
                    type="text"
                    required
                    placeholder="เช่น คุณสมชาย"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}

              <div className={styles.field}>
                <label htmlFor="home-email">อีเมลเจ้าของร้าน</label>
                <input
                  id="home-email"
                  type="email"
                  required
                  placeholder="owner@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="home-password">
                  {mode === "register"
                    ? "รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)"
                    : "รหัสผ่าน"}
                </label>
                <input
                  id="home-password"
                  type="password"
                  required
                  minLength={mode === "register" ? 6 : 1}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && <div className={styles.errorBox}>{error}</div>}

              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={loading}
              >
                {mode === "login" ? (
                  <>
                    <LogIn size={18} />
                    {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
                  </>
                ) : (
                  <>
                    <UserPlus size={18} />
                    {loading ? "กำลังสร้างบัญชี..." : "สมัครสมาชิกและเริ่มสร้างร้าน"}
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        <p className={styles.footerNote}>
          สำหรับลูกค้า: สแกน QR Code ที่ร้านค้าจัดเตรียมไว้เพื่อเข้าสู่หน้าร้านและสั่งสินค้าได้ทันทีโดยไม่ต้องสมัครสมาชิก
        </p>
      </div>
    </main>
  );
}
