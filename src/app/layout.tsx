import type { Metadata } from "next";
import { Suspense } from "react";
import { Manrope, Noto_Sans_Thai } from "next/font/google";
import { GlobalPendingIndicator } from "@/app/global-pending-indicator";
import "./globals.css";
import "sweetalert2/dist/sweetalert2.min.css";
const thai=Noto_Sans_Thai({variable:"--font-thai",subsets:["thai","latin"]});
const manrope=Manrope({variable:"--font-display",subsets:["latin"]});
export const metadata:Metadata={title:"TeamSpace | Team Worklog",description:"พื้นที่จัดการโปรเจกต์ ติดตามงานทีม และบันทึกงานส่วนตัว"};
export default function RootLayout({children}:LayoutProps<"/">){return <html lang="th" className={`${thai.variable} ${manrope.variable}`}><body>{children}<Suspense fallback={null}><GlobalPendingIndicator /></Suspense></body></html>}
