import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AgoraProvider } from "@/lib/store";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Agora — one organised academic environment",
    template: "%s · Agora",
  },
  description:
    "Agora brings your courses, materials, questions and department together in one place. Interactive demo with fictional sample data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <AgoraProvider>{children}</AgoraProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            classNames: {
              toast:
                "!bg-ink !text-ivory !border-0 !rounded-lg !text-[13px] !font-medium !shadow-lg",
              title: "!text-ivory",
              description: "!text-ivory/70",
            },
          }}
        />
      </body>
    </html>
  );
}
