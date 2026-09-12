"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";
import { X, CheckCircle, AlertCircle, Info, Loader2 } from "lucide-react";

type NotificationType = "success" | "error" | "info" | "pending";

interface Notification {
  id: string;
  type: NotificationType;
  message: string;
}

interface NotificationContextProps {
  showNotification: (message: string, type: NotificationType) => string;
  removeNotification: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(
  undefined
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const showNotification = (message: string, type: NotificationType) => {
    const id = Math.random().toString(36).substr(2, 9);
    setNotifications((prev) => [...prev, { id, type, message }]);

    if (type !== "pending") {
      setTimeout(() => removeNotification(id), 5000);
    }
    return id;
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <NotificationContext.Provider value={{ showNotification, removeNotification }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`flex items-center gap-3 p-4 rounded-lg shadow-lg border min-w-[300px] bg-white dark:bg-gray-800 ${
              n.type === "success"
                ? "border-green-500 text-green-700 dark:text-green-400"
                : n.type === "error"
                ? "border-red-500 text-red-700 dark:text-red-400"
                : n.type === "info"
                ? "border-blue-500 text-blue-700 dark:text-blue-400"
                : "border-yellow-500 text-yellow-700 dark:text-yellow-400"
            }`}
          >
            {n.type === "success" && <CheckCircle className="w-5 h-5" />}
            {n.type === "error" && <AlertCircle className="w-5 h-5" />}
            {n.type === "info" && <Info className="w-5 h-5" />}
            {n.type === "pending" && <Loader2 className="w-5 h-5 animate-spin" />}
            <span className="flex-1 font-medium">{n.message}</span>
            <button
              onClick={() => removeNotification(n.id)}
              className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error("useNotification must be used within a NotificationProvider");
  }
  return context;
};
