"use client";

import { Button } from "@mantine/core";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <Button type="button" variant="default" onClick={handleLogout}>
      ログアウトする
    </Button>
  );
}
