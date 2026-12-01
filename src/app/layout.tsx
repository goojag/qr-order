import type { Metadata } from "next";
import "./globals.scss";

export const metadata: Metadata = {
  title: "QR Order — ระบบสั่งสินค้าผ่าน QR Code",
  description:
    "ระบบสั่งอาหารและสินค้าผ่าน QR Code รองรับหลายร้านค้า ทั้งนั่งทานที่ร้านและซื้อกลับบ้าน",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
