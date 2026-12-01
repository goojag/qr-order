import { redirect } from "next/navigation";
import { getSessionOwner } from "@/lib/auth";
import MerchantHomeAuth from "@/components/MerchantHomeAuth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let isLoggedIn = false;
  try {
    const owner = await getSessionOwner();
    isLoggedIn = Boolean(owner);
  } catch {
    // If database is not connected yet, render merchant home page cleanly
    isLoggedIn = false;
  }

  if (isLoggedIn) {
    redirect("/merchant");
  }

  return <MerchantHomeAuth />;
}
