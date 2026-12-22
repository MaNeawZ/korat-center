"use client";
import { PendingButton } from "@/app/pending-button";
import { useRef } from "react";
import Swal from "sweetalert2";
export function EvaluationDeleteButton({action}:{action:()=>Promise<void>}){const form=useRef<HTMLFormElement>(null),confirmed=useRef(false);return <form ref={form} action={action} onSubmit={async event=>{if(confirmed.current)return;event.preventDefault();const result=await Swal.fire({icon:"warning",title:"ลบผลประเมินนี้?",text:"ข้อมูลที่ลบแล้วจะไม่สามารถเรียกคืนได้",showCancelButton:true,confirmButtonText:"ลบผลประเมิน",cancelButtonText:"ยกเลิก",confirmButtonColor:"#a45d68",cancelButtonColor:"#74798a",reverseButtons:true,customClass:{popup:"app-swal"}});if(result.isConfirmed){confirmed.current=true;form.current?.requestSubmit()}}}><PendingButton className="button danger" pendingLabel="กำลังลบ…">ลบ</PendingButton></form>}
