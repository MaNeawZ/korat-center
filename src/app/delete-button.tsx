"use client";
import { PendingButton } from "@/app/pending-button";
import { useRef } from "react";
import Swal from "sweetalert2";
export function DeleteButton({action}:{action:()=>Promise<void>}){const form=useRef<HTMLFormElement>(null),confirmed=useRef(false);return <form ref={form} action={action} onSubmit={async e=>{if(confirmed.current)return;e.preventDefault();const result=await Swal.fire({icon:"warning",title:"ยืนยันการลบผู้ใช้?",text:"ข้อมูลที่ลบแล้วจะไม่สามารถเรียกคืนได้",showCancelButton:true,confirmButtonText:"ลบผู้ใช้",cancelButtonText:"ยกเลิก",confirmButtonColor:"#a93325",cancelButtonColor:"#66736b",reverseButtons:true,customClass:{popup:"app-swal"}});if(result.isConfirmed){confirmed.current=true;form.current?.requestSubmit()}}}><PendingButton className="button danger" pendingLabel="กำลังลบ…">ลบ</PendingButton></form>}
