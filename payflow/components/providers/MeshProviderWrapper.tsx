"use client";

import { MeshProvider } from "@meshsdk/react";
import { ReactNode } from "react";

interface MeshProviderWrapperProps {
  children: ReactNode;
}

export default function MeshProviderWrapper({ children }: MeshProviderWrapperProps) {
  return <MeshProvider>{children}</MeshProvider>;
}







