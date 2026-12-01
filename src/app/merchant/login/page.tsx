"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LogIn, Store } from "lucide-react";
import styles from "../auth.module.scss";

export default function MerchantLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
      }
      router.push("/merchant");
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.page}>
      <Link href="/" className={styles.backLink}>
        <ArrowLeft size={16} />
        กลับหน้าแรก
      </Link>

      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconBox}>
            <Store size={24} />
          </div>
          <h1 className={styles.title}>เข้าสู่ระบบร้านค้า</h1>
          <p className={styles.subtitle}>จัดการร้าน เมนู QR Code และรับออเดอร์</p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="email">อีเมลเจ้าของร้าน</label>
            <input
              id="email"
              type="email"
              required
              placeholder="owner@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">รหัสผ่าน</label>
            <input
              id="password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            <LogIn size={18} />
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p className={styles.switchText}>
          ยังไม่มีบัญชีร้านค้า?{" "}
          <Link href="/merchant/register">สมัครสมาชิกและเปิดร้านใหม่</Link>
        </p>
      </div>
    </main>
  );
}
