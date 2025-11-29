"use client";

import dynamic from "next/dynamic";
import { Toaster } from "sonner";
import { ReactNode } from "react";
import SupabaseProvider from "./SupabaseProvider";
import type { Session } from "@supabase/supabase-js";

interface ClientProvidersProps {
  children: ReactNode;
  initialSession?: Session | null;
}

const MeshProvider = dynamic(
  () => import("./MeshProviderWrapper"),
  {
    ssr: false,
    loading: () => <div className="min-h-screen bg-background" />,
  }
);

export default function ClientProviders({ children, initialSession }: ClientProvidersProps) {
  return (
    <SupabaseProvider initialSession={initialSession}>
      <MeshProvider>{children}</MeshProvider>
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            borderRadius: "8px",
          },
        }}
      />
    </SupabaseProvider>
  );
}
