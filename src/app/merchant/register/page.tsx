"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Store, UserPlus } from "lucide-react";
import styles from "../auth.module.scss";

export default function MerchantRegisterPage() {
  const router = useRouter();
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
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "สมัครสมาชิกไม่สำเร็จ");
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
          <h1 className={styles.title}>สมัครสมาชิกเจ้าของร้าน</h1>
          <p className={styles.subtitle}>
            สร้างบัญชีเพื่อเปิดร้านค้าและเริ่มรับออเดอร์ผ่าน QR Code
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="name">ชื่อเจ้าของร้าน</label>
            <input
              id="name"
              type="text"
              required
              placeholder="เช่น คุณสมชาย"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="email">อีเมล</label>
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
            <label htmlFor="password">รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)</label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            <UserPlus size={18} />
            {loading ? "กำลังสร้างบัญชี..." : "สมัครสมาชิก"}
          </button>
        </form>

        <p className={styles.switchText}>
          มีบัญชีอยู่แล้ว? <Link href="/merchant/login">เข้าสู่ระบบ</Link>
        </p>
      </div>
    </main>
  );
}
