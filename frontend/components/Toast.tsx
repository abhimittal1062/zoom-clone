"use client";

import { CheckCircle2, Info, XCircle } from "lucide-react";

interface ToastProps {
  message: string;
  type?: "success" | "error" | "info";
}

export default function Toast({ message, type = "info" }: ToastProps) {
  const Icon = type === "success" ? CheckCircle2 : type === "error" ? XCircle : Info;
  return (
    <div className={`toast toast--${type}`} role="status">
      <Icon size={19} />
      <span>{message}</span>
    </div>
  );
}
